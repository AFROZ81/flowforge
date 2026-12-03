import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import {
    MessageCircle,
    X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
    useAuthStore,
} from "@/stores/auth.store";

import {
    useChatStore,
} from "../store/chat.store";

import {
    getChatMessages,
    getChatUnreadState,
} from "../api/chat.service";

import {
    useChatSignalR,
} from "../hooks/useChatSignalR";

import MessageList from "./MessageList";
import MessageInput from "./MessageInput";
import { toast } from "@/lib/toast";

import type {
    ChatRoom,
    GetChatMessagesResponse,
} from "../types/chat";

type ChatPanelProps = {
    isOpen: boolean;
    onClose?: () => void;
};

export default function ChatPanel({ isOpen, onClose }: ChatPanelProps) {
    const disconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [typingUsers, setTypingUsers] = useState<
        Array<{ userId: string; userName: string }>
    >([]);
    const [loadedRoomId, setLoadedRoomId] = useState<string | null>(null);

    const organizationId = useAuthStore(
        (state) => state.user?.organizationId ?? null
    );
    const isConnected = useChatStore((state) => state.isConnected);
    const setMessages = useChatStore((state) => state.setMessages);
    const setUnreadState = useChatStore((state) => state.setUnreadState);

    const organizationRoom = useMemo<ChatRoom | null>(
        () => organizationId
            ? {
                id: organizationId,
                type: "organization",
                name: "General",
                participantIds: [],
            }
            : null,
        [organizationId]
    );
    const currentRoom = organizationRoom;

    const {
        connect,
        disconnect,
        joinRoom,
        leaveRoom,
        sendTyping,
    } = useChatSignalR(
        () => {
            // New message received via SignalR — store already updated.
        },
        (user) => {
            setTypingUsers((users) =>
                users.some((typingUser) => typingUser.userId === user.userId)
                    ? users
                    : [...users, user]
            );
        },
        (user) => {
            setTypingUsers((users) =>
                users.filter((typingUser) => typingUser.userId !== user.userId)
            );
        }
    );

    useEffect(() => {
        if (disconnectTimer.current) {
            clearTimeout(disconnectTimer.current);
            disconnectTimer.current = null;
        }

        let cancelled = false;

        const initializeChat = async () => {
            if (currentRoom) {
                let unreadState: Awaited<ReturnType<typeof getChatUnreadState>> | null =
                    null;

                try {
                    unreadState = await getChatUnreadState(
                        currentRoom.id,
                        currentRoom.type
                    );

                    if (!cancelled) {
                        setUnreadState(currentRoom.id, unreadState);
                    }
                } catch (error) {
                    if (!cancelled) {
                        console.error("Chat: failed to load unread state.", error);
                        toast.error("Couldn't load chat unread status.");
                    }
                }

                if (cancelled) {
                    return;
                }

                void connect();

                try {
                    const messagePages: GetChatMessagesResponse[][] = [];
                    let page = 1;
                    let unreadBoundaryLoaded = !unreadState?.firstUnreadMessageId;

                    while (true) {
                        const messagePage = await getChatMessages(
                            currentRoom.id,
                            currentRoom.type,
                            page,
                            100
                        );

                        if (cancelled) {
                            return;
                        }

                        messagePages.push(messagePage);
                        unreadBoundaryLoaded ||= messagePage.some(
                            (message) =>
                                message.id === unreadState?.firstUnreadMessageId
                        );

                        if (
                            unreadBoundaryLoaded ||
                            messagePage.length < 100
                        ) {
                            break;
                        }

                        page += 1;
                    }

                    if (!cancelled) {
                        setMessages(currentRoom.id, messagePages.reverse().flat());
                    }
                } catch (error) {
                    if (!cancelled) {
                        console.error("Chat: failed to load room messages.", error);
                        toast.error("Couldn't load chat messages.");
                    }
                }

                if (!cancelled) {
                    setLoadedRoomId(currentRoom.id);
                }
            }

            if (!currentRoom && !cancelled) {
                void connect();
            }
        };

        void initializeChat();

        return () => {
            cancelled = true;
            disconnectTimer.current = setTimeout(() => {
                disconnectTimer.current = null;
                void disconnect();
            }, 0);
        };
    }, [connect, currentRoom, disconnect, setMessages, setUnreadState]);

    useEffect(() => {
        if (!isConnected || !currentRoom) {
            return;
        }

        joinRoom(currentRoom.id, currentRoom.type);

        return () => {
            leaveRoom(currentRoom.id, currentRoom.type);
        };
    }, [currentRoom, isConnected, joinRoom, leaveRoom]);

    const handleTypingChange = useCallback((isTyping: boolean) => {
        if (currentRoom) {
            sendTyping(currentRoom.id, currentRoom.type, isTyping);
        }
    }, [currentRoom, sendTyping]);

    return (
        <div
            id="organization-chat-panel"
            className={cn(
                "flex flex-col overflow-hidden border border-border/70 bg-card/95 shadow-2xl shadow-black/15 backdrop-blur-xl",
                "h-[min(760px,calc(100vh-2rem))] max-h-[calc(100vh-2rem)] w-[min(440px,calc(100vw-1.5rem))] max-w-[calc(100vw-1.5rem)] rounded-3xl"
            )}
        >
            <div className="relative flex items-center justify-between gap-3 overflow-hidden border-b border-border/80 bg-gradient-to-r from-primary/10 via-card to-primary/5 px-4 py-3.5">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-8 -top-12 size-28 rounded-full bg-primary/10 blur-2xl"
                />

                <div className="relative flex min-w-0 items-center gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/20">
                        <MessageCircle className="size-5" />
                    </div>

                    <div className="min-w-0">
                        <div className="flex min-w-0 items-center gap-2">
                            <h3 className="truncate text-sm font-semibold tracking-tight text-foreground">
                                Organization chat
                            </h3>
                            <span
                                className={cn(
                                    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium",
                                    isConnected
                                        ? "bg-success/10 text-success"
                                        : "bg-warning/10 text-warning"
                                )}
                            >
                                <span
                                    className={cn(
                                        "size-1.5 rounded-full",
                                        isConnected
                                            ? "bg-success"
                                            : "animate-pulse bg-warning"
                                    )}
                                />
                                {isConnected ? "Live" : "Connecting"}
                            </span>
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                            Shared space for your team
                        </p>
                    </div>
                </div>

                {onClose && (
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Close chat"
                        onClick={onClose}
                        className="relative shrink-0 rounded-full text-muted-foreground transition-colors hover:bg-background/80 hover:text-foreground"
                    >
                        <X className="size-4" />
                    </Button>
                )}
            </div>

            {/* Body */}
            <div
                className="flex-1 flex flex-col min-h-0"
            >
                <div
                    className={cn(
                        "flex-1 min-h-0 flex flex-col",
                        !currentRoom ? "flex items-center justify-center p-8 text-center" : ""
                    )}
                >
                    {!currentRoom && (
                        <div className="flex flex-col items-center gap-3">
                            <span className="text-muted-foreground/50">
                                Join an organization to start chatting
                            </span>

                            <p className="text-xs text-muted-foreground/60">
                                Your organization&apos;s chat will appear here.
                            </p>
                        </div>
                    )}

                    {currentRoom && (
                        <div className="flex-1 min-h-0 flex flex-col">
                            <MessageList
                                key={currentRoom.id}
                                roomId={currentRoom.id}
                                roomType={currentRoom.type}
                                isOpen={
                                    isOpen &&
                                    loadedRoomId === currentRoom.id
                                }
                            />

                            {typingUsers.length > 0 && (
                                <div
                                    className="shrink-0 px-4 py-1 text-xs text-muted-foreground"
                                    aria-live="polite"
                                >
                                    {typingUsers.map((user) => user.userName).join(", ")}{" "}
                                    {typingUsers.length === 1 ? "is" : "are"} typing…
                                </div>
                            )}

                            <MessageInput
                                key={currentRoom.id}
                                roomId={currentRoom.id}
                                roomType={currentRoom.type}
                                onTypingChange={handleTypingChange}
                            />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
