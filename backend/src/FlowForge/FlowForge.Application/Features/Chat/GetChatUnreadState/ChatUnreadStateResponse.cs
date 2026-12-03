namespace FlowForge.Application.Features.Chat.GetChatUnreadState;

/// <summary>
/// Describes the unread messages in an organization chat room.
/// </summary>
public sealed record ChatUnreadStateResponse(
    Guid? FirstUnreadMessageId,
    int UnreadCount);
