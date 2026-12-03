import api from "@/lib/api";

import type {
    ChatUnreadState,
    GetChatMessagesResponse,
    SendChatMessageRequest,
} from "../types/chat";

export const sendChatMessage = async (
    data: SendChatMessageRequest
): Promise<GetChatMessagesResponse> => {
    const response = await api.post("/Chat", data);

    return response.data;
};

export const getChatMessages = async (
    roomId: string,
    roomType: string,
    page?: number,
    pageSize?: number
): Promise<GetChatMessagesResponse[]> => {
    const response = await api.get(
        `/Chat/${roomId}/messages`,
        {
            params: {
                roomType,
                page,
                pageSize,
            },
        }
    );

    return response.data;
};

export const getChatUnreadState = async (
    roomId: string,
    roomType: string
): Promise<ChatUnreadState> => {
    const response = await api.get(
        `/Chat/${roomId}/unread`,
        { params: { roomType } }
    );

    return response.data;
};

export const markChatRoomRead = async (
    roomId: string,
    roomType: string,
    lastReadMessageId: string
): Promise<void> => {
    await api.put(
        `/Chat/${roomId}/read`,
        null,
        { params: { roomType, lastReadMessageId } }
    );
};

export const deleteChatMessage = async (
    messageId: string
): Promise<void> => {
    await api.delete(`/Chat/${messageId}`);
};
