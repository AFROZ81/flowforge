import api from "@/lib/api";
import { getDashboardSnapshot } from "@/features/dashboard/api/dashboard.service";
import type { WorkItemBrief } from "@/features/dashboard/types/dashboard.types";
import { getWorkItems } from "@/features/work-items/api/workItem.service";
import type { WorkItem } from "@/features/work-items/types/workItem";

export type AssistantSource = {
    id: string;
    title: string;
    projectId: string;
    projectName: string;
    boardId: string;
    boardName: string;
    columnName?: string;
    status?: string;
    priority?: string;
    dueDate?: string | null;
    archived?: boolean;
};

type SearchWorkItem = {
    id: string;
    title: string;
    projectId: string;
    projectName: string;
    boardId: string;
    boardName: string;
    columnName: string;
    isArchived: boolean;
};

const STATUS_NAMES: Record<string, string> = {
    "1": "Active",
    "2": "Completed",
    "3": "Blocked",
};

const PRIORITY_NAMES: Record<string, string> = {
    "1": "Low",
    "2": "Medium",
    "3": "High",
    "4": "Critical",
};

type AssistantContextResult = {
    context: string;
    sources: AssistantSource[];
};

function enumName(value: string | number | undefined, names: Record<string, string>) {
    if (value === undefined) return undefined;
    const text = String(value);
    return names[text] ?? text;
}

const SEARCH_STOP_WORDS = new Set([
    "about", "active", "after", "all", "and", "are", "assigned", "blocked",
    "board", "can", "complete", "completed", "critical", "current", "due",
    "find", "for", "from", "give", "help", "high", "how", "items", "latest",
    "list", "low", "me", "medium", "my", "of", "open", "overdue", "please",
    "project", "show", "soon", "status", "summarize", "tasks", "tell", "the",
    "this", "today", "to", "unassigned", "what", "with", "work",
]);

function searchKeyword(question: string): string | null {
    const token = question
        .toLocaleLowerCase()
        .match(/[a-z0-9][a-z0-9-]*/g)
        ?.find((part) => part.length >= 3 && !SEARCH_STOP_WORDS.has(part));
    return token?.slice(0, 80) ?? null;
}

function dashboardItemSource(item: WorkItemBrief): AssistantSource {
    return {
        id: item.id,
        title: item.title,
        projectId: item.projectId,
        projectName: item.projectName,
        boardId: item.boardId,
        boardName: item.boardName,
        status: item.status,
        priority: item.priority,
        dueDate: item.dueDate,
    };
}

function boardItemSource(
    item: WorkItem,
    projectId: string,
    boardId: string
): AssistantSource {
    return {
        id: item.id,
        title: item.title,
        projectId,
        projectName: "Current project",
        boardId,
        boardName: "Current board",
        status: enumName(item.status, STATUS_NAMES),
        priority: enumName(item.priority, PRIORITY_NAMES),
        dueDate: item.dueDate,
        archived: item.archived ?? item.isArchived,
    };
}

async function searchWorkItems(keyword: string): Promise<AssistantSource[]> {
    const response = await api.get<{ data: SearchWorkItem[] | { items: SearchWorkItem[] } }>(
        "/Search/workitems",
        {
            params: {
                keyword,
                page: 1,
                pageSize: 8,
                isArchived: false,
            },
        }
    );
    const result = response.data?.data;
    const items = Array.isArray(result)
        ? result
        : result && Array.isArray(result.items)
            ? result.items
            : null;

    if (!items) {
        throw new Error("Workspace search returned an unexpected response.");
    }

    return items.map((item) => ({
        id: item.id,
        title: item.title,
        projectId: item.projectId,
        projectName: item.projectName,
        boardId: item.boardId,
        boardName: item.boardName,
        columnName: item.columnName,
        archived: item.isArchived,
    }));
}

function uniqueSources(items: AssistantSource[]): AssistantSource[] {
    return [...new Map(items.map((item) => [item.id, item])).values()];
}

function compactSource(item: AssistantSource) {
    return {
        id: item.id,
        title: item.title.slice(0, 180),
        project: item.projectName,
        board: item.boardName,
        ...(item.columnName ? { column: item.columnName } : {}),
        ...(item.status ? { status: item.status } : {}),
        ...(item.priority ? { priority: item.priority } : {}),
        ...(item.dueDate ? { dueDate: item.dueDate } : {}),
        ...(item.archived !== undefined ? { archived: item.archived } : {}),
    };
}

export async function getAssistantContext(
    question: string,
    currentBoard?: { projectId: string; boardId: string }
): Promise<AssistantContextResult> {
    if (currentBoard) {
        const items = await getWorkItems(currentBoard.boardId);
        const sources = items
            .filter((item) => !(item.archived ?? item.isArchived))
            .map((item) => boardItemSource(
                item,
                currentBoard.projectId,
                currentBoard.boardId
            ));
        const statusCounts = sources.reduce<Record<string, number>>((counts, item) => {
            const status = item.status ?? "Unknown";
            counts[status] = (counts[status] ?? 0) + 1;
            return counts;
        }, {});

        return {
            context: JSON.stringify({
                scope: "Current board",
                totalOpenWorkItems: sources.length,
                statusCounts,
                workItems: sources.slice(0, 16).map(compactSource),
            }),
            sources: sources.slice(0, 8),
        };
    }

    const keyword = searchKeyword(question);
    const [dashboard, searchResults] = await Promise.all([
        getDashboardSnapshot(),
        keyword ? searchWorkItems(keyword) : Promise.resolve([]),
    ]);

    const dashboardItems = [
        ...(dashboard.myOpenItems ?? []).map(dashboardItemSource),
        ...(dashboard.recentlyUpdated ?? []).map(dashboardItemSource),
    ];
    const sources = uniqueSources([...searchResults, ...dashboardItems]);
    const context = {
        scope: "Signed-in user's workspace snapshot",
        ...(dashboard.myWork
            ? { signedInUserWork: dashboard.myWork }
            : {}),
        ...(dashboard.workspaceHealth
            ? { workspaceHealth: dashboard.workspaceHealth }
            : {}),
        projects: (dashboard.projectHealth ?? []).slice(0, 8).map((project) => ({
            name: project.projectName,
            total: project.total,
            completed: project.completed,
            blocked: project.blocked,
            overdue: project.overdue,
        })),
        workItems: sources.slice(0, 16).map(compactSource),
    };

    return {
        context: JSON.stringify(context),
        sources: sources.slice(0, 8),
    };
}
