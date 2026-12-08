using System.Linq.Expressions;
using DevDesk.Dtos;
using DevDesk.Models;

namespace DevDesk.Services;

/// <summary>EF-translatable projections so list queries only select the columns they need.</summary>
public static class Mapping
{
    public static readonly Expression<Func<Ticket, TicketListItemDto>> ToListItem = t => new TicketListItemDto(
        t.Id, t.Title, t.Priority, t.Status, t.CategoryId, t.Category.Name,
        new UserSummaryDto(t.CreatedBy.Id, t.CreatedBy.FullName, t.CreatedBy.Email),
        t.AssignedTo == null ? null : new UserSummaryDto(t.AssignedTo.Id, t.AssignedTo.FullName, t.AssignedTo.Email),
        t.CreatedAt, t.UpdatedAt, t.ResolvedAt);
}
