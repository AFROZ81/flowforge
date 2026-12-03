import { describe, expect, it } from "vitest";

import { useChatStore } from "./chat.store";
import type { ChatMessage } from "../types/chat";

describe("chat store", () => {
    it("returns a stable empty snapshot for a room with no messages", () => {
        const getMessagesForRoom =
            useChatStore.getState().getMessagesForRoom;

        expect(getMessagesForRoom("empty-room")).toBe(
            getMessagesForRoom("empty-room")
        );
    });

    it("does not add the same message more than once", () => {
        const message: ChatMessage = {
            id: "message-1",
            roomId: "room-1",
            roomType: "organization",
            senderId: "user-1",
            senderName: "User",
            content: "Hello",
            createdAt: "2026-12-03T00:00:00Z",
            isDeleted: false,
        };
        const addMessage = useChatStore.getState().addMessage;

        addMessage(message);
        addMessage({ ...message });

        expect(
            useChatStore.getState().getMessagesForRoom(message.roomId)
        ).toEqual([message]);
    });

    it("tracks incoming messages until the room is marked read", () => {
        const roomId = "unread-room";
        const message: ChatMessage = {
            id: "unread-message",
            roomId,
            roomType: "organization",
            senderId: "another-user",
            senderName: "Another user",
            content: "Unread",
            createdAt: "2026-12-03T00:00:00Z",
            isDeleted: false,
        };
        const store = useChatStore.getState();

        store.setActiveRoom(null);
        store.addMessage(message, true);

        expect(
            useChatStore.getState().unreadByRoom.get(roomId)
        ).toEqual({
            firstUnreadMessageId: message.id,
            unreadCount: 1,
        });

        useChatStore.getState().markRoomRead(roomId);

        expect(
            useChatStore.getState().unreadByRoom.has(roomId)
        ).toBe(false);
    });

    it("does not count incoming messages while the room is active", () => {
        const roomId = "active-room";
        const message: ChatMessage = {
            id: "active-message",
            roomId,
            roomType: "organization",
            senderId: "another-user",
            senderName: "Another user",
            content: "Visible now",
            createdAt: "2026-12-03T00:00:00Z",
            isDeleted: false,
        };

        useChatStore.getState().setActiveRoom(roomId);
        useChatStore.getState().addMessage(message, true);

        expect(
            useChatStore.getState().unreadByRoom.has(roomId)
        ).toBe(false);

        useChatStore.getState().setActiveRoom(null);
    });

    it("preserves the server unread boundary when new messages arrive", () => {
        const roomId = "hydrated-unread-room";
        const message: ChatMessage = {
            id: "after-server-unread",
            roomId,
            roomType: "organization",
            senderId: "another-user",
            senderName: "Another user",
            content: "Later message",
            createdAt: "2026-12-03T00:00:00Z",
            isDeleted: false,
        };

        useChatStore.getState().setUnreadState(roomId, {
            firstUnreadMessageId: "server-first-unread",
            unreadCount: 3,
        });
        useChatStore.getState().addMessage(message, true);

        expect(useChatStore.getState().unreadByRoom.get(roomId)).toEqual({
            firstUnreadMessageId: "server-first-unread",
            unreadCount: 4,
        });
    });
});
