using MediatR;

namespace FlowForge.Application.Features.Chat.GetChatUnreadState;

/// <summary>
/// Gets a user's unread state for an organization chat room.
/// </summary>
public sealed record GetChatUnreadStateQuery(
    Guid UserId,
    string RoomId,
    string RoomType) : IRequest<ChatUnreadStateResponse>;
