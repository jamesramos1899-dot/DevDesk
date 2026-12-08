using DevDesk.Models;
using Microsoft.EntityFrameworkCore;

namespace DevDesk.Data;

/// <summary>Applies migrations and inserts demo data the first time the app runs.</summary>
public static class DbSeeder
{
    public const string DemoPassword = "Password@123";

    public static async Task SeedAsync(AppDbContext db)
    {
        await db.Database.MigrateAsync();

        if (!await db.Categories.AnyAsync())
        {
            db.Categories.AddRange(
                new Category { Name = "Hardware", Description = "Computers, monitors, printers and peripherals" },
                new Category { Name = "Software", Description = "Installation, licensing and application errors" },
                new Category { Name = "Network", Description = "Internet, Wi-Fi, VPN and connectivity issues" },
                new Category { Name = "Email", Description = "Mailbox, Outlook and email delivery problems" },
                new Category { Name = "Account & Access", Description = "Password resets, permissions and logins" },
                new Category { Name = "Other", Description = "Anything that does not fit another category" });
            await db.SaveChangesAsync();
        }

        if (await db.Users.AnyAsync()) return;

        var hash = BCrypt.Net.BCrypt.HashPassword(DemoPassword);
        var admin = new User { FullName = "System Administrator", Email = "admin@devdesk.local", PasswordHash = hash, Role = UserRole.Admin, Department = "IT" };
        var tech1 = new User { FullName = "Tom Technician", Email = "tech@devdesk.local", PasswordHash = hash, Role = UserRole.Technician, Department = "IT", Specialization = "Hardware & Network" };
        var tech2 = new User { FullName = "Sara Support", Email = "sara@devdesk.local", PasswordHash = hash, Role = UserRole.Technician, Department = "IT", Specialization = "Software & Accounts" };
        var emp1 = new User { FullName = "Eve Employee", Email = "employee@devdesk.local", PasswordHash = hash, Role = UserRole.Employee, Department = "Finance" };
        var emp2 = new User { FullName = "Mark Manager", Email = "mark@devdesk.local", PasswordHash = hash, Role = UserRole.Employee, Department = "Sales" };
        db.Users.AddRange(admin, tech1, tech2, emp1, emp2);
        await db.SaveChangesAsync();

        var cats = await db.Categories.ToDictionaryAsync(c => c.Name, c => c.Id);
        var now = DateTime.UtcNow;

        var tickets = new List<Ticket>
        {
            new() { Title = "Printer on 2nd floor not printing", Description = "The shared HP printer shows 'offline' on every PC in Finance.", CategoryId = cats["Hardware"], Priority = TicketPriority.High, CreatedById = emp1.Id, CreatedAt = now.AddDays(-2), UpdatedAt = now.AddDays(-2) },
            new() { Title = "Cannot connect to VPN from home", Description = "VPN client says 'authentication failed' since this morning.", CategoryId = cats["Network"], Priority = TicketPriority.Critical, CreatedById = emp2.Id, AssignedToId = tech1.Id, Status = TicketStatus.InProgress, CreatedAt = now.AddDays(-4), AssignedAt = now.AddDays(-3), UpdatedAt = now.AddDays(-1) },
            new() { Title = "Excel crashes when opening large files", Description = "Excel freezes and closes when opening the monthly report workbook.", CategoryId = cats["Software"], Priority = TicketPriority.Medium, CreatedById = emp1.Id, AssignedToId = tech2.Id, Status = TicketStatus.Assigned, CreatedAt = now.AddDays(-1), AssignedAt = now.AddHours(-20), UpdatedAt = now.AddHours(-20) },
            new() { Title = "Password reset for HR portal", Description = "Locked out of the HR portal after too many attempts.", CategoryId = cats["Account & Access"], Priority = TicketPriority.Low, CreatedById = emp2.Id, AssignedToId = tech2.Id, Status = TicketStatus.Resolved, Solution = "Unlocked the account and reset the password. Temporary password sent by SMS.", CreatedAt = now.AddDays(-10), AssignedAt = now.AddDays(-10), ResolvedAt = now.AddDays(-9), UpdatedAt = now.AddDays(-9) },
            new() { Title = "Outlook not syncing emails", Description = "New emails do not appear until Outlook is restarted.", CategoryId = cats["Email"], Priority = TicketPriority.Medium, CreatedById = emp1.Id, AssignedToId = tech1.Id, Status = TicketStatus.Closed, Solution = "Rebuilt the Outlook profile and cleared the OST cache.", CreatedAt = now.AddDays(-20), AssignedAt = now.AddDays(-19), ResolvedAt = now.AddDays(-18), ClosedAt = now.AddDays(-17), UpdatedAt = now.AddDays(-17) },
        };
        db.Tickets.AddRange(tickets);
        await db.SaveChangesAsync();
    }
}
