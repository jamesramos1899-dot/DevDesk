using DevDesk.Data;
using DevDesk.Dtos;
using DevDesk.Models;
using DevDesk.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DevDesk.Controllers;

[ApiController]
[Route("api/tickets")]
[Authorize]
public class TicketsController(AppDbContext db) : ControllerBase
{
    private static readonly TicketStatus[] CompletedStatuses =
        [TicketStatus.Resolved, TicketStatus.Closed, TicketStatus.Cancelled];

    private static readonly TicketStatus[] TechnicianSettable =
        [TicketStatus.InProgress, TicketStatus.OnHold, TicketStatus.Resolved];

    private int CurrentUserId => User.GetUserId();
    private UserRole CurrentRole => User.GetRole();

    /// <summary>
    /// Lists tickets visible to the caller: employees see their own, technicians see the ones
    /// assigned to them, admins see everything.
    /// </summary>
    /// <param name="scope">"open" (not resolved/closed/cancelled) or "completed".</param>
    [HttpGet]
    public async Task<PagedResult<TicketListItemDto>> GetAll(
        [FromQuery] TicketStatus? status, [FromQuery] TicketPriority? priority, [FromQuery] int? categoryId,
        [FromQuery] int? assignedToId, [FromQuery] bool? unassigned, [FromQuery] string? scope,
        [FromQuery] string? search, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = VisibleTickets().AsNoTracking();

        if (status.HasValue) query = query.Where(t => t.Status == status);
        if (priority.HasValue) query = query.Where(t => t.Priority == priority);
        if (categoryId.HasValue) query = query.Where(t => t.CategoryId == categoryId);
        if (assignedToId.HasValue) query = query.Where(t => t.AssignedToId == assignedToId);
        if (unassigned == true) query = query.Where(t => t.AssignedToId == null);
        if (scope == "open") query = query.Where(t => !CompletedStatuses.Contains(t.Status));
        if (scope == "completed") query = query.Where(t => t.Status == TicketStatus.Resolved || t.Status == TicketStatus.Closed);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            query = int.TryParse(s.TrimStart('#'), out var id)
                ? query.Where(t => t.Id == id || t.Title.Contains(s))
                : query.Where(t => t.Title.Contains(s) || t.Description.Contains(s) || t.CreatedBy.FullName.Contains(s));
        }

        var total = await query.CountAsync();
        var items = await query
            .OrderByDescending(t => t.UpdatedAt)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(Mapping.ToListItem)
            .ToListAsync();

        return new PagedResult<TicketListItemDto>(items, total, page, pageSize);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<TicketDetailDto>> Get(int id)
    {
        if (!await VisibleTickets().AnyAsync(t => t.Id == id)) return NotFound();
        return await LoadDetail(id);
    }

    [HttpPost]
    public async Task<ActionResult<TicketDetailDto>> Create(CreateTicketRequest req)
    {
        if (!await db.Categories.AnyAsync(c => c.Id == req.CategoryId && c.IsActive))
            return BadRequest(new { message = "Please choose a valid category." });

        var ticket = new Ticket
        {
            Title = req.Title.Trim(),
            Description = req.Description.Trim(),
            CategoryId = req.CategoryId,
            Priority = req.Priority,
            CreatedById = CurrentUserId,
        };
        db.Tickets.Add(ticket);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = ticket.Id }, await LoadDetail(ticket.Id));
    }

    /// <summary>Edits a ticket. Only the submitter can edit, and only while it is still Pending.</summary>
    [HttpPut("{id:int}")]
    public async Task<ActionResult<TicketDetailDto>> Update(int id, CreateTicketRequest req)
    {
        var ticket = await db.Tickets.FindAsync(id);
        if (ticket is null || ticket.CreatedById != CurrentUserId) return NotFound();
        if (ticket.Status != TicketStatus.Pending)
            return BadRequest(new { message = "Only pending tickets can be edited." });
        if (!await db.Categories.AnyAsync(c => c.Id == req.CategoryId && (c.IsActive || c.Id == ticket.CategoryId)))
            return BadRequest(new { message = "Please choose a valid category." });

        ticket.Title = req.Title.Trim();
        ticket.Description = req.Description.Trim();
        ticket.CategoryId = req.CategoryId;
        ticket.Priority = req.Priority;
        ticket.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return await LoadDetail(id);
    }

    /// <summary>Cancels a ticket. Only the submitter can cancel, and only while it is still Pending.</summary>
    [HttpPost("{id:int}/cancel")]
    public async Task<ActionResult<TicketDetailDto>> Cancel(int id)
    {
        var ticket = await db.Tickets.FindAsync(id);
        if (ticket is null || ticket.CreatedById != CurrentUserId) return NotFound();
        if (ticket.Status != TicketStatus.Pending)
            return BadRequest(new { message = "Only pending tickets can be cancelled." });

        ticket.Status = TicketStatus.Cancelled;
        ticket.UpdatedAt = DateTime.UtcNow;
        AddSystemRemark(ticket, "Ticket cancelled by the employee.");
        await db.SaveChangesAsync();
        return await LoadDetail(id);
    }

    [HttpPut("{id:int}/assign")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public async Task<ActionResult<TicketDetailDto>> Assign(int id, AssignTicketRequest req)
    {
        var ticket = await db.Tickets.Include(t => t.AssignedTo).FirstOrDefaultAsync(t => t.Id == id);
        if (ticket is null) return NotFound();
        if (ticket.Status is TicketStatus.Closed or TicketStatus.Cancelled)
            return BadRequest(new { message = "Closed or cancelled tickets cannot be assigned." });

        var tech = await db.Users.FirstOrDefaultAsync(u => u.Id == req.TechnicianId && u.Role == UserRole.Technician && u.IsActive);
        if (tech is null) return BadRequest(new { message = "Please choose an active technician." });
        if (ticket.AssignedToId == tech.Id) return await LoadDetail(id);

        var previous = ticket.AssignedTo?.FullName;
        ticket.AssignedToId = tech.Id;
        ticket.AssignedAt = DateTime.UtcNow;
        ticket.UpdatedAt = DateTime.UtcNow;
        if (ticket.Status is TicketStatus.Pending or TicketStatus.Resolved)
        {
            ticket.Status = TicketStatus.Assigned;
            ticket.ResolvedAt = null;
        }
        AddSystemRemark(ticket, previous is null
            ? $"Ticket assigned to {tech.FullName}."
            : $"Ticket reassigned from {previous} to {tech.FullName}.");
        await db.SaveChangesAsync();
        return await LoadDetail(id);
    }

    /// <summary>
    /// Updates ticket status. Technicians can move their assigned tickets to InProgress, OnHold or
    /// Resolved (a solution is required to resolve). Admins can set any status.
    /// </summary>
    [HttpPut("{id:int}/status")]
    [Authorize(Roles = $"{nameof(UserRole.Technician)},{nameof(UserRole.Admin)}")]
    public async Task<ActionResult<TicketDetailDto>> UpdateStatus(int id, UpdateStatusRequest req)
    {
        var ticket = await db.Tickets.FindAsync(id);
        if (ticket is null) return NotFound();

        var isAdmin = CurrentRole == UserRole.Admin;
        if (!isAdmin)
        {
            if (ticket.AssignedToId != CurrentUserId) return NotFound();
            if (!TechnicianSettable.Contains(req.Status))
                return BadRequest(new { message = "Technicians can only set In Progress, On Hold or Resolved." });
            if (ticket.Status is TicketStatus.Closed or TicketStatus.Cancelled)
                return BadRequest(new { message = "This ticket is already closed." });
        }

        if (req.Status is TicketStatus.Assigned or TicketStatus.InProgress or TicketStatus.OnHold or TicketStatus.Resolved
            && ticket.AssignedToId is null)
            return BadRequest(new { message = "Assign the ticket to a technician first." });

        var solution = string.IsNullOrWhiteSpace(req.Solution) ? ticket.Solution : req.Solution.Trim();
        if (req.Status == TicketStatus.Resolved && string.IsNullOrWhiteSpace(solution))
            return BadRequest(new { message = "Please describe the solution before resolving the ticket." });

        var now = DateTime.UtcNow;
        var old = ticket.Status;
        ticket.Status = req.Status;
        ticket.Solution = solution;
        ticket.UpdatedAt = now;

        switch (req.Status)
        {
            case TicketStatus.Resolved:
                ticket.ResolvedAt ??= now;
                ticket.ClosedAt = null;
                break;
            case TicketStatus.Closed:
                ticket.ResolvedAt ??= now;
                ticket.ClosedAt = now;
                break;
            default:
                ticket.ResolvedAt = null;
                ticket.ClosedAt = null;
                break;
        }

        if (old != req.Status)
            AddSystemRemark(ticket, $"Status changed from {Label(old)} to {Label(req.Status)}.");
        if (!string.IsNullOrWhiteSpace(req.Remark))
            db.TicketRemarks.Add(new TicketRemark { TicketId = ticket.Id, AuthorId = CurrentUserId, Message = req.Remark.Trim() });

        await db.SaveChangesAsync();
        return await LoadDetail(id);
    }

    [HttpPost("{id:int}/remarks")]
    public async Task<ActionResult<TicketDetailDto>> AddRemark(int id, AddRemarkRequest req)
    {
        var ticket = await VisibleTickets().FirstOrDefaultAsync(t => t.Id == id);
        if (ticket is null) return NotFound();
        if (ticket.Status == TicketStatus.Cancelled)
            return BadRequest(new { message = "Cannot add remarks to a cancelled ticket." });

        db.TicketRemarks.Add(new TicketRemark { TicketId = id, AuthorId = CurrentUserId, Message = req.Message.Trim() });
        ticket.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return await LoadDetail(id);
    }

    // ---------------------------------------------------------------------

    private IQueryable<Ticket> VisibleTickets()
    {
        var uid = CurrentUserId;
        return CurrentRole switch
        {
            UserRole.Admin => db.Tickets,
            UserRole.Technician => db.Tickets.Where(t => t.AssignedToId == uid || t.CreatedById == uid),
            _ => db.Tickets.Where(t => t.CreatedById == uid),
        };
    }

    private void AddSystemRemark(Ticket ticket, string message) =>
        db.TicketRemarks.Add(new TicketRemark { Ticket = ticket, AuthorId = CurrentUserId, Message = message, IsSystem = true });

    private static string Label(TicketStatus s) => s switch
    {
        TicketStatus.InProgress => "In Progress",
        TicketStatus.OnHold => "On Hold",
        _ => s.ToString(),
    };

    private async Task<TicketDetailDto> LoadDetail(int id)
    {
        var t = await db.Tickets.AsNoTracking()
            .Include(x => x.Category)
            .Include(x => x.CreatedBy)
            .Include(x => x.AssignedTo)
            .Include(x => x.Remarks).ThenInclude(r => r.Author)
            .AsSplitQuery()
            .FirstAsync(x => x.Id == id);

        return new TicketDetailDto(
            t.Id, t.Title, t.Description, t.Priority, t.Status, t.Solution,
            t.CategoryId, t.Category.Name,
            new UserSummaryDto(t.CreatedBy.Id, t.CreatedBy.FullName, t.CreatedBy.Email), t.CreatedBy.Department,
            t.AssignedTo is null ? null : new UserSummaryDto(t.AssignedTo.Id, t.AssignedTo.FullName, t.AssignedTo.Email),
            t.CreatedAt, t.UpdatedAt, t.AssignedAt, t.ResolvedAt, t.ClosedAt,
            t.Remarks.OrderBy(r => r.CreatedAt)
                .Select(r => new RemarkDto(r.Id, r.Message, r.IsSystem, r.CreatedAt, r.AuthorId, r.Author.FullName, r.Author.Role))
                .ToList());
    }
}
