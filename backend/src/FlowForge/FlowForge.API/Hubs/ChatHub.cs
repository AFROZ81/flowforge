using FlowForge.Application.Services.Chat;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace FlowForge.API.Hubs;

/// <summary>
/// SignalR hub for real-time chat rooms.
/// </summary>
[Authorize]
public sealed class ChatHub : Hub
{
    private readonly IChatService _chatService;

    public ChatHub(IChatService chatService)
    {
        _chatService = chatService;
    }

    public override async Task OnConnectedAsync()
    {
        var userIdValue = Context.User?
            .FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)
            ?.Value;

        if (Guid.TryParse(userIdValue, out var userId))
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"user:{userId}");
        }

        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var userIdValue = Context.User?
            .FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)
            ?.Value;

        if (Guid.TryParse(userIdValue, out var userId))
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"user:{userId}");
        }

        await base.OnDisconnectedAsync(exception);
    }

    /// <summary>
    /// Joins a chat room SignalR group.
    /// </summary>
    public async Task JoinRoom(string roomId, string roomType)
    {
        await EnsureRoomAccessAsync(roomId, roomType);

        var groupName = $"room:{roomType}:{roomId}";
        await Groups.AddToGroupAsync(Context.ConnectionId, groupName);
    }

    /// <summary>
    /// Leaves a chat room SignalR group.
    /// </summary>
    public async Task LeaveRoom(string roomId, string roomType)
    {
        var groupName = $"room:{roomType}:{roomId}";
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, groupName);
    }

    public Task StartTyping(string roomId, string roomType) =>
        SendTypingStatusAsync("UserTyping", roomId, roomType);

    public Task StopTyping(string roomId, string roomType) =>
        SendTypingStatusAsync("UserStoppedTyping", roomId, roomType);

    private async Task SendTypingStatusAsync(
        string eventName,
        string roomId,
        string roomType)
    {
        await EnsureRoomAccessAsync(roomId, roomType);

        var groupName = $"room:{roomType}:{roomId}";
        var userId = Context.User?
            .FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)
            ?.Value;
        var userName = Context.User?.Identity?.Name ?? "A member";

        await Clients.OthersInGroup(groupName).SendAsync(
            eventName,
            new { userId, userName },
            Context.ConnectionAborted);
    }

    private async Task EnsureRoomAccessAsync(string roomId, string roomType)
    {
        var userIdValue = Context.User?
            .FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)
            ?.Value;
        var organizationIdValue = Context.User?
            .FindFirst("organizationId")
            ?.Value;

        if (!Guid.TryParse(userIdValue, out var userId) ||
            !Guid.TryParse(organizationIdValue, out var organizationId) ||
            !string.Equals(roomType, "organization", StringComparison.OrdinalIgnoreCase) ||
            !Guid.TryParse(roomId, out var roomOrganizationId) ||
            roomOrganizationId != organizationId ||
            !await _chatService.IsOrganizationMemberAsync(
                organizationId,
                userId,
                Context.ConnectionAborted))
        {
            throw new HubException("You do not have access to this organization's chat.");
        }
    }
}
