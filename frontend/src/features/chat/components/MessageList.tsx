import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";
import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth.store";
import { parseApiDate } from "@/lib/datetime";
import { toast } from "@/lib/toast";

import {
    useChatStore,
} from "../store/chat.store";
import {
    getChatUnreadState,
    markChatRoomRead,
} from "../api/chat.service";

import MessageItem from "./MessageItem";
import type {
    ChatRoomType,
} from "../types/chat";

type MessageListProps = {
    roomId: string;
    roomType: ChatRoomType;
    isOpen: boolean;
};

function dateLabel(value: string) {
    const date = parseApiDate(value);

    if (!date) {
        return "";
    }

    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    const isSameDay = (left: Date, right: Date) =>
        left.getFullYear() === right.getFullYear() &&
        left.getMonth() === right.getMonth() &&
        left.getDate() === right.getDate();

    if (isSameDay(date, today)) {
        return "Today";
    }

    if (isSameDay(date, yesterday)) {
        return "Yesterday";
    }

    return date.toLocaleDateString([], {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: date.getFullYear() === today.getFullYear() ? undefined : "numeric",
    });
}

export default function MessageList({
    roomId,
    roomType,
    isOpen,
}: MessageListProps) {

    const scrollRef = useRef<HTMLDivElement>(null);
    const isAtBottom = useRef(true);
    const isInitialScroll = useRef(true);
    const lastRequestedReadId = useRef<string | null>(null);
    const readQueue = useRef(Promise.resolve());
    const [showJumpToLatest, setShowJumpToLatest] = useState(false);

    const messages = useChatStore(
        (state) => state.getMessagesForRoom(roomId)

    );
    const unreadState = useChatStore(
        (state) => state.unreadByRoom.get(roomId) ?? null
    );
    const markRoomRead = useChatStore((state) => state.markRoomRead);
    const setUnreadState = useChatStore((state) => state.setUnreadState);
    const setActiveRoom = useChatStore((state) => state.setActiveRoom);

    const ownId = useAuthStore(
        (state) => state.user?.id ?? ""

    );

    const acknowledgeRead = useCallback(() => {
        if (!isOpen) {
            return;
        }

        const latestMessage = messages[messages.length - 1];
        setActiveRoom(roomId);

        if (
            !latestMessage ||
            lastRequestedReadId.current === latestMessage.id
        ) {
            return;
        }

        lastRequestedReadId.current = latestMessage.id;

        readQueue.current = readQueue.current.then(async () => {
            try {
                await markChatRoomRead(
                    roomId,
                    roomType,
                    latestMessage.id
                );
                markRoomRead(roomId);
            } catch (error) {
                if (lastRequestedReadId.current === latestMessage.id) {
                    lastRequestedReadId.current = null;
                }

                console.error("Chat: failed to persist read position.", error);

                try {
                    const serverUnreadState = await getChatUnreadState(
                        roomId,
                        roomType
                    );
                    setUnreadState(roomId, serverUnreadState);
                } catch (refreshError) {
                    console.error(
                        "Chat: failed to refresh unread state after read error.",
                        refreshError
                    );
                }

                toast.error("Couldn't save your chat read position.");
            }
        });
    }, [
        isOpen,
        markRoomRead,
        messages,
        roomId,
        roomType,
        setActiveRoom,
        setUnreadState,
    ]);

    useEffect(() => {
        const container = scrollRef.current;

        if (!container) {
            return;
        }

        if (!isOpen) {
            isInitialScroll.current = true;
            setActiveRoom(null);
            return;
        }

        if (isInitialScroll.current) {
            const firstUnreadId = unreadState?.firstUnreadMessageId;
            const unreadElement = firstUnreadId
                ? Array.from(
                    container.querySelectorAll<HTMLElement>("[data-message-id]")
                ).find((element) => element.dataset.messageId === firstUnreadId)
                : undefined;

            if (unreadElement) {
                container.scrollTop = Math.max(
                    0,
                    unreadElement.getBoundingClientRect().top -
                        container.getBoundingClientRect().top +
                        container.scrollTop -
                        16
                );
                isAtBottom.current =
                    container.scrollHeight -
                        container.scrollTop -
                        container.clientHeight <
                    80;
            } else {
                container.scrollTop = container.scrollHeight;
                isAtBottom.current = true;
            }

            isInitialScroll.current = false;

            if (isAtBottom.current) {
                acknowledgeRead();
            } else {
                setActiveRoom(null);
            }

            return;
        }

        if (!isAtBottom.current) {
            return;
        }

        container.scrollTo({
            top: container.scrollHeight,
            behavior: "smooth",
        });
        acknowledgeRead();
    }, [
        acknowledgeRead,
        isOpen,
        messages,
        roomId,
        setActiveRoom,
        unreadState,
    ]);

    const handleScroll = () => {
        const container = scrollRef.current;

        if (!container) {
            return;
        }

        const atBottom =
            container.scrollHeight - container.scrollTop - container.clientHeight < 80;
        isAtBottom.current = atBottom;
        setShowJumpToLatest(!atBottom);

        if (isOpen && atBottom) {
            acknowledgeRead();
        } else if (isOpen) {
            setActiveRoom(null);
        }
    };

    const jumpToLatest = () => {
        const container = scrollRef.current;

        if (!container) {
            return;
        }

        isAtBottom.current = true;
        setShowJumpToLatest(false);
        acknowledgeRead();
        container.scrollTo({
            top: container.scrollHeight,
            behavior: "smooth",
        });
    };

    return (
        <div className="relative flex min-h-0 flex-1 flex-col"
        >
            <div
                ref={scrollRef}
                onScroll={handleScroll}
                className="min-h-0 flex-1 overflow-y-auto px-3 py-4"
                aria-live="polite"
                aria-relevant="additions text"
            >
                {messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
                        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <span className="text-xl font-semibold">#</span>
                        </div>
                        <p className="font-medium text-foreground">Start the conversation</p>
                        <p className="max-w-xs text-sm text-muted-foreground">
                            Send the first message to your organization&apos;s General chat.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {messages.map((message, index) => {
                            const previous = messages[index - 1];
                            const isNewSenderGroup =
                                !previous ||
                                previous.senderId !== message.senderId ||
                                Date.parse(message.createdAt) -
                                    Date.parse(previous.createdAt) > 5 * 60 * 1000;
                            const day = dateLabel(message.createdAt);
                            const showDayDivider =
                                !previous || dateLabel(previous.createdAt) !== day;

                            return (
                                <div
                                    key={message.id}
                                    data-message-id={message.id}
                                    className="space-y-3"
                                >
                                    {showDayDivider && day && (
                                        <div className="flex items-center gap-3 py-2">
                                            <span aria-hidden="true" className="h-px flex-1 bg-border/70" />
                                            <span className="rounded-full bg-surface-muted px-3 py-1 text-[11px] font-medium text-muted-foreground">
                                                {day}
                                            </span>
                                            <span aria-hidden="true" className="h-px flex-1 bg-border/70" />
                                        </div>
                                    )}

                                    {unreadState?.firstUnreadMessageId === message.id && (
                                        <div
                                            role="separator"
                                            aria-label={`${unreadState.unreadCount} unread messages`}
                                            className="flex items-center gap-3 py-2"
                                        >
                                            <span aria-hidden="true" className="h-px flex-1 bg-primary/40" />
                                            <span className="shrink-0 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-semibold text-primary">
                                                Unread messages · {unreadState.unreadCount}
                                            </span>
                                            <span aria-hidden="true" className="h-px flex-1 bg-primary/40" />
                                        </div>
                                    )}

                                    <MessageItem
                                        message={message}
                                        isOwn={message.senderId === ownId}
                                        showSender={isNewSenderGroup}
                                    />
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
            <div className="text-center" >
                {showJumpToLatest && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-card shadow-md"
                        onClick={jumpToLatest}
                    >
                        <ArrowDown className="size-3.5" />
                    </Button>
                )}
            </div>
        </div>
    );
}
