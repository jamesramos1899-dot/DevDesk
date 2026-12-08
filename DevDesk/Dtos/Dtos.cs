using System.ComponentModel.DataAnnotations;
using DevDesk.Models;

namespace DevDesk.Dtos;

// ---------- Auth ----------
public record RegisterRequest(
    [Required, StringLength(100, MinimumLength = 2)] string FullName,
    [Required, EmailAddress, StringLength(150)] string Email,
    [Required, StringLength(100, MinimumLength = 8)] string Password,
    [StringLength(100)] string? Department,
    [StringLength(30)] string? PhoneNumber);

public record LoginRequest([Required, EmailAddress] string Email, [Required] string Password);

public record AuthResponse(string Token, DateTime ExpiresAt, UserDto User);

// ---------- Users ----------
public record UserDto(
    int Id, string FullName, string Email, UserRole Role, string? Department,
    string? PhoneNumber, string? Specialization, bool IsActive, DateTime CreatedAt)
{
    public static UserDto From(User u) => new(u.Id, u.FullName, u.Email, u.Role, u.Department,
        u.PhoneNumber, u.Specialization, u.IsActive, u.CreatedAt);
}

public record UserSummaryDto(int Id, string FullName, string Email);

public record CreateUserRequest(
    [Required, StringLength(100, MinimumLength = 2)] string FullName,
    [Required, EmailAddress, StringLength(150)] string Email,
    [Required, StringLength(100, MinimumLength = 8)] string Password,
    [Required] UserRole Role,
    [StringLength(100)] string? Department,
    [StringLength(30)] string? PhoneNumber,
    [StringLength(100)] string? Specialization);

public record UpdateUserRequest(
    [Required, StringLength(100, MinimumLength = 2)] string FullName,
    [Required, EmailAddress, StringLength(150)] string Email,
    [Required] UserRole Role,
    [StringLength(100)] string? Department,
    [StringLength(30)] string? PhoneNumber,
    [StringLength(100)] string? Specialization,
    bool IsActive,
    [StringLength(100, MinimumLength = 8)] string? NewPassword);

public record TechnicianWorkloadDto(int Id, string FullName, string Email, string? Specialization, int OpenTickets);

// ---------- Profile ----------
public record UpdateProfileRequest(
    [Required, StringLength(100, MinimumLength = 2)] string FullName,
    [StringLength(100)] string? Department,
    [StringLength(30)] string? PhoneNumber,
    [StringLength(100)] string? Specialization);

public record ChangePasswordRequest(
    [Required] string CurrentPassword,
    [Required, StringLength(100, MinimumLength = 8)] string NewPassword);

// ---------- Categories ----------
public record CategoryDto(int Id, string Name, string? Description, bool IsActive, int TicketCount);

public record CategoryRequest(
    [Required, StringLength(80, MinimumLength = 2)] string Name,
    [StringLength(300)] string? Description,
    bool IsActive = true);

// ---------- Tickets ----------
public record TicketListItemDto(
    int Id, string Title, TicketPriority Priority, TicketStatus Status,
    int CategoryId, string CategoryName,
    UserSummaryDto CreatedBy, UserSummaryDto? AssignedTo,
    DateTime CreatedAt, DateTime UpdatedAt, DateTime? ResolvedAt);

public record RemarkDto(int Id, string Message, bool IsSystem, DateTime CreatedAt, int AuthorId, string AuthorName, UserRole AuthorRole);

public record TicketDetailDto(
    int Id, string Title, string Description, TicketPriority Priority, TicketStatus Status, string? Solution,
    int CategoryId, string CategoryName,
    UserSummaryDto CreatedBy, string? CreatedByDepartment, UserSummaryDto? AssignedTo,
    DateTime CreatedAt, DateTime UpdatedAt, DateTime? AssignedAt, DateTime? ResolvedAt, DateTime? ClosedAt,
    IReadOnlyList<RemarkDto> Remarks);

public record CreateTicketRequest(
    [Required, StringLength(150, MinimumLength = 5)] string Title,
    [Required, StringLength(4000, MinimumLength = 10)] string Description,
    [Required] int CategoryId,
    [Required] TicketPriority Priority);

public record AssignTicketRequest([Required] int TechnicianId);

public record UpdateStatusRequest(
    [Required] TicketStatus Status,
    [StringLength(4000)] string? Solution,
    [StringLength(2000)] string? Remark);

public record AddRemarkRequest([Required, StringLength(2000, MinimumLength = 1)] string Message);

public record PagedResult<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);

// ---------- Dashboard / reports ----------
public record CountItem(string Label, int Count);

public record DashboardStatsDto(
    int TotalTickets, int OpenTickets, int PendingTickets, int InProgressTickets,
    int ResolvedTickets, int ClosedTickets, int CancelledTickets, int UnassignedTickets,
    int CriticalOpenTickets, int TotalEmployees, int TotalTechnicians,
    double? AverageResolutionHours,
    IReadOnlyList<CountItem> ByStatus, IReadOnlyList<CountItem> ByPriority,
    IReadOnlyList<CountItem> ByCategory, IReadOnlyList<TicketListItemDto> RecentTickets);

public record MyStatsDto(int Total, int Open, int InProgress, int Resolved, int Closed, IReadOnlyList<CountItem> ByStatus);

public record TechnicianPerformanceDto(int TechnicianId, string FullName, int Assigned, int Open, int Resolved, double? AverageResolutionHours);

public record ReportDto(
    DateTime From, DateTime To, int TotalTickets, int ResolvedOrClosed, double? AverageResolutionHours,
    IReadOnlyList<CountItem> ByStatus, IReadOnlyList<CountItem> ByPriority, IReadOnlyList<CountItem> ByCategory,
    IReadOnlyList<CountItem> ByDepartment, IReadOnlyList<CountItem> PerDay,
    IReadOnlyList<TechnicianPerformanceDto> Technicians);
