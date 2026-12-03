using FlowForge.Application.Features.Chat.GetChatMessages;
using FlowForge.Application.Features.Chat.GetChatUnreadState;
using FlowForge.Application.Features.Chat.SendChatMessage;
using FlowForge.Application.Common.Exceptions;
using FlowForge.Application.Interfaces;
using FlowForge.Domain.Entities;
using FlowForge.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace FlowForge.Application.Services.Chat;

/// <summary>
/// Handles chat message persistence and retrieval.
/// </summary>
public sealed class ChatService : IChatService
{
    private readonly IApplicationDbContext _context;

    public ChatService(IApplicationDbContext context)
    {
        _context = context;
    }

    public Task<bool> IsOrganizationMemberAsync(
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        return _context.OrganizationUsers
            .AnyAsync(membership =>
                membership.OrganizationId == organizationId &&
                membership.UserId == userId &&
                membership.Organization.IsActive &&
                !membership.Organization.IsDeleted,
                cancellationToken);
    }

    public async Task<SendChatMessageResponse> SendAsync(
        SendChatMessageRequest request,
        CancellationToken cancellationToken = default)
    {
        await EnsureOrganizationRoomAccessAsync(
            request.RoomId,
            request.RoomType,
            request.SenderId,
            cancellationToken);

        var message = new ChatMessage(
            request.RoomId,
            request.RoomType,
            request.SenderId,
            request.SenderName,
            request.Content);

        _context.ChatMessages.Add(message);
        await _context.SaveChangesAsync(cancellationToken);

        return new SendChatMessageResponse
        {
            Id = message.Id,
            RoomId = message.RoomId,
            RoomType = message.RoomType,
            SenderId = message.SenderId,
            SenderName = message.SenderName,
            Content = message.Content,
            CreatedAt = message.CreatedAt,
        };
    }

    public async Task<List<GetChatMessagesResponse>> GetMessagesAsync(
        Guid userId,
        string roomId,
        string roomType,
        int page = 1,
        int pageSize = 50,
        CancellationToken cancellationToken = default)
    {
        await EnsureOrganizationRoomAccessAsync(
            roomId,
            roomType,
            userId,
            cancellationToken);

        if (page < 1) page = 1;
        if (pageSize < 1 || pageSize > 100) pageSize = 50;

        var messages = await _context.ChatMessages
            .AsNoTracking()
            .Where(m =>
                m.RoomId == roomId &&
                m.RoomType == roomType &&
                !m.IsDeleted)
            .OrderByDescending(m => m.CreatedAt)
            .ThenByDescending(m => m.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(m => new GetChatMessagesResponse
            {
                Id = m.Id,
                RoomId = m.RoomId,
                RoomType = m.RoomType,
                SenderId = m.SenderId,
                SenderName = m.SenderName,
                Content = m.Content,
                CreatedAt = m.CreatedAt,
                IsDeleted = m.IsDeleted,
            })
            .ToListAsync(cancellationToken);

        return messages
            .OrderBy(message => message.CreatedAt)
            .ThenBy(message => message.Id)
            .ToList();
    }

    public async Task<ChatUnreadStateResponse> GetUnreadStateAsync(
        Guid userId,
        string roomId,
        string roomType,
        CancellationToken cancellationToken = default)
    {
        await EnsureOrganizationRoomAccessAsync(
            roomId,
            roomType,
            userId,
            cancellationToken);

        var organizationId = Guid.Parse(roomId);
        var membership = await _context.OrganizationUsers
            .AsNoTracking()
            .FirstOrDefaultAsync(
                item => item.OrganizationId == organizationId &&
                    item.UserId == userId,
                cancellationToken);

        if (membership is null)
        {
            throw new ForbiddenException("You do not have access to this organization's chat.");
        }

        var unreadMessages = _context.ChatMessages
            .AsNoTracking()
            .Where(message =>
                message.RoomId == roomId &&
                message.RoomType == roomType &&
                message.SenderId != userId &&
                !message.IsDeleted);

        if (membership.ChatLastReadAt is DateTime lastReadAt)
        {
            unreadMessages = unreadMessages.Where(
                message => message.CreatedAt > lastReadAt);
        }

        var unreadCount = await unreadMessages.CountAsync(cancellationToken);
        var firstUnreadMessageId = await unreadMessages
            .OrderBy(message => message.CreatedAt)
            .ThenBy(message => message.Id)
            .Select(message => (Guid?)message.Id)
            .FirstOrDefaultAsync(cancellationToken);

        return new ChatUnreadStateResponse(firstUnreadMessageId, unreadCount);
    }

    public async Task MarkRoomReadAsync(
        Guid userId,
        string roomId,
        string roomType,
        Guid lastReadMessageId,
        CancellationToken cancellationToken = default)
    {
        await EnsureOrganizationRoomAccessAsync(
            roomId,
            roomType,
            userId,
            cancellationToken);

        var organizationId = Guid.Parse(roomId);
        var membership = await _context.OrganizationUsers
            .FirstOrDefaultAsync(
                item => item.OrganizationId == organizationId &&
                    item.UserId == userId,
                cancellationToken);

        if (membership is null)
        {
            throw new ForbiddenException("You do not have access to this organization's chat.");
        }

        var readThrough = await _context.ChatMessages
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(
                message => message.Id == lastReadMessageId &&
                    message.RoomId == roomId &&
                    message.RoomType == roomType,
                cancellationToken);

        if (readThrough is null)
        {
            throw new KeyNotFoundException("The read message was not found in this room.");
        }

        membership.MarkChatAsRead(readThrough.CreatedAt);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteMessageAsync(
        Guid messageId,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var message = await _context.ChatMessages
            .FirstOrDefaultAsync(m => m.Id == messageId && !m.IsDeleted, cancellationToken);

        if (message == null)
            throw new KeyNotFoundException("Message not found.");

        await EnsureOrganizationRoomAccessAsync(
            message.RoomId,
            message.RoomType,
            userId,
            cancellationToken);

        if (message.SenderId != userId)
            throw new ForbiddenException("You can only delete your own messages.");

        message.Delete();
        await _context.SaveChangesAsync(cancellationToken);
    }

    private async Task EnsureOrganizationRoomAccessAsync(
        string roomId,
        string roomType,
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (!string.Equals(roomType, "organization", StringComparison.OrdinalIgnoreCase) ||
            !Guid.TryParse(roomId, out var organizationId) ||
            !await IsOrganizationMemberAsync(organizationId, userId, cancellationToken))
        {
            throw new ForbiddenException("You do not have access to this organization's chat.");
        }
    }
}
