using FlowForge.API.Hubs;
using FlowForge.Application.Features.Chat.DeleteChatMessage;
using FlowForge.Application.Features.Chat.GetChatMessages;
using FlowForge.Application.Features.Chat.GetChatUnreadState;
using FlowForge.Application.Features.Chat.MarkChatRoomRead;
using FlowForge.Application.Features.Chat.SendChatMessage;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using System.Security.Claims;

namespace FlowForge.API.Controllers;

/// <summary>
/// Handles chat message endpoints.
/// </summary>
[ApiController]
[Authorize]
[Route("api/[controller]")]
public sealed class ChatController : ControllerBase
{
    private readonly IMediator _mediator;
    private readonly IHubContext<ChatHub> _chatHub;

    public ChatController(
        IMediator mediator,
        IHubContext<ChatHub> chatHub)
    {
        _mediator = mediator;
        _chatHub = chatHub;
    }

    /// <summary>
    /// Sends a message to a chat room.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(SendChatMessageResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<SendChatMessageResponse>> Send(
        [FromBody] SendChatMessageRequest request,
        CancellationToken cancellationToken)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);
        if (userIdClaim == null || !Guid.TryParse(userIdClaim.Value, out var userId))
        {
            return Unauthorized();
        }

        if (!IsCurrentOrganizationRoom(request.RoomId, request.RoomType))
        {
            return Forbid();
        }

        var response = await _mediator.Send(
            new SendChatMessageCommand
            {
                RoomId = request.RoomId,
                RoomType = request.RoomType,
                Content = request.Content,
                SenderId = userId,
                SenderName = User.Identity?.Name ?? "Unknown",
            },
            cancellationToken);

        var groupName = $"room:{request.RoomType}:{request.RoomId}";

        await _chatHub.Clients.Group(groupName).SendAsync(
            "ReceiveMessage",
            response,
            cancellationToken);

        return Ok(response);
    }

    /// <summary>
    /// Gets message history for a room.
    /// </summary>
    [HttpGet("{roomId}/messages")]
    [ProducesResponseType(typeof(List<GetChatMessagesResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<List<GetChatMessagesResponse>>> GetMessages(
        string roomId,
        [FromQuery] string roomType,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50,
        CancellationToken cancellationToken = default)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);
        if (userIdClaim == null || !Guid.TryParse(userIdClaim.Value, out var userId))
        {
            return Unauthorized();
        }

        if (!IsCurrentOrganizationRoom(roomId, roomType))
        {
            return Forbid();
        }

        var messages = await _mediator.Send(
            new GetChatMessagesQuery
            {
                UserId = userId,
                RoomId = roomId,
                RoomType = roomType,
                Page = page,
                PageSize = pageSize,
            },
            cancellationToken);

        return Ok(messages);
    }

    /// <summary>
    /// Gets the unread message boundary and count for a room.
    /// </summary>
    [HttpGet("{roomId}/unread")]
    [ProducesResponseType(typeof(ChatUnreadStateResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<ChatUnreadStateResponse>> GetUnreadState(
        string roomId,
        [FromQuery] string roomType,
        CancellationToken cancellationToken)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);
        if (userIdClaim == null || !Guid.TryParse(userIdClaim.Value, out var userId))
        {
            return Unauthorized();
        }

        if (!IsCurrentOrganizationRoom(roomId, roomType))
        {
            return Forbid();
        }

        var unreadState = await _mediator.Send(
            new GetChatUnreadStateQuery(userId, roomId, roomType),
            cancellationToken);

        return Ok(unreadState);
    }

    /// <summary>
    /// Marks the organization chat room as read for the current user.
    /// </summary>
    [HttpPut("{roomId}/read")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> MarkRoomRead(
        string roomId,
        [FromQuery] string roomType,
        [FromQuery] Guid lastReadMessageId,
        CancellationToken cancellationToken)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);
        if (userIdClaim == null || !Guid.TryParse(userIdClaim.Value, out var userId))
        {
            return Unauthorized();
        }

        if (!IsCurrentOrganizationRoom(roomId, roomType))
        {
            return Forbid();
        }

        await _mediator.Send(
            new MarkChatRoomReadCommand(
                userId,
                roomId,
                roomType,
                lastReadMessageId),
            cancellationToken);

        return NoContent();
    }

    /// <summary>
    /// Deletes a message if owned by the requesting user.
    /// </summary>
    [HttpDelete("{messageId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(
        Guid messageId,
        CancellationToken cancellationToken)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);
        if (userIdClaim == null || !Guid.TryParse(userIdClaim.Value, out var userId))
        {
            return Unauthorized();
        }

        await _mediator.Send(
            new DeleteChatMessageCommand
            {
                MessageId = messageId,
                UserId = userId,
            },
            cancellationToken);

        return NoContent();
    }

    private bool IsCurrentOrganizationRoom(string roomId, string roomType)
    {
        return string.Equals(roomType, "organization", StringComparison.OrdinalIgnoreCase) &&
            Guid.TryParse(User.FindFirst("organizationId")?.Value, out var currentOrganizationId) &&
            Guid.TryParse(roomId, out var roomOrganizationId) &&
            roomOrganizationId == currentOrganizationId;
    }
}
