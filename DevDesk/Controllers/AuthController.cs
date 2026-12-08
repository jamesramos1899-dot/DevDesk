using DevDesk.Data;
using DevDesk.Dtos;
using DevDesk.Models;
using DevDesk.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DevDesk.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(AppDbContext db, ITokenService tokens) : ControllerBase
{
    /// <summary>Self-registration. Always creates an Employee account.</summary>
    [HttpPost("register")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest req)
    {
        var email = req.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email == email))
            return Conflict(new { message = "An account with this email already exists." });

        var user = new User
        {
            FullName = req.FullName.Trim(),
            Email = email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            Role = UserRole.Employee,
            Department = req.Department?.Trim(),
            PhoneNumber = req.PhoneNumber?.Trim(),
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var (token, expires) = tokens.CreateToken(user);
        return Ok(new AuthResponse(token, expires, UserDto.From(user)));
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest req)
    {
        var email = req.Email.Trim().ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
        if (user is null || !BCrypt.Net.BCrypt.Verify(req.Password, user.PasswordHash))
            return Unauthorized(new { message = "Invalid email or password." });
        if (!user.IsActive)
            return Unauthorized(new { message = "Your account has been deactivated. Contact the administrator." });

        var (token, expires) = tokens.CreateToken(user);
        return Ok(new AuthResponse(token, expires, UserDto.From(user)));
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<UserDto>> Me()
    {
        var user = await db.Users.FindAsync(User.GetUserId());
        return user is null || !user.IsActive ? Unauthorized() : UserDto.From(user);
    }
}
