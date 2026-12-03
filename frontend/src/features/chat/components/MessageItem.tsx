import { useState } from "react";
import {
    Ellipsis,
    Trash2,
} from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { parseApiDate } from "@/lib/datetime";

import type {
    ChatMessage,
} from "../types/chat";

import {
    useChatStore,
} from "../store/chat.store";

import {
    deleteChatMessage,
} from "../api/chat.service";

type MessageItemProps = {
    message: ChatMessage;
    isOwn: boolean;
    showSender: boolean;
};

export default function MessageItem({
    message,
    isOwn,
    showSender,
}: MessageItemProps) {
    const removeMessage = useChatStore((state) => state.removeMessage);
    const [menuOpen, setMenuOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const handleDelete = async () => {
        if (isDeleting) {
            return;
        }

        setIsDeleting(true);

        try {
            await deleteChatMessage(message.id);
            removeMessage(message.id);
            setMenuOpen(false);
        } catch (error) {
            console.error("Chat: failed to delete message.", error);
            toast.error("Couldn't delete the message. Please try again.");
        } finally {
            setIsDeleting(false);
        }
    };

    const time = parseApiDate(message.createdAt)?.toLocaleTimeString(
        [],
        { hour: "numeric", minute: "2-digit" }
    );

    return (
        <div
            className={`group flex w-full items-end gap-2 ${isOwn ? "justify-end" : "justify-start"}`}
        >
            {!isOwn && (
                showSender ? (
                    <Avatar
                        name={message.senderName}
                        size="sm"
                        className="mb-1 shrink-0"
                    />
                ) : (
                    <span aria-hidden="true" className="w-8 shrink-0" />
                )
            )}

            <div className={`flex min-w-0 max-w-[82%] flex-col gap-1 ${isOwn ? "items-end" : "items-start"}`}>
                {showSender && !isOwn && (
                    <span className="px-1 text-xs font-medium text-muted-foreground">
                        {message.senderName}
                    </span>
                )}

                <div className="flex items-end gap-1.5">
                    {isOwn && (
                        <DropdownMenu
                            open={menuOpen}
                            onOpenChange={setMenuOpen}
                        >
                            <DropdownMenuTrigger
                                render={
                                    <Button
                                        variant="ghost"
                                        size="icon-xs"
                                        className="shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 data-[popup-open]:opacity-100"
                                        aria-label="Message options"
                                    />
                                }
                            >
                                <Ellipsis className="size-4" />
                            </DropdownMenuTrigger>

                            <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                    disabled={isDeleting}
                                    onClick={() => void handleDelete()}
                                    className="text-danger-foreground"
                                >
                                    <Trash2 className="mr-2 size-4" />
                                    Delete
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}

                    <div
                        className={`min-w-0 rounded-2xl px-3.5 py-2.5 text-sm shadow-xs ${
                            isOwn
                                ? "rounded-br-sm bg-primary text-primary-foreground"
                                : "rounded-bl-sm border border-border/70 bg-surface-muted text-foreground"
                        }`}
                    >
                        <p className="whitespace-pre-wrap break-words leading-relaxed">
                            {message.content}
                        </p>

                        <div className={`mt-1 text-right text-[10px] ${isOwn ? "text-primary-foreground/65" : "text-muted-foreground"}`}>
                            {time ?? ""}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
