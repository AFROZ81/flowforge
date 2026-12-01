import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
    default: { get: vi.fn() },
}));
vi.mock("@/features/dashboard/api/dashboard.service", () => ({
    getDashboardSnapshot: vi.fn(),
}));
vi.mock("@/features/work-items/api/workItem.service", () => ({
    getWorkItems: vi.fn(),
}));

import { getWorkItems } from "@/features/work-items/api/workItem.service";
import { getAssistantContext } from "./assistantContext";

describe("getAssistantContext", () => {
    beforeEach(() => {
        vi.mocked(getWorkItems).mockReset();
    });

    it("uses only the current board and excludes archived work from model context", async () => {
        vi.mocked(getWorkItems).mockResolvedValue([
            {
                id: "open-1",
                title: "Finish dashboard",
                status: "In progress",
                priority: "High",
                dueDate: "2026-12-01",
                archived: false,
            },
            {
                id: "archived-1",
                title: "Old dashboard",
                status: "Done",
                priority: "Low",
                archived: true,
            },
        ]);

        const result = await getAssistantContext("Summarize this board", {
            projectId: "project-1",
            boardId: "board-1",
        });
        const context = JSON.parse(result.context) as {
            scope: string;
            totalOpenWorkItems: number;
            statusCounts: Record<string, number>;
            workItems: { id: string }[];
        };

        expect(getWorkItems).toHaveBeenCalledWith("board-1");
        expect(context.scope).toBe("Current board");
        expect(context.totalOpenWorkItems).toBe(1);
        expect(context.statusCounts).toEqual({ "In progress": 1 });
        expect(context.workItems.map((item) => item.id)).toEqual(["open-1"]);
        expect(result.sources.map((item) => item.id)).toEqual(["open-1"]);
    });
});
