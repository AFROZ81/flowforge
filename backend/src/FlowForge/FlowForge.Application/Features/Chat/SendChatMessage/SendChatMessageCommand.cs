using MediatR;

namespace FlowForge.Application.Features.Chat.SendChatMessage;

/// <summary>
/// Command to send a chat message to a room.
/// </summary>
public sealed class SendChatMessageCommand : IRequest<SendChatMessageResponse>
{
    public string RoomId { get; init; } = string.Empty;
    public string RoomType { get; init; } = string.Empty;
    public string Content { get; init; } = string.Empty;
    public Guid SenderId { get; init; }
    public string SenderName { get; init; } = string.Empty;
}
