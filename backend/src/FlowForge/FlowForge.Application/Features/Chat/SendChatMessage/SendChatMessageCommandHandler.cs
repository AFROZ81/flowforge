using FlowForge.Application.Features.Chat.SendChatMessage;
using FlowForge.Application.Services.Chat;
using MediatR;

namespace FlowForge.Application.Features.Chat.SendChatMessage;

/// <summary>
/// Handles <see cref="SendChatMessageCommand"/>.
/// </summary>
public sealed class SendChatMessageCommandHandler : IRequestHandler<SendChatMessageCommand, SendChatMessageResponse>
{
    private readonly IChatService _chatService;

    public SendChatMessageCommandHandler(IChatService chatService)
    {
        _chatService = chatService;
    }

    public async Task<SendChatMessageResponse> Handle(
        SendChatMessageCommand request,
        CancellationToken cancellationToken)
    {
        return await _chatService.SendAsync(
            new SendChatMessageRequest
            {
                RoomId = request.RoomId,
                RoomType = request.RoomType,
                Content = request.Content,
                SenderId = request.SenderId,
                SenderName = request.SenderName,
            },
            cancellationToken);
    }
}
