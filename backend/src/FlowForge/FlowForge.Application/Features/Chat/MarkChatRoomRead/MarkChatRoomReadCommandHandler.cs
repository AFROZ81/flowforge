using FlowForge.Application.Services.Chat;
using MediatR;

namespace FlowForge.Application.Features.Chat.MarkChatRoomRead;

/// <summary>
/// Handles <see cref="MarkChatRoomReadCommand"/>.
/// </summary>
public sealed class MarkChatRoomReadCommandHandler
    : IRequestHandler<MarkChatRoomReadCommand>
{
    private readonly IChatService _chatService;

    public MarkChatRoomReadCommandHandler(IChatService chatService)
    {
        _chatService = chatService;
    }

    public Task Handle(
        MarkChatRoomReadCommand request,
        CancellationToken cancellationToken)
    {
        return _chatService.MarkRoomReadAsync(
            request.UserId,
            request.RoomId,
            request.RoomType,
            request.LastReadMessageId,
            cancellationToken);
    }
}
