using System.ComponentModel.DataAnnotations;

namespace FlowForge.Application.Features.Chat.SendChatMessage;

/// <summary>
/// Request to send a chat message to a room.
/// </summary>
public sealed class SendChatMessageRequest
{
    /// <summary>
    /// The organization ID for the organization's General room.
    /// </summary>
    [Required]
    [StringLength(256)]
    public string RoomId { get; init; } = string.Empty;

    /// <summary>
    /// The room type: "organization".
    /// </summary>
    [Required]
    [StringLength(32)]
    public string RoomType { get; init; } = string.Empty;

    /// <summary>
    /// The message content.
    /// </summary>
    [Required]
    [StringLength(4000)]
    public string Content { get; init; } = string.Empty;

    /// <summary>
    /// The ID of the user sending the message.
    /// </summary>
    [Required]
    public Guid SenderId { get; init; }

    /// <summary>
    /// A client-supplied display name; the API replaces it with the authenticated user's name.
    /// </summary>
    [Required]
    [StringLength(200)]
    public string SenderName { get; init; } = string.Empty;
}
