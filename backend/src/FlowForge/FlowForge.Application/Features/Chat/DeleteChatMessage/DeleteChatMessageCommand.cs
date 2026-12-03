using MediatR;

namespace FlowForge.Application.Features.Chat.DeleteChatMessage;

/// <summary>
/// Command to delete a chat message.
/// </summary>
public sealed class DeleteChatMessageCommand : IRequest
{
    public Guid MessageId { get; init; }
    public Guid UserId { get; init; }
}
