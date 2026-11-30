using System.Reflection;
using System.Text.Json;

using FlowForge.API.Controllers;
using FlowForge.Application.Common.Responses;
using FlowForge.Application.Features.Authentication.CurrentUser;
using FlowForge.Application.Features.Dashboard.GetSnapshot;
using FlowForge.Application.Features.Reports.AssigneeSummary;
using FlowForge.Application.Features.Reports.ProductivityTrends;
using FlowForge.Application.Interfaces;
using FlowForge.Application.Services.Authentication;
using FlowForge.Domain.Common.Enums;
using FlowForge.Domain.Entities;
using FlowForge.Domain.Enums;
using FlowForge.Domain.Events;
using FlowForge.Infrastructure.Persistence;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace FlowForge.Tests;

public sealed class DashboardAuthorizationTests
{
    [Fact]
    public void DashboardRequiresValidatedOrganizationViewerPolicy()
    {
        var authorize = typeof(DashboardController)
            .GetCustomAttribute<AuthorizeAttribute>();

        Assert.NotNull(authorize);
        Assert.Equal("RequireViewer", authorize.Policy);
    }

    [Fact]
    public async Task ViewerSnapshotExcludesPersonalTeamAndGovernanceData()
    {
        var snapshot = await SnapshotFor(UserRole.Viewer, isOwner: false);

        Assert.Equal(DashboardRole.Viewer, snapshot.Role);
        Assert.NotNull(snapshot.StatusMix);
        Assert.NotNull(snapshot.PriorityMix);
        Assert.NotNull(snapshot.ProjectHealth);
        Assert.NotNull(snapshot.RecentlyUpdated);
        Assert.Null(snapshot.MyWork);
        Assert.Null(snapshot.MyOpenItems);
        Assert.Null(snapshot.TeamWorkload);
        Assert.Null(snapshot.Throughput);
        Assert.Null(snapshot.WorkspaceHealth);
        Assert.Null(snapshot.Governance);

        var json = JsonSerializer.Serialize(snapshot);
        Assert.DoesNotContain("\"myWork\"", json);
        Assert.DoesNotContain("\"teamWorkload\"", json);
        Assert.DoesNotContain("\"workspaceHealth\"", json);
        Assert.DoesNotContain("\"governance\"", json);
    }

    [Fact]
    public async Task MemberSnapshotIncludesPersonalWorkButExcludesTeamPermissions()
    {
        var snapshot = await SnapshotFor(UserRole.Member, isOwner: false);

        Assert.Equal(DashboardRole.Member, snapshot.Role);
        Assert.NotNull(snapshot.MyWork);
        Assert.NotNull(snapshot.MyOpenItems);
        Assert.NotNull(snapshot.Throughput);
        Assert.NotNull(snapshot.StatusMix);
        Assert.NotNull(snapshot.ProjectHealth);
        Assert.Null(snapshot.TeamWorkload);
        Assert.Null(snapshot.WorkspaceHealth);
        Assert.Null(snapshot.Governance);
    }

    [Fact]
    public async Task AdminSnapshotIncludesOperationsButExcludesOwnerGovernance()
    {
        var snapshot = await SnapshotFor(UserRole.Admin, isOwner: false);

        Assert.Equal(DashboardRole.Admin, snapshot.Role);
        Assert.NotNull(snapshot.WorkspaceHealth);
        Assert.NotNull(snapshot.TeamWorkload);
        Assert.NotNull(snapshot.Throughput);
        Assert.NotNull(snapshot.StatusMix);
        Assert.NotNull(snapshot.ProjectHealth);
        Assert.Null(snapshot.MyWork);
        Assert.Null(snapshot.MyOpenItems);
        Assert.Null(snapshot.Governance);
    }

    [Fact]
    public async Task OwnerSnapshotIncludesAdminOperationsAndGovernance()
    {
        var snapshot = await SnapshotFor(UserRole.Admin, isOwner: true);

        Assert.Equal(DashboardRole.Owner, snapshot.Role);
        Assert.True(snapshot.IsOwner);
        Assert.NotNull(snapshot.WorkspaceHealth);
        Assert.NotNull(snapshot.TeamWorkload);
        Assert.NotNull(snapshot.Throughput);
        Assert.NotNull(snapshot.Governance);
        Assert.Null(snapshot.MyWork);
        Assert.Null(snapshot.MyOpenItems);
    }

    [Fact]
    public async Task ProductivityTrendsCanBeScopedToOneAssigneeWithoutChangingWorkspaceMode()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var organizationId = Guid.NewGuid();
        var targetUserId = Guid.NewGuid();
        var otherUserId = Guid.NewGuid();
        var currentUser = new FakeCurrentUserService
        {
            User = new AuthenticatedUser
            {
                UserId = targetUserId,
                OrganizationId = organizationId,
                Role = UserRole.Member
            }
        };
        using var db = new ApplicationDbContext(
            options,
            currentUser,
            new FakeDomainEventDispatcher());
        var project = new Project(organizationId, "Project", "PRJ", null, "#2563EB", null);
        var board = new Board(project.Id, "Board", null);
        var column = new Column(board.Id, "To do", null, 0);
        var targetItem = new WorkItem(column.Id, "Target", null, WorkItemPriority.Medium, null, 0)
        {
            Id = Guid.NewGuid(),
            CreatedAt = DateTime.UtcNow
        };
        var otherItem = new WorkItem(column.Id, "Other", null, WorkItemPriority.Medium, null, 0)
        {
            Id = Guid.NewGuid(),
            CreatedAt = DateTime.UtcNow
        };
        targetItem.AssignTo(targetUserId);
        otherItem.AssignTo(otherUserId);
        db.Projects.Add(project);
        db.Boards.Add(board);
        db.Columns.Add(column);
        db.WorkItems.AddRange(targetItem, otherItem);
        await db.SaveChangesAsync();
        var handler = new GetProductivityTrendsQueryHandler(db, currentUser);

        var personal = await handler.Handle(
            new GetProductivityTrendsQuery { Days = 1, UserId = targetUserId },
            CancellationToken.None);
        var workspace = await handler.Handle(
            new GetProductivityTrendsQuery { Days = 1 },
            CancellationToken.None);

        Assert.Equal(1, personal.Data!.Single().Created);
        Assert.Equal(2, workspace.Data!.Single().Created);
    }

    private static async Task<DashboardSnapshot> SnapshotFor(UserRole role, bool isOwner)
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var currentUser = new FakeCurrentUserService
        {
            User = new AuthenticatedUser
            {
                UserId = Guid.NewGuid(),
                Email = "dashboard@example.com",
                FullName = "Dashboard User",
                OrganizationId = Guid.NewGuid(),
                Role = role,
                IsOwner = isOwner
            }
        };
        using var db = new ApplicationDbContext(
            options,
            currentUser,
            new FakeDomainEventDispatcher());
        var handler = new GetDashboardSnapshotQueryHandler(
            db,
            currentUser,
            new FakeMediator());

        var response = await handler.Handle(
            new GetDashboardSnapshotQuery(),
            CancellationToken.None);

        Assert.True(response.Success);
        return response.Data!;
    }

    private sealed class FakeCurrentUserService : ICurrentUserService
    {
        public AuthenticatedUser User { get; set; } = default!;
        public AuthenticatedUser? TryGetUser() => User;
    }

    private sealed class FakeDomainEventDispatcher : IDomainEventDispatcher
    {
        public Task DispatchAsync<TEvent>(
            TEvent domainEvent,
            CancellationToken cancellationToken = default)
            where TEvent : IDomainEvent => Task.CompletedTask;
    }

    private sealed class FakeMediator : IMediator
    {
        public Task<TResponse> Send<TResponse>(
            IRequest<TResponse> request,
            CancellationToken cancellationToken = default)
        {
            object response = request switch
            {
                GetAssigneeSummaryQuery =>
                    ApiResponse<List<GetAssigneeSummaryResponse>>.SuccessResponse([]),
                GetProductivityTrendsQuery =>
                    ApiResponse<List<GetProductivityTrendsResponse>>.SuccessResponse([]),
                _ => throw new NotSupportedException()
            };

            return Task.FromResult((TResponse)response);
        }

        public Task Send<TRequest>(
            TRequest request,
            CancellationToken cancellationToken = default)
            where TRequest : IRequest => Task.CompletedTask;

        public Task<object?> Send(
            object request,
            CancellationToken cancellationToken = default) =>
            throw new NotSupportedException();

        public IAsyncEnumerable<TResponse> CreateStream<TResponse>(
            IStreamRequest<TResponse> request,
            CancellationToken cancellationToken = default) =>
            throw new NotSupportedException();

        public IAsyncEnumerable<object?> CreateStream(
            object request,
            CancellationToken cancellationToken = default) =>
            throw new NotSupportedException();

        public Task Publish<TNotification>(
            TNotification notification,
            CancellationToken cancellationToken = default)
            where TNotification : INotification => Task.CompletedTask;

        public Task Publish(
            object notification,
            CancellationToken cancellationToken = default) =>
            Task.CompletedTask;
    }
}
