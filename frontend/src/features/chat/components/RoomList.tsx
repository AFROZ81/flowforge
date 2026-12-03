import {
    ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

import type {
    ChatRoom,
} from "../types/chat";

type RoomListProps = {
    rooms: ChatRoom[];
};

export default function RoomList({
    rooms,
}: RoomListProps) {

    return (
        <div
            className="flex flex-col gap-1 p-3 border-r border-border bg-surface-muted/50"
        >
            <div className="px-2 pb-2">
                <p className="text-[10px] font-semibold tracking-tighter text-muted-foreground uppercase">
                    Rooms
                </p>
            </div>

            <div className="space-y-0.5">
                {rooms.map((room) => (
                    <div
                        key={room.id}
                        aria-current="true"
                        className={cn(
                            "w-full flex items-center gap-2 rounded-lg border px-3 py-2 text-sm",
                            "bg-primary text-primary-foreground border-primary"
                        )}
                    >
                        <div className="flex items-center gap-1.5 flex-1">
                            <span className="size-2 rounded-full bg-primary-subtle text-primary text-[10px] font-medium">
                                #
                            </span>

                            <span className="truncate">
                                {room.name}
                            </span>
                        </div>

                        <ChevronRight
                            className="size-3.5 shrink-0 text-muted-foreground/40"
                        />
                    </div>
                ))}
            </div>
        </div>
    );
}
