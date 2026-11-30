using System.Linq.Expressions;

using FlowForge.Application.Common.Responses;
using FlowForge.Application.Features.Reports.AssigneeSummary;
using FlowForge.Application.Features.Reports.ProductivityTrends;
using FlowForge.Application.Interfaces;
using FlowForge.Application.Services.Authentication;
using FlowForge.Domain.Common.Enums;
using FlowForge.Domain.Entities;
using FlowForge.Domain.Enums;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace FlowForge.Application.Features.Dashboard.GetSnapshot;

/// <summary>
/// Builds the signed-in user's role-specific dashboard in a handful of database
/// round-trips. The role comes from the validated organization session; the
/// client cannot request a more privileged snapshot.
/// </summary>
public sealed class GetDashboardSnapshotQueryHandler
    : IRequestHandler<GetDashboardSnapshotQuery, ApiResponse<DashboardSnapshot>>
{
        private const int MyOpenItemsCap = 100;
        private const int ProjectHealthCap = 8;
        private const int TeamWorkloadCap = 6;
        private const int RecentlyUpdatedCap = 8;
        private const int MinThroughputDays = 1;
        private const int MaxThroughputDays = 90;
        private const int GovernanceDays = 30;

    private readonly IApplicationDbContext _context;
    private readonly ICurrentUserService _currentUser;
    private readonly IMediator _mediator;

    public GetDashboardSnapshotQueryHandler(
        IApplicationDbContext context,
        ICurrentUserService currentUser,
        IMediator mediator)
    {
        _context = context;
        _currentUser = currentUser;
        _mediator = mediator;
    }

    public async Task<ApiResponse<DashboardSnapshot>> Handle(
        GetDashboardSnapshotQuery request,
        CancellationToken cancellationToken)
    {
        var actor = _currentUser.User;
        var organizationId = actor.OrganizationId;
        var userId = actor.UserId;
        var role = ResolveRole(actor.Role, actor.IsOwner);
        var isAdmin = role is DashboardRole.Admin or DashboardRole.Owner;

        var now = DateTime.UtcNow;
        var weekLimit = now.AddDays(7);

        var visible = _context.WorkItems
            .AsNoTracking()
            .Where(VisibleIn(organizationId));

        // ---- 1. workspace status mix: one grouped pass instead of five counts ----

        var workspaceGroups = await visible
            .GroupBy(x => x.Status)
            .Select(g => new StatusCount(
                g.Key,
                g.Count(),
                g.Count(x => x.DueDate != null && x.DueDate < now)))
            .ToListAsync(cancellationToken);

        var statusMix = new StatusMix
        {
            Total = workspaceGroups.Sum(x => x.Count),
            Active = SumFor(workspaceGroups, WorkItemStatus.Active),
            Completed = SumFor(workspaceGroups, WorkItemStatus.Completed),
            Blocked = SumFor(workspaceGroups, WorkItemStatus.Blocked),
            Overdue = workspaceGroups
                .Where(x => x.Status != WorkItemStatus.Completed)
                .Sum(x => x.Overdue)
        };

        // ---- 2. open work by priority ----

        var priorityGroups = await visible
            .Where(x => x.Status != WorkItemStatus.Completed)
            .GroupBy(x => x.Priority)
            .Select(g => new PriorityCount(g.Key, g.Count()))
            .ToListAsync(cancellationToken);

        var priorityMix = new PriorityMix
        {
            Total = priorityGroups.Sum(x => x.Count),
            Low = SumFor(priorityGroups, WorkItemPriority.Low),
            Medium = SumFor(priorityGroups, WorkItemPriority.Medium),
            High = SumFor(priorityGroups, WorkItemPriority.High),
            Critical = SumFor(priorityGroups, WorkItemPriority.Critical)
        };

        // ---- 3. project health, shared by every dashboard role ----

        var projectRows = await _context.Projects
            .AsNoTracking()
            .Where(x =>
                x.OrganizationId == organizationId &&
                !x.IsDeleted &&
                !x.IsArchived)
            .Select(x => new ProjectRow(
                x.Id,
                x.Name,
                x.Key,
                x.Color,
                x.Icon,
                x.Boards
                    .Where(b => !b.IsDeleted && !b.IsArchived)
                    .SelectMany(b => b.Columns)
                    .Where(c => !c.IsDeleted && !c.IsArchived)
                    .SelectMany(c => c.WorkItems)
                    .Count(w => !w.IsDeleted && !w.IsArchived),
                x.Boards
                    .Where(b => !b.IsDeleted && !b.IsArchived)
                    .SelectMany(b => b.Columns)
                    .Where(c => !c.IsDeleted && !c.IsArchived)
                    .SelectMany(c => c.WorkItems)
                    .Count(w =>
                        !w.IsDeleted &&
                        !w.IsArchived &&
                        w.Status == WorkItemStatus.Completed),
                x.Boards
                    .Where(b => !b.IsDeleted && !b.IsArchived)
                    .SelectMany(b => b.Columns)
                    .Where(c => !c.IsDeleted && !c.IsArchived)
                    .SelectMany(c => c.WorkItems)
                    .Count(w =>
                        !w.IsDeleted &&
                        !w.IsArchived &&
                        w.Status == WorkItemStatus.Blocked),
                x.Boards
                    .Where(b => !b.IsDeleted && !b.IsArchived)
                    .SelectMany(b => b.Columns)
                    .Where(c => !c.IsDeleted && !c.IsArchived)
                    .SelectMany(c => c.WorkItems)
                    .Count(w =>
                        !w.IsDeleted &&
                        !w.IsArchived &&
                        w.DueDate.HasValue &&
                        w.DueDate.Value < now &&
                        w.Status != WorkItemStatus.Completed)))
            .ToListAsync(cancellationToken);

        var riskiestProjects = projectRows
            .OrderByDescending(x => x.Overdue)
            .ThenByDescending(x => x.Blocked)
            .ThenByDescending(x => x.Total)
            .ThenBy(x => x.Name, StringComparer.OrdinalIgnoreCase)
            .Take(ProjectHealthCap)
            .Select(x => new ProjectHealth
            {
                ProjectId = x.Id,
                ProjectName = x.Name,
                ProjectKey = x.Key,
                Color = x.Color,
                Icon = x.Icon,
                Total = x.Total,
                Completed = x.Completed,
                Blocked = x.Blocked,
                Overdue = x.Overdue,
                CompletionPercentage = x.Total == 0
                    ? 0m
                    : Math.Round((decimal)x.Completed / x.Total * 100m, 2)
            })
            .ToList();

        // ---- 4. recent movement, shared by every dashboard role ----

        var recentlyUpdated = await visible
            .OrderByDescending(x => x.UpdatedAt ?? x.CreatedAt)
            .Take(RecentlyUpdatedCap)
            .Select(x => new WorkItemBrief
            {
                Id = x.Id,
                Title = x.Title,
                Status = x.Status.ToString(),
                Priority = x.Priority.ToString(),
                DueDate = x.DueDate,
                ProjectId = x.Column.Board.Project.Id,
                ProjectName = x.Column.Board.Project.Name,
                ProjectKey = x.Column.Board.Project.Key,
                BoardId = x.Column.Board.Id,
                BoardName = x.Column.Board.Name,
                LastActivityAt = x.UpdatedAt ?? x.CreatedAt
            })
            .ToListAsync(cancellationToken);

        // ---- 5. member-only personal work ----

        MyWorkSummary? myWork = null;
        IReadOnlyList<WorkItemBrief>? myOpenItems = null;

        if (role == DashboardRole.Member)
        {
            var myGroups = await visible
                .Where(x =>
                    x.AssigneeId == userId &&
                    x.Status != WorkItemStatus.Completed)
                .GroupBy(x => x.Status)
                .Select(g => new MyCount(
                    g.Key,
                    g.Count(),
                    g.Count(x => x.DueDate != null && x.DueDate < now),
                    g.Count(x =>
                        x.DueDate != null &&
                        x.DueDate >= now &&
                        x.DueDate <= weekLimit)))
                .ToListAsync(cancellationToken);

            myWork = new MyWorkSummary
            {
                Open = myGroups.Sum(x => x.Count),
                Overdue = myGroups.Sum(x => x.Overdue),
                DueSoon = myGroups.Sum(x => x.DueSoon),
                Blocked = SumFor(myGroups, WorkItemStatus.Blocked)
            };

            myOpenItems = await visible
                .Where(x =>
                    x.AssigneeId == userId &&
                    x.Status != WorkItemStatus.Completed)
                .OrderBy(x => x.DueDate == null)
                .ThenBy(x => x.DueDate)
                .ThenByDescending(x => x.Priority)
                .Take(MyOpenItemsCap)
                .Select(x => new WorkItemBrief
                {
                    Id = x.Id,
                    Title = x.Title,
                    Status = x.Status.ToString(),
                    Priority = x.Priority.ToString(),
                    DueDate = x.DueDate,
                    ProjectId = x.Column.Board.Project.Id,
                    ProjectName = x.Column.Board.Project.Name,
                    ProjectKey = x.Column.Board.Project.Key,
                    BoardId = x.Column.Board.Id,
                    BoardName = x.Column.Board.Name
                })
                .ToListAsync(cancellationToken);
        }

        // ---- 6. throughput: personal for Member, workspace-wide for Admin/Owner ----

        IReadOnlyList<TrendPoint>? throughput = null;

        if (role != DashboardRole.Viewer)
        {
            var throughputDays = Math.Clamp(request.Days, MinThroughputDays, MaxThroughputDays);
            var trends = await _mediator.Send(
                new GetProductivityTrendsQuery
                {
                    Days = throughputDays,
                    UserId = role == DashboardRole.Member ? userId : null
                },
                cancellationToken);

            throughput = (trends.Data ?? [])
                .Select(x => new TrendPoint
                {
                    Date = x.Date,
                    Created = x.Created,
                    Completed = x.Completed
                })
                .ToList();
        }

        // ---- 7. Admin/Owner operational data ----

        IReadOnlyList<WorkloadMember>? teamWorkload = null;
        WorkspaceHealthSummary? workspaceHealth = null;
        GovernanceSummary? governance = null;
        int? pendingInvitations = null;

        if (isAdmin)
        {
            pendingInvitations = await _context.OrganizationInvitations
                .AsNoTracking()
                .CountAsync(
                    x =>
                        x.OrganizationId == organizationId &&
                        !x.IsAccepted &&
                        x.ExpiresAt > now,
                    cancellationToken);

            var unassignedOpenWorkItems = await visible
                .CountAsync(
                    x =>
                        x.AssigneeId == null &&
                        x.Status != WorkItemStatus.Completed,
                    cancellationToken);

            var totalProjects = await _context.Projects
                .AsNoTracking()
                .CountAsync(
                    x => x.OrganizationId == organizationId && !x.IsDeleted,
                    cancellationToken);

            var memberCounts = await _context.OrganizationUsers
                .AsNoTracking()
                .Where(x => x.OrganizationId == organizationId)
                .GroupBy(x => x.Role)
                .Select(g => new { Role = g.Key, Count = g.Count() })
                .ToListAsync(cancellationToken);

            var totalMembers = memberCounts.Sum(x => x.Count);
            var adminCount = memberCounts
                .Where(x => x.Role == UserRole.Admin)
                .Sum(x => x.Count);

            workspaceHealth = new WorkspaceHealthSummary
            {
                TotalProjects = totalProjects,
                ActiveProjects = projectRows.Count,
                TotalMembers = totalMembers,
                OverdueWorkItems = statusMix.Overdue,
                BlockedWorkItems = statusMix.Blocked,
                UnassignedOpenWorkItems = unassignedOpenWorkItems,
                CompletedWorkItems = statusMix.Completed,
                PendingInvitations = pendingInvitations.Value
            };

            var workload = await _mediator.Send(
                new GetAssigneeSummaryQuery(),
                cancellationToken);

            teamWorkload = (workload.Data ?? [])
                .OrderByDescending(x => x.Assigned)
                .ThenBy(x => x.FullName, StringComparer.OrdinalIgnoreCase)
                .Take(TeamWorkloadCap)
                .Select(x => new WorkloadMember
                {
                    UserId = x.UserId,
                    FullName = x.FullName,
                    Assigned = x.Assigned,
                    Active = x.Active,
                    Completed = x.Completed,
                    Blocked = x.Blocked,
                    Overdue = x.Overdue
                })
                .ToList();

            if (role == DashboardRole.Owner)
            {
                var governanceStart = now.AddDays(-GovernanceDays);
                var sensitiveEvents = await _context.AuditLogs
                    .AsNoTracking()
                    .CountAsync(
                        x =>
                            x.OrganizationId == organizationId &&
                            x.IsSensitive &&
                            x.CreatedAt >= governanceStart,
                        cancellationToken);

                var archivedProjects = await _context.Projects
                    .AsNoTracking()
                    .CountAsync(
                        x =>
                            x.OrganizationId == organizationId &&
                            x.IsArchived,
                        cancellationToken);

                var archivedBoards = await _context.Boards
                    .AsNoTracking()
                    .CountAsync(
                        x =>
                            x.Project.OrganizationId == organizationId &&
                            x.IsArchived,
                        cancellationToken);

                governance = new GovernanceSummary
                {
                    TotalMembers = totalMembers,
                    AdminCount = adminCount,
                    OwnerName = actor.FullName,
                    SingleAdminRisk = adminCount <= 1,
                    PendingInvitations = pendingInvitations.Value,
                    SensitiveEventsLast30Days = sensitiveEvents,
                    ArchivedProjects = archivedProjects,
                    ArchivedBoards = archivedBoards
                };
            }
        }

        return ApiResponse<DashboardSnapshot>.SuccessResponse(
            new DashboardSnapshot
            {
                Role = role,
                IsOwner = actor.IsOwner,
                MyWork = myWork,
                MyOpenItems = myOpenItems,
                ProjectHealth = riskiestProjects,
                ProjectCount = projectRows.Count,
                TeamWorkload = teamWorkload,
                StatusMix = statusMix,
                PriorityMix = priorityMix,
                Throughput = throughput,
                RecentlyUpdated = recentlyUpdated,
                WorkspaceHealth = workspaceHealth,
                Governance = governance,
                GeneratedAtUtc = now
            },
            "Dashboard snapshot retrieved successfully.");
    }

    private static DashboardRole ResolveRole(UserRole role, bool isOwner)
    {
        if (isOwner && role == UserRole.Admin)
        {
            return DashboardRole.Owner;
        }

        return role switch
        {
            UserRole.Admin => DashboardRole.Admin,
            UserRole.Member => DashboardRole.Member,
            _ => DashboardRole.Viewer
        };
    }

    /// <summary>
    /// What a member may see: their own organization, with nothing archived or
    /// deleted anywhere up the project / board / column chain.
    /// </summary>
    private static Expression<Func<WorkItem, bool>> VisibleIn(Guid organizationId) =>
        x =>
            x.Column.Board.Project.OrganizationId == organizationId &&
            !x.Column.Board.Project.IsDeleted &&
            !x.Column.Board.Project.IsArchived &&
            !x.Column.Board.IsDeleted &&
            !x.Column.Board.IsArchived &&
            !x.Column.IsDeleted &&
            !x.Column.IsArchived &&
            !x.IsDeleted &&
            !x.IsArchived;

    private static int SumFor(IEnumerable<StatusCount> groups, WorkItemStatus status) =>
        groups.Where(x => x.Status == status).Sum(x => x.Count);

    private static int SumFor(IEnumerable<MyCount> groups, WorkItemStatus status) =>
        groups.Where(x => x.Status == status).Sum(x => x.Count);

    private static int SumFor(
        IEnumerable<PriorityCount> groups,
        WorkItemPriority priority) =>
        groups.Where(x => x.Priority == priority).Sum(x => x.Count);

    private sealed record StatusCount(
        WorkItemStatus Status,
        int Count,
        int Overdue);

    private sealed record MyCount(
        WorkItemStatus Status,
        int Count,
        int Overdue,
        int DueSoon);

    private sealed record PriorityCount(WorkItemPriority Priority, int Count);

    private sealed record ProjectRow(
        Guid Id,
        string Name,
        string Key,
        string Color,
        string? Icon,
        int Total,
        int Completed,
        int Blocked,
        int Overdue);
}
