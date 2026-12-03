using FlowForge.Application.Services.Chat;
using MediatR;

namespace FlowForge.Application.Features.Chat.GetChatUnreadState;

/// <summary>
/// Handles <see cref="GetChatUnreadStateQuery"/>.
/// </summary>
public sealed class GetChatUnreadStateQueryHandler
    : IRequestHandler<GetChatUnreadStateQuery, ChatUnreadStateResponse>
{
    private readonly IChatService _chatService;

    public GetChatUnreadStateQueryHandler(IChatService chatService)
    {
        _chatService = chatService;
    }

    public Task<ChatUnreadStateResponse> Handle(
        GetChatUnreadStateQuery request,
        CancellationToken cancellationToken)
    {
        return _chatService.GetUnreadStateAsync(
            request.UserId,
            request.RoomId,
            request.RoomType,
            cancellationToken);
    }
}
