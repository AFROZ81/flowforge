import {
    create,
} from "zustand";

import {
    devtools,
} from "zustand/middleware";

import type {
    ChatUnreadState,
    ChatMessage,
} from "../types/chat";

const EMPTY_MESSAGES: ChatMessage[] = [];

function sortMessagesChronologically(messages: ChatMessage[]) {
    return messages.slice().sort((left, right) => {
        const timeDifference =
            Date.parse(left.createdAt) - Date.parse(right.createdAt);

        return (
            (Number.isNaN(timeDifference) ? 0 : timeDifference) ||
            left.id.localeCompare(right.id)
        );
    });
}

type ChatState = {
    messages: Map<string, ChatMessage[]>;
    unreadByRoom: Map<string, ChatUnreadState>;
    activeRoomId: string | null;
    isConnected: boolean;
    typingUsers: Map<string, string[]>; // roomId -> userIds typing

    setMessages: (roomId: string, messages: ChatMessage[]) => void;
    addMessage: (message: ChatMessage, isIncoming?: boolean) => void;
    setUnreadState: (roomId: string, state: ChatUnreadState) => void;
    markRoomRead: (roomId: string) => void;
    setActiveRoom: (roomId: string | null) => void;
    updateMessage: (messageId: string, updates: Partial<ChatMessage>) => void;
    removeMessage: (messageId: string) => void;
    setConnected: (connected: boolean) => void;
    setTypingUsers: (roomId: string, userIds: string[]) => void;
    getMessagesForRoom: (roomId: string) => ChatMessage[];
};

export const useChatStore =
    create<ChatState>()(

        devtools(

            (set, get) => ({

                messages: new Map(),

                unreadByRoom: new Map(),

                activeRoomId: null,

                isConnected: false,

                typingUsers: new Map(),

                setMessages: (roomId, messages) => {

                    set((state) => {

                        const mergedMessages = new Map(
                            messages.map((message) => [message.id, message])
                        );

                        for (const message of state.messages.get(roomId) ?? EMPTY_MESSAGES) {
                            mergedMessages.set(message.id, message);
                        }

                        const next = new Map(state.messages);

                        next.set(
                            roomId,
                            sortMessagesChronologically([...mergedMessages.values()])
                        );

                        return { messages: next };

                    });

                },

                addMessage: (message, isIncoming = false) => {

                    set((state) => {

                        const existing =
                            state.messages.get(message.roomId) ?? EMPTY_MESSAGES;

                        if (
                            existing.some(
                                (existingMessage) => existingMessage.id === message.id
                            )
                        ) {
                            return state;
                        }

                        const next = new Map(state.messages);

                        next.set(
                            message.roomId,
                            sortMessagesChronologically([...existing, message])
                        );

                        let unreadByRoom = state.unreadByRoom;

                        if (
                            isIncoming &&
                            state.activeRoomId !== message.roomId
                        ) {
                            const previous = state.unreadByRoom.get(message.roomId);
                            unreadByRoom = new Map(state.unreadByRoom);
                            unreadByRoom.set(message.roomId, {
                                firstUnreadMessageId:
                                    previous?.firstUnreadMessageId ?? message.id,
                                unreadCount: (previous?.unreadCount ?? 0) + 1,
                            });
                        }

                        return { messages: next, unreadByRoom };

                    });

                },

                setUnreadState: (roomId, unreadState) => {

                    set((state) => {

                        const unreadByRoom = new Map(state.unreadByRoom);

                        if (
                            unreadState.unreadCount > 0 &&
                            unreadState.firstUnreadMessageId
                        ) {
                            unreadByRoom.set(roomId, unreadState);
                        } else {
                            unreadByRoom.delete(roomId);
                        }

                        return { unreadByRoom };

                    });

                },

                markRoomRead: (roomId) => {

                    set((state) => {

                        if (
                            state.activeRoomId === roomId &&
                            !state.unreadByRoom.has(roomId)
                        ) {
                            return state;
                        }

                        const unreadByRoom = new Map(state.unreadByRoom);
                        unreadByRoom.delete(roomId);

                        return {
                            unreadByRoom,
                            activeRoomId: roomId,
                        };

                    });

                },

                setActiveRoom: (roomId) => {

                    set((state) =>
                        state.activeRoomId === roomId
                            ? state
                            : { activeRoomId: roomId }
                    );

                },

                updateMessage: (messageId, updates) => {

                    set((state) => {

                        const next = new Map(state.messages);

                        for (const [roomId, messages] of next) {

                            const index = messages.findIndex(
                                (m) => m.id === messageId
                            );

                            if (index !== -1) {

                                next.set(

                                    roomId,

                                    messages.map((m, i) =>

                                        i === index

                                            ? { ...m, ...updates }

                                            : m

                                    )

                                );

                                break;

                            }

                        }

                        return { messages: next };

                    });

                },

                removeMessage: (messageId) => {

                    set((state) => {

                        const next = new Map(state.messages);
                        const unreadByRoom = new Map(state.unreadByRoom);

                        for (const [roomId, messages] of next) {

                            const filtered = messages.filter(
                                (m) => m.id !== messageId
                            );

                            if (filtered.length !== messages.length) {

                                next.set(roomId, filtered);

                                break;

                            }

                        }

                        return { messages: next, unreadByRoom };

                    });

                },

                setConnected: (connected) => {

                    set({ isConnected: connected });

                },

                setTypingUsers: (roomId, userIds) => {

                    set((state) => {

                        const next = new Map(state.typingUsers);

                        next.set(roomId, userIds);

                        return { typingUsers: next };

                    });

                },

                getMessagesForRoom: (roomId) => {

                    return get().messages.get(roomId) ?? EMPTY_MESSAGES;

                },

            }),

            { name: "flowforge-chat" }

        )

    );
