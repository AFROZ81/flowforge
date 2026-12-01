import { describe, expect, it } from "vitest";

import { makeAssistantMessages } from "./generationConfig";

describe("makeAssistantMessages", () => {
    it("keeps answers grounded and bounds prior conversation history", () => {
        const history = Array.from({ length: 8 }, (_, index) => ({
            role: index % 2 === 0 ? "user" as const : "assistant" as const,
            content: `message ${index}`,
        }));

        const messages = makeAssistantMessages(
            "What is blocked?",
            JSON.stringify({ workItems: [{ id: "1", status: "Blocked" }] }),
            history
        );

        expect(messages[0].role).toBe("system");
        expect(messages[0].content).toContain("Use only facts present");
        expect(messages[0].content).toContain("Lead with a direct answer");
        expect(messages[0].content).toContain("Distinguish facts from recommendations");
        expect(messages[0].content).toContain("data is insufficient");
        expect(messages).toHaveLength(8);
        expect(messages.slice(1, -1).map((message) => message.content)).toEqual([
            "message 2",
            "message 3",
            "message 4",
            "message 5",
            "message 6",
            "message 7",
        ]);
        expect(messages.at(-1)?.content).toContain('"question":"What is blocked?"');
    });

    it("truncates oversized context and user history", () => {
        const messages = makeAssistantMessages(
            "question",
            "x".repeat(8_000),
            [{ role: "user", content: "y".repeat(1_000) }]
        );
        const contextMessage = messages.at(-1)?.content ?? "";

        expect(contextMessage.length).toBeLessThan(8_100);
        expect(messages[1].content).toHaveLength(800);
    });
});
