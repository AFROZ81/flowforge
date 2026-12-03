using FlowForge.Application.Features.Chat.DeleteChatMessage;
using FlowForge.Application.Services.Chat;
using MediatR;

namespace FlowForge.Application.Features.Chat.DeleteChatMessage;

/// <summary>
/// Handles <see cref="DeleteChatMessageCommand"/>.
/// </summary>
public sealed class DeleteChatMessageCommandHandler : IRequestHandler<DeleteChatMessageCommand>
{
    private readonly IChatService _chatService;

    public DeleteChatMessageCommandHandler(IChatService chatService)
    {
        _chatService = chatService;
    }

    public async Task Handle(
        DeleteChatMessageCommand request,
        CancellationToken cancellationToken)
    {
        await _chatService.DeleteMessageAsync(
            request.MessageId,
            request.UserId,
            cancellationToken);
    }
}
