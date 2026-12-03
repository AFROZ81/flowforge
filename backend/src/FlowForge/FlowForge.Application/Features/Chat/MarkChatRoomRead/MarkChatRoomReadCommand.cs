using MediatR;

namespace FlowForge.Application.Features.Chat.MarkChatRoomRead;

/// <summary>
/// Marks an organization chat room as read for a user.
/// </summary>
public sealed record MarkChatRoomReadCommand(
    Guid UserId,
    string RoomId,
    string RoomType,
    Guid LastReadMessageId) : IRequest;
