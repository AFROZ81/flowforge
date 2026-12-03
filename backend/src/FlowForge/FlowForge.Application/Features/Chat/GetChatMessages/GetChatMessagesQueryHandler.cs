using FlowForge.Application.Features.Chat.GetChatMessages;
using FlowForge.Application.Services.Chat;
using MediatR;

namespace FlowForge.Application.Features.Chat.GetChatMessages;

/// <summary>
/// Handles <see cref="GetChatMessagesQuery"/>.
/// </summary>
public sealed class GetChatMessagesQueryHandler : IRequestHandler<GetChatMessagesQuery, List<GetChatMessagesResponse>>
{
    private readonly IChatService _chatService;

    public GetChatMessagesQueryHandler(IChatService chatService)
    {
        _chatService = chatService;
    }

    public async Task<List<GetChatMessagesResponse>> Handle(
        GetChatMessagesQuery request,
        CancellationToken cancellationToken)
    {
        return await _chatService.GetMessagesAsync(
            request.UserId,
            request.RoomId,
            request.RoomType,
            request.Page,
            request.PageSize,
            cancellationToken);
    }
}
