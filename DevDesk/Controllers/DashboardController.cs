using DevDesk.Data;
using DevDesk.Dtos;
using DevDesk.Models;
using DevDesk.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DevDesk.Controllers;

[ApiController]
[Route("api/dashboard")]
[Authorize]
public class DashboardController(AppDbContext db) : ControllerBase
{
    private static readonly TicketStatus[] OpenStatuses =
        [TicketStatus.Pending, TicketStatus.Assigned, TicketStatus.InProgress, TicketStatus.OnHold];

    /// <summary>System-wide statistics for the admin dashboard.</summary>
    [HttpGet("stats")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public async Task<DashboardStatsDto> Stats()
    {
        var tickets = db.Tickets.AsNoTracking();

        var byStatus = await tickets.GroupBy(t => t.Status)
            .Select(g => new { g.Key, Count = g.Count() }).ToListAsync();
        int C(TicketStatus s) => byStatus.FirstOrDefault(x => x.Key == s)?.Count ?? 0;

        var byPriority = await tickets.GroupBy(t => t.Priority)
            .Select(g => new { g.Key, Count = g.Count() }).ToListAsync();

        var byCategory = (await tickets.GroupBy(t => t.Category.Name)
                .Select(g => new { Name = g.Key, Count = g.Count() }).ToListAsync())
            .OrderByDescending(x => x.Count).Select(x => new CountItem(x.Name, x.Count)).ToList();

        var recent = await tickets.OrderByDescending(t => t.CreatedAt).Take(6)
            .Select(Mapping.ToListItem).ToListAsync();

        return new DashboardStatsDto(
            TotalTickets: byStatus.Sum(x => x.Count),
            OpenTickets: OpenStatuses.Sum(C),
            PendingTickets: C(TicketStatus.Pending),
            InProgressTickets: C(TicketStatus.InProgress),
            ResolvedTickets: C(TicketStatus.Resolved),
            ClosedTickets: C(TicketStatus.Closed),
            CancelledTickets: C(TicketStatus.Cancelled),
            UnassignedTickets: await tickets.CountAsync(t => t.AssignedToId == null && t.Status == TicketStatus.Pending),
            CriticalOpenTickets: await tickets.CountAsync(t => t.Priority == TicketPriority.Critical && OpenStatuses.Contains(t.Status)),
            TotalEmployees: await db.Users.CountAsync(u => u.Role == UserRole.Employee && u.IsActive),
            TotalTechnicians: await db.Users.CountAsync(u => u.Role == UserRole.Technician && u.IsActive),
            AverageResolutionHours: await AvgResolutionHours(tickets),
            ByStatus: Enum.GetValues<TicketStatus>().Select(s => new CountItem(s.ToString(), C(s))).ToList(),
            ByPriority: Enum.GetValues<TicketPriority>()
                .Select(p => new CountItem(p.ToString(), byPriority.FirstOrDefault(x => x.Key == p)?.Count ?? 0)).ToList(),
            ByCategory: byCategory,
            RecentTickets: recent);
    }

    /// <summary>Personal counters for employees (tickets submitted) and technicians (tickets assigned).</summary>
    [HttpGet("my-stats")]
    public async Task<MyStatsDto> MyStats()
    {
        var uid = User.GetUserId();
        var query = User.GetRole() == UserRole.Technician
            ? db.Tickets.Where(t => t.AssignedToId == uid)
            : db.Tickets.Where(t => t.CreatedById == uid);

        var counts = await query.GroupBy(t => t.Status)
            .Select(g => new { g.Key, Count = g.Count() }).ToListAsync();
        int C(TicketStatus s) => counts.FirstOrDefault(x => x.Key == s)?.Count ?? 0;

        return new MyStatsDto(
            Total: counts.Sum(x => x.Count),
            Open: OpenStatuses.Sum(C),
            InProgress: C(TicketStatus.InProgress),
            Resolved: C(TicketStatus.Resolved),
            Closed: C(TicketStatus.Closed),
            ByStatus: Enum.GetValues<TicketStatus>().Select(s => new CountItem(s.ToString(), C(s))).ToList());
    }

    /// <summary>Report for tickets created between <paramref name="from"/> and <paramref name="to"/> (inclusive, UTC dates).</summary>
    [HttpGet("report")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public async Task<ReportDto> Report([FromQuery] DateTime? from, [FromQuery] DateTime? to)
    {
        var end = (to?.Date ?? DateTime.UtcNow.Date).AddDays(1);
        var start = from?.Date ?? end.AddDays(-30);
        if (start >= end) start = end.AddDays(-1);

        var tickets = db.Tickets.AsNoTracking().Where(t => t.CreatedAt >= start && t.CreatedAt < end);

        var rows = await tickets.Select(t => new
        {
            t.Status, t.Priority, Category = t.Category.Name, Department = t.CreatedBy.Department,
            t.CreatedAt, t.ResolvedAt, t.AssignedToId,
            TechName = t.AssignedTo != null ? t.AssignedTo.FullName : null,
        }).ToListAsync();

        static List<CountItem> Group<T>(IEnumerable<T> src, Func<T, string> key) =>
            src.GroupBy(key).Select(g => new CountItem(g.Key, g.Count())).OrderByDescending(x => x.Count).ToList();

        static double? Avg(IEnumerable<(DateTime Created, DateTime? Resolved)> items)
        {
            var hours = items.Where(i => i.Resolved.HasValue)
                .Select(i => (i.Resolved!.Value - i.Created).TotalHours).ToList();
            return hours.Count == 0 ? null : Math.Round(hours.Average(), 1);
        }

        var perDay = new List<CountItem>();
        for (var d = start; d < end; d = d.AddDays(1))
            perDay.Add(new CountItem(d.ToString("yyyy-MM-dd"), rows.Count(r => r.CreatedAt.Date == d)));

        var technicians = rows.Where(r => r.AssignedToId.HasValue)
            .GroupBy(r => new { Id = r.AssignedToId!.Value, Name = r.TechName! })
            .Select(g => new TechnicianPerformanceDto(
                g.Key.Id, g.Key.Name, g.Count(),
                g.Count(r => OpenStatuses.Contains(r.Status)),
                g.Count(r => r.Status is TicketStatus.Resolved or TicketStatus.Closed),
                Avg(g.Select(r => (r.CreatedAt, r.ResolvedAt)))))
            .OrderByDescending(t => t.Resolved).ToList();

        return new ReportDto(
            From: start, To: end.AddDays(-1),
            TotalTickets: rows.Count,
            ResolvedOrClosed: rows.Count(r => r.Status is TicketStatus.Resolved or TicketStatus.Closed),
            AverageResolutionHours: Avg(rows.Select(r => (r.CreatedAt, r.ResolvedAt))),
            ByStatus: Group(rows, r => r.Status.ToString()),
            ByPriority: Group(rows, r => r.Priority.ToString()),
            ByCategory: Group(rows, r => r.Category),
            ByDepartment: Group(rows, r => string.IsNullOrWhiteSpace(r.Department) ? "(none)" : r.Department),
            PerDay: perDay,
            Technicians: technicians);
    }

    private static async Task<double?> AvgResolutionHours(IQueryable<Ticket> tickets)
    {
        var pairs = await tickets.Where(t => t.ResolvedAt != null)
            .Select(t => new { t.CreatedAt, t.ResolvedAt }).ToListAsync();
        return pairs.Count == 0 ? null
            : Math.Round(pairs.Average(p => (p.ResolvedAt!.Value - p.CreatedAt).TotalHours), 1);
    }
}
