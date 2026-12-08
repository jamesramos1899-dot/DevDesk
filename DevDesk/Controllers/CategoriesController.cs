using DevDesk.Data;
using DevDesk.Dtos;
using DevDesk.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DevDesk.Controllers;

[ApiController]
[Route("api/categories")]
[Authorize]
public class CategoriesController(AppDbContext db) : ControllerBase
{
    /// <summary>Lists categories. Non-admins only see active ones.</summary>
    [HttpGet]
    public async Task<IEnumerable<CategoryDto>> GetAll([FromQuery] bool includeInactive = false)
    {
        var query = db.Categories.AsNoTracking();
        if (!(includeInactive && User.IsInRole(nameof(UserRole.Admin))))
            query = query.Where(c => c.IsActive);

        return await query.OrderBy(c => c.Name)
            .Select(c => new CategoryDto(c.Id, c.Name, c.Description, c.IsActive, c.Tickets.Count))
            .ToListAsync();
    }

    [HttpPost]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public async Task<ActionResult<CategoryDto>> Create(CategoryRequest req)
    {
        var name = req.Name.Trim();
        if (await db.Categories.AnyAsync(c => c.Name == name))
            return Conflict(new { message = "A category with this name already exists." });

        var cat = new Category { Name = name, Description = req.Description?.Trim(), IsActive = req.IsActive };
        db.Categories.Add(cat);
        await db.SaveChangesAsync();
        return Ok(new CategoryDto(cat.Id, cat.Name, cat.Description, cat.IsActive, 0));
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public async Task<ActionResult<CategoryDto>> Update(int id, CategoryRequest req)
    {
        var cat = await db.Categories.FindAsync(id);
        if (cat is null) return NotFound();

        var name = req.Name.Trim();
        if (await db.Categories.AnyAsync(c => c.Name == name && c.Id != id))
            return Conflict(new { message = "A category with this name already exists." });

        cat.Name = name;
        cat.Description = req.Description?.Trim();
        cat.IsActive = req.IsActive;
        await db.SaveChangesAsync();
        var count = await db.Tickets.CountAsync(t => t.CategoryId == id);
        return new CategoryDto(cat.Id, cat.Name, cat.Description, cat.IsActive, count);
    }

    /// <summary>Deletes an unused category; a category that has tickets is deactivated instead.</summary>
    [HttpDelete("{id:int}")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public async Task<IActionResult> Delete(int id)
    {
        var cat = await db.Categories.FindAsync(id);
        if (cat is null) return NotFound();

        if (await db.Tickets.AnyAsync(t => t.CategoryId == id))
        {
            cat.IsActive = false;
            await db.SaveChangesAsync();
            return Ok(new { message = "Category is used by existing tickets, so it was deactivated instead of deleted." });
        }

        db.Categories.Remove(cat);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
