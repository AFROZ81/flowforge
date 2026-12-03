using FlowForge.Domain.Common.Base;

namespace FlowForge.Domain.Entities;

/// <summary>
/// Represents a message in an organization's General chat room.
/// </summary>
public sealed class ChatMessage : EntityBase
{
    public string RoomId { get; private set; } = string.Empty;

    public string RoomType { get; private set; } = string.Empty;

    public Guid SenderId { get; private set; }

    public string SenderName { get; private set; } = string.Empty;

    public string Content { get; private set; } = string.Empty;

    private ChatMessage()
    {
    }

    public ChatMessage(
        string roomId,
        string roomType,
        Guid senderId,
        string senderName,
        string content)
    {
        RoomId = roomId;
        RoomType = roomType;
        SenderId = senderId;
        SenderName = senderName;
        Content = content.Trim();
    }

    public void Edit(string content)
    {
        var trimmedContent = content.Trim();

        if (Content == trimmedContent)
            return;

        Content = trimmedContent;
        UpdatedAt = DateTime.UtcNow;
    }

    public void Delete()
    {
        if (IsDeleted)
            return;

        IsDeleted = true;
        DeletedAt = DateTime.UtcNow;
    }
}
