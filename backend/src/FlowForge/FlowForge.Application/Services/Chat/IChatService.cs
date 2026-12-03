using FlowForge.Application.Features.Chat.GetChatMessages;
using FlowForge.Application.Features.Chat.GetChatUnreadState;
using FlowForge.Application.Features.Chat.SendChatMessage;

namespace FlowForge.Application.Services.Chat;

/// <summary>
/// Defines operations for managing chat messages and rooms.
/// </summary>
public interface IChatService
{
    /// <summary>
    /// Checks whether a user is an active member of an organization.
    /// </summary>
    Task<bool> IsOrganizationMemberAsync(
        Guid organizationId,
        Guid userId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Sends a message to a room.
    /// </summary>
    Task<SendChatMessageResponse> SendAsync(
        SendChatMessageRequest request,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Gets message history for a room.
    /// </summary>
    Task<List<GetChatMessagesResponse>> GetMessagesAsync(
        Guid userId,
        string roomId,
        string roomType,
        int page = 1,
        int pageSize = 50,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Gets the unread message boundary and count for a user's room.
    /// </summary>
    Task<ChatUnreadStateResponse> GetUnreadStateAsync(
        Guid userId,
        string roomId,
        string roomType,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Marks all messages currently in a room as read for a user.
    /// </summary>
    Task MarkRoomReadAsync(
        Guid userId,
        string roomId,
        string roomType,
        Guid lastReadMessageId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Deletes a message if owned by the requesting user.
    /// </summary>
    Task DeleteMessageAsync(
        Guid messageId,
        Guid userId,
        CancellationToken cancellationToken = default);
}
