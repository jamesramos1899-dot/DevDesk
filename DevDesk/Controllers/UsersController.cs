using DevDesk.Data;
using DevDesk.Dtos;
using DevDesk.Models;
using DevDesk.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DevDesk.Controllers;

/// <summary>Administrator management of employees, technicians and admins.</summary>
[ApiController]
[Route("api/users")]
[Authorize(Roles = nameof(UserRole.Admin))]
public class UsersController(AppDbContext db) : ControllerBase
{
    private static readonly TicketStatus[] OpenStatuses =
        [TicketStatus.Assigned, TicketStatus.InProgress, TicketStatus.OnHold];

    [HttpGet]
    public async Task<IEnumerable<UserDto>> GetAll([FromQuery] UserRole? role, [FromQuery] string? search)
    {
        var query = db.Users.AsNoTracking();
        if (role.HasValue) query = query.Where(u => u.Role == role);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            query = query.Where(u => u.FullName.Contains(s) || u.Email.Contains(s) || (u.Department != null && u.Department.Contains(s)));
        }
        var users = await query.OrderBy(u => u.Role).ThenBy(u => u.FullName).ToListAsync();
        return users.Select(UserDto.From);
    }

    /// <summary>Active technicians with their current open workload (for the assign dialog).</summary>
    [HttpGet("technicians")]
    public async Task<IEnumerable<TechnicianWorkloadDto>> Technicians() =>
        await db.Users.AsNoTracking()
            .Where(u => u.Role == UserRole.Technician && u.IsActive)
            .OrderBy(u => u.FullName)
            .Select(u => new TechnicianWorkloadDto(u.Id, u.FullName, u.Email, u.Specialization,
                u.AssignedTickets.Count(t => OpenStatuses.Contains(t.Status))))
            .ToListAsync();

    [HttpGet("{id:int}")]
    public async Task<ActionResult<UserDto>> Get(int id)
    {
        var user = await db.Users.FindAsync(id);
        return user is null ? NotFound() : UserDto.From(user);
    }

    [HttpPost]
    public async Task<ActionResult<UserDto>> Create(CreateUserRequest req)
    {
        var email = req.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email == email))
            return Conflict(new { message = "An account with this email already exists." });

        var user = new User
        {
            FullName = req.FullName.Trim(),
            Email = email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            Role = req.Role,
            Department = req.Department?.Trim(),
            PhoneNumber = req.PhoneNumber?.Trim(),
            Specialization = req.Role == UserRole.Technician ? req.Specialization?.Trim() : null,
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = user.Id }, UserDto.From(user));
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<UserDto>> Update(int id, UpdateUserRequest req)
    {
        var user = await db.Users.FindAsync(id);
        if (user is null) return NotFound();

        var email = req.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email == email && u.Id != id))
            return Conflict(new { message = "An account with this email already exists." });

        var isSelf = id == User.GetUserId();
        if (isSelf && (req.Role != UserRole.Admin || !req.IsActive))
            return BadRequest(new { message = "You cannot remove your own admin role or deactivate yourself." });

        if (user.Role == UserRole.Technician && req.Role != UserRole.Technician &&
            await db.Tickets.AnyAsync(t => t.AssignedToId == id && OpenStatuses.Contains(t.Status)))
            return BadRequest(new { message = "Reassign this technician's open tickets before changing their role." });

        user.FullName = req.FullName.Trim();
        user.Email = email;
        user.Role = req.Role;
        user.Department = req.Department?.Trim();
        user.PhoneNumber = req.PhoneNumber?.Trim();
        user.Specialization = req.Role == UserRole.Technician ? req.Specialization?.Trim() : null;
        user.IsActive = req.IsActive;
        if (!string.IsNullOrWhiteSpace(req.NewPassword))
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.NewPassword);

        await db.SaveChangesAsync();
        return UserDto.From(user);
    }

    /// <summary>Deletes a user with no ticket history; otherwise deactivates the account.</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (id == User.GetUserId())
            return BadRequest(new { message = "You cannot delete your own account." });

        var user = await db.Users.FindAsync(id);
        if (user is null) return NotFound();

        var hasHistory = await db.Tickets.AnyAsync(t => t.CreatedById == id || t.AssignedToId == id)
                         || await db.TicketRemarks.AnyAsync(r => r.AuthorId == id);
        if (hasHistory)
        {
            user.IsActive = false;
            await db.SaveChangesAsync();
            return Ok(new { message = "User has ticket history, so the account was deactivated instead of deleted." });
        }

        db.Users.Remove(user);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
