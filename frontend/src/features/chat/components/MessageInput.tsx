import {
    useEffect,
    useRef,
    useState,
} from "react";
import {
    LoaderCircle,
    Send,
} from "lucide-react";
import {
    Button,
} from "@/components/ui/button";
import {
    Textarea,
} from "@/components/ui/textarea";
import { toast } from "@/lib/toast";

import {
    useChatStore,
} from "../store/chat.store";

import {
    sendChatMessage,
} from "../api/chat.service";

import type {
    ChatRoomType,
} from "../types/chat";

type MessageInputProps = {
    roomId: string;
    roomType: ChatRoomType;
    onTypingChange?: (isTyping: boolean) => void;
};

export default function MessageInput({
    roomId,
    roomType,
    onTypingChange,
}: MessageInputProps) {
    const [content, setContent] = useState("");
    const [isSending, setIsSending] = useState(false);
    const formRef = useRef<HTMLFormElement>(null);
    const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isTyping = useRef(false);

    const addMessage = useChatStore((state) => state.addMessage);

    const stopTyping = () => {
        if (typingTimeout.current) {
            clearTimeout(typingTimeout.current);
            typingTimeout.current = null;
        }

        if (isTyping.current) {
            isTyping.current = false;
            onTypingChange?.(false);
        }
    };

    useEffect(() => () => {
        if (typingTimeout.current) {
            clearTimeout(typingTimeout.current);
            typingTimeout.current = null;
        }

        if (isTyping.current) {
            isTyping.current = false;
            onTypingChange?.(false);
        }
    }, [onTypingChange]);

    const handleChange = (value: string) => {
        setContent(value);

        if (!value.trim()) {
            stopTyping();
            return;
        }

        if (!isTyping.current) {
            isTyping.current = true;
            onTypingChange?.(true);
        }

        if (typingTimeout.current) {
            clearTimeout(typingTimeout.current);
        }

        typingTimeout.current = setTimeout(() => {
            isTyping.current = false;
            typingTimeout.current = null;
            onTypingChange?.(false);
        }, 1400);
    };

    const handleSend = async (event: React.FormEvent) => {
        event.preventDefault();

        const trimmed = content.trim();

        if (!trimmed || isSending) {
            return;
        }

        stopTyping();
        setIsSending(true);

        try {
            const response = await sendChatMessage({
                roomId,
                roomType,
                content: trimmed,
                senderName: "You",
            });

            addMessage(response);
            setContent("");
        } catch (error) {
            console.error("Chat: failed to send message.", error);
            toast.error("Couldn't send your message. Please try again.");
        } finally {
            setIsSending(false);
        }
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (
            event.key === "Enter" &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing
        ) {
            event.preventDefault();
            formRef.current?.requestSubmit();
        }
    };

    return (
        <form
            ref={formRef}
            onSubmit={handleSend}
            className="shrink-0 border-t border-border/80 bg-card/95 p-3 sm:p-4"
        >
            <div className="flex items-end gap-2 rounded-2xl border border-input bg-background px-2.5 py-2 shadow-xs transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20">
                <Textarea
                    value={content}
                    onChange={(event) => handleChange(event.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Message General"
                    aria-label="Write a message"
                    rows={1}
                    disabled={isSending}
                    className="max-h-32 min-h-10 flex-1 resize-none border-0 bg-transparent px-1.5 py-2 text-sm shadow-none focus-visible:border-0 focus-visible:ring-0"
                />

                <Button
                    type="submit"
                    size="icon-sm"
                    aria-label="Send message"
                    disabled={!content.trim() || isSending}
                    className="mb-0.5 rounded-xl"
                >
                    {isSending
                        ? <LoaderCircle className="size-4 animate-spin" />
                        : <Send className="size-4" />
                    }
                </Button>
            </div>
        </form>
    );
}
