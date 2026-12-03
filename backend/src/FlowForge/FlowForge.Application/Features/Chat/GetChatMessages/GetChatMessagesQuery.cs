using MediatR;

namespace FlowForge.Application.Features.Chat.GetChatMessages;

/// <summary>
/// Query to get message history for a room.
/// </summary>
public sealed class GetChatMessagesQuery : IRequest<List<GetChatMessagesResponse>>
{
    public Guid UserId { get; init; }
    public string RoomId { get; init; } = string.Empty;
    public string RoomType { get; init; } = string.Empty;
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 50;
}
