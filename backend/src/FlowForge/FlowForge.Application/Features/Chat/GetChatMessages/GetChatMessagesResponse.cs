namespace FlowForge.Application.Features.Chat.GetChatMessages;

/// <summary>
/// Response containing a chat message.
/// </summary>
public sealed class GetChatMessagesResponse
{
    public Guid Id { get; init; }
    public string RoomId { get; init; } = string.Empty;
    public string RoomType { get; init; } = string.Empty;
    public Guid SenderId { get; init; }
    public string SenderName { get; init; } = string.Empty;
    public string Content { get; init; } = string.Empty;
    public DateTime CreatedAt { get; init; }
    public bool IsDeleted { get; init; }
}
