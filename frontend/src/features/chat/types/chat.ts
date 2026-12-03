export type ChatRoomType = "organization";

export interface ChatMessage {
    id: string;
    roomId: string;
    roomType: ChatRoomType;
    senderId: string;
    senderName: string;
    content: string;
    createdAt: string;
    isDeleted: boolean;
}

export interface ChatRoom {
    id: string;
    type: ChatRoomType;
    name: string;
    participantIds: string[];
    lastMessage?: ChatMessage;
}

export interface SendChatMessageRequest {
    roomId: string;
    roomType: ChatRoomType;
    content: string;
    senderName: string;
}

export interface GetChatMessagesResponse {
    id: string;
    roomId: string;
    roomType: ChatRoomType;
    senderId: string;
    senderName: string;
    content: string;
    createdAt: string;
    isDeleted: boolean;
}

export interface ChatUnreadState {
    firstUnreadMessageId: string | null;
    unreadCount: number;
}
