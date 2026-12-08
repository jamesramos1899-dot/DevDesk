using DevDesk.Data;
using DevDesk.Dtos;
using DevDesk.Models;
using DevDesk.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DevDesk.Controllers;

[ApiController]
[Route("api/profile")]
[Authorize]
public class ProfileController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<UserDto>> Get()
    {
        var user = await db.Users.FindAsync(User.GetUserId());
        return user is null ? NotFound() : UserDto.From(user);
    }

    [HttpPut]
    public async Task<ActionResult<UserDto>> Update(UpdateProfileRequest req)
    {
        var user = await db.Users.FindAsync(User.GetUserId());
        if (user is null) return NotFound();

        user.FullName = req.FullName.Trim();
        user.Department = req.Department?.Trim();
        user.PhoneNumber = req.PhoneNumber?.Trim();
        if (user.Role == UserRole.Technician) user.Specialization = req.Specialization?.Trim();
        await db.SaveChangesAsync();
        return UserDto.From(user);
    }

    [HttpPut("password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest req)
    {
        var user = await db.Users.FindAsync(User.GetUserId());
        if (user is null) return NotFound();
        if (!BCrypt.Net.BCrypt.Verify(req.CurrentPassword, user.PasswordHash))
            return BadRequest(new { message = "Current password is incorrect." });

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.NewPassword);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
