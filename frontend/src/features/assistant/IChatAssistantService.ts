import type { LocalAiProgress } from "@/features/ai/localAiProtocol";

export type AssistantHistoryMessage = {
    role: "user" | "assistant";
    content: string;
};

export type ChatAssistantOptions = {
    modelId?: string;
    timeoutMs?: number;
    signal?: AbortSignal;
    onProgress?: (progress: LocalAiProgress) => void;
};

export interface IChatAssistantService {
    chat(
        prompt: string,
        context: string,
        history?: AssistantHistoryMessage[],
        options?: ChatAssistantOptions
    ): Promise<string>;
}
