import {
    useCallback,
    useEffect,
    useRef,
} from "react";

import {
    HubConnectionBuilder,
    HubConnection,
    HttpTransportType,
    HubConnectionState,
    LogLevel,
} from "@microsoft/signalr";

import {
    useAuthStore,
} from "@/stores/auth.store";
import { toast } from "@/lib/toast";

import {
    useChatStore,
} from "../store/chat.store";

import type {
    ChatMessage,
} from "../types/chat";

let connection: HubConnection | null = null;
let connectionOrganizationId: string | null = null;
let joinedRoom: { roomId: string; roomType: string } | null = null;

/**
 * Connects to the chat SignalR hub and wires up real-time message events.
 *
 * Call `connect()` to open the connection and `disconnect()` to close it.
 */
export function useChatSignalR(
    onMessageReceived: (message: ChatMessage) => void,
    onTypingStarted?: (data: { userId: string; userName: string }) => void,
    onTypingStopped?: (data: { userId: string; userName: string }) => void
) {

    const setConnected = useChatStore(
        (state) => state.setConnected

    );

    const isConnected = useChatStore(
        (state) => state.isConnected

    );

    const organizationId = useAuthStore(
        (state) => state.user?.organizationId ?? null
    );

    const callbacks = useRef({
        onMessageReceived,
        onTypingStarted,
        onTypingStopped,
    });

    useEffect(() => {
        callbacks.current = {
            onMessageReceived,
            onTypingStarted,
            onTypingStopped,
        };
    }, [onMessageReceived, onTypingStarted, onTypingStopped]);

    const connect = useCallback(async () => {

        if (!organizationId) {
            return;
        }

        if (
            connectionOrganizationId === organizationId &&
            (
                connection?.state === HubConnectionState.Connected ||
                connection?.state === HubConnectionState.Connecting
            )
        ) {

            return;

        }

        if (connection) {
            const previousConnection = connection;
            connection = null;
            connectionOrganizationId = null;
            joinedRoom = null;
            try {
                await previousConnection.stop();
            } catch (error) {
                console.error("Chat: failed to stop previous organization connection.", error);
            }
        }

        connection = null;

        const API_BASE_URL =
            import.meta.env.VITE_API_URL ??
            "http://localhost:5045/api";

        const SIGNALR_BASE_URL =
            API_BASE_URL.replace(/\/api\/?$/, "");

        const hubUrl =
            `${SIGNALR_BASE_URL}/hubs/chat`;

        const newConnection = new HubConnectionBuilder()

            .withUrl(hubUrl, {

                accessTokenFactory: () =>
                    useAuthStore.getState().accessToken ?? "",

                transport: HttpTransportType.WebSockets,

            })

            .withAutomaticReconnect()

            .configureLogging(LogLevel.Warning)

            .build();

        connection = newConnection;
        connectionOrganizationId = organizationId;

        newConnection.on("ReceiveMessage", (message: ChatMessage) => {

            const currentUserId = useAuthStore.getState().user?.id;
            useChatStore.getState().addMessage(
                message,
                message.senderId !== currentUserId
            );

            callbacks.current.onMessageReceived(message);

        });

        newConnection.on("UserTyping", (data: { userId: string; userName: string }) => {

            callbacks.current.onTypingStarted?.(data);

        });

        newConnection.on("UserStoppedTyping", (data: { userId: string; userName: string }) => {

            callbacks.current.onTypingStopped?.(data);

        });

        newConnection.onreconnecting(() => {
            setConnected(false);
        });

        newConnection.onreconnected(() => {
            setConnected(true);
            const room = joinedRoom;

            if (room) {
                void newConnection.invoke("JoinRoom", room.roomId, room.roomType).catch((error) => {
                    console.error("Chat: failed to rejoin room.", error);
                });
            }
        });

        newConnection.onclose(() => {
            setConnected(false);
        });

        const startPromise = newConnection.start();

        try {

            await startPromise;

            if (connection !== newConnection) {
                return;
            }

            setConnected(true);

            console.log("Chat: SignalR connected.");

        } catch (error) {

            if (connection !== newConnection) {
                return;
            }

            connection = null;
            connectionOrganizationId = null;
            setConnected(false);
            console.error("Chat: SignalR connection failed.", error);

            toast.error("Failed to connect to chat.");

        }

    }, [organizationId, setConnected]);

    const disconnect = useCallback(async () => {

        const connectionToStop = connection;
        connection = null;
        connectionOrganizationId = null;
        joinedRoom = null;
        setConnected(false);

        if (connectionToStop) {

            try {
                await connectionToStop.stop();
            } catch (error) {
                console.error("Chat: failed to stop SignalR connection.", error);
            }

        }

    }, [setConnected]);

    const joinRoom = useCallback((roomId: string, roomType: string) => {

        joinedRoom = { roomId, roomType };

        if (connection?.state !== HubConnectionState.Connected) {
            return;
        }

        connection.invoke("JoinRoom", roomId, roomType).catch((error) => {

            console.error("Chat: failed to join room.", error);

        });

    }, []);

    const leaveRoom = useCallback((roomId: string, roomType: string) => {

        if (
            joinedRoom?.roomId === roomId &&
            joinedRoom.roomType === roomType
        ) {
            joinedRoom = null;
        }

        if (connection?.state !== HubConnectionState.Connected) {

            return;

        }

        connection.invoke("LeaveRoom", roomId, roomType).catch((error) => {

            console.error("Chat: failed to leave room.", error);

        });

    }, []);

    const sendTyping = useCallback((roomId: string, roomType: string, isTyping: boolean) => {

        if (connection?.state !== HubConnectionState.Connected) {

            return;

        }

        const method = isTyping ? "StartTyping" : "StopTyping";

        connection.invoke(method, roomId, roomType).catch((error) => {

            console.error("Chat: failed to send typing status.", error);

        });

    }, []);

    return {

        connect,

        disconnect,

        joinRoom,

        leaveRoom,

        sendTyping,

        isConnected,

    };

}
