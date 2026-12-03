using FlowForge.Application.Common.Exceptions;
using FlowForge.Application.Features.Authentication.CurrentUser;
using FlowForge.Application.Interfaces;
using FlowForge.Application.Services.Authentication;
using FlowForge.Application.Services.Chat;
using FlowForge.Domain.Entities;
using FlowForge.Domain.Events;
using FlowForge.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace FlowForge.Tests;

public sealed class OrganizationChatTests
{
    [Fact]
    public async Task OnlyActiveOrganizationMembersCanReadTheOrganizationRoom()
    {
        var organizationId = Guid.NewGuid();
        var memberId = Guid.NewGuid();
        var otherUserId = Guid.NewGuid();
        var organization = new Organization
        {
            Id = organizationId,
            Name = "Chat Organization",
            Slug = "chat-organization",
        };
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        using var db = new ApplicationDbContext(
            options,
            new FakeCurrentUserService(memberId, organizationId),
            new FakeDomainEventDispatcher());
        db.Organizations.Add(organization);
        db.OrganizationUsers.Add(new OrganizationUser
        {
            Id = Guid.NewGuid(),
            OrganizationId = organizationId,
            UserId = memberId,
            Organization = organization,
        });
        await db.SaveChangesAsync();

        var chatService = new ChatService(db);

        Assert.True(await chatService.IsOrganizationMemberAsync(organizationId, memberId));
        Assert.False(await chatService.IsOrganizationMemberAsync(organizationId, otherUserId));
        Assert.Empty(await chatService.GetMessagesAsync(
            memberId,
            organizationId.ToString(),
            "organization"));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            chatService.GetMessagesAsync(
                otherUserId,
                organizationId.ToString(),
                "organization"));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            chatService.GetMessagesAsync(
                memberId,
                "board-room",
                "board"));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            chatService.GetUnreadStateAsync(
                otherUserId,
                organizationId.ToString(),
                "organization"));
    }

    [Fact]
    public async Task UnreadStatePersistsItsBoundaryUntilTheUserReadsTheRoom()
    {
        var organizationId = Guid.NewGuid();
        var memberId = Guid.NewGuid();
        var otherUserId = Guid.NewGuid();
        var organization = new Organization
        {
            Id = organizationId,
            Name = "Chat Organization",
            Slug = "chat-organization",
        };
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        using var db = new ApplicationDbContext(
            options,
            new FakeCurrentUserService(memberId, organizationId),
            new FakeDomainEventDispatcher());
        db.Organizations.Add(organization);
        db.OrganizationUsers.Add(new OrganizationUser
        {
            Id = Guid.NewGuid(),
            OrganizationId = organizationId,
            UserId = memberId,
            Organization = organization,
        });
        var firstUnread = new ChatMessage(
            organizationId.ToString(),
            "organization",
            otherUserId,
            "Other user",
            "First unread message")
        {
            Id = Guid.NewGuid(),
        };
        var lastRead = new ChatMessage(
            organizationId.ToString(),
            "organization",
            memberId,
            "Member",
            "Last read message")
        {
            Id = Guid.NewGuid(),
        };
        db.ChatMessages.AddRange(firstUnread, lastRead);
        await db.SaveChangesAsync();

        var readTime = DateTime.UtcNow.AddMinutes(-10);
        firstUnread.CreatedAt = readTime;
        lastRead.CreatedAt = readTime.AddMinutes(1);
        await db.SaveChangesAsync();

        var chatService = new ChatService(db);
        var unreadState = await chatService.GetUnreadStateAsync(
            memberId,
            organizationId.ToString(),
            "organization");

        Assert.Equal(1, unreadState.UnreadCount);
        Assert.Equal(firstUnread.Id, unreadState.FirstUnreadMessageId);

        await chatService.MarkRoomReadAsync(
            memberId,
            organizationId.ToString(),
            "organization",
            lastRead.Id);

        var clearedState = await chatService.GetUnreadStateAsync(
            memberId,
            organizationId.ToString(),
            "organization");

        Assert.Equal(0, clearedState.UnreadCount);
        Assert.Null(clearedState.FirstUnreadMessageId);

        var nextUnread = new ChatMessage(
            organizationId.ToString(),
            "organization",
            otherUserId,
            "Other user",
            "A new message")
        {
            Id = Guid.NewGuid(),
        };
        db.ChatMessages.Add(nextUnread);
        await db.SaveChangesAsync();

        var nextState = await chatService.GetUnreadStateAsync(
            memberId,
            organizationId.ToString(),
            "organization");

        Assert.Equal(1, nextState.UnreadCount);
        Assert.Equal(nextUnread.Id, nextState.FirstUnreadMessageId);
    }

    private sealed class FakeCurrentUserService(
        Guid userId,
        Guid organizationId) : ICurrentUserService
    {
        public AuthenticatedUser User { get; } = new()
        {
            UserId = userId,
            OrganizationId = organizationId,
        };

        public AuthenticatedUser? TryGetUser() => User;
    }

    private sealed class FakeDomainEventDispatcher : IDomainEventDispatcher
    {
        public Task DispatchAsync<TEvent>(
            TEvent domainEvent,
            CancellationToken cancellationToken = default)
            where TEvent : IDomainEvent => Task.CompletedTask;
    }
}
