import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const queryMock = vi.hoisted(() => vi.fn(() => ({ data: null })));

vi.mock("@tanstack/react-query", () => ({
    useQuery: queryMock,
}));

vi.mock("@/features/dashboard/components/NeedsAttention", () => ({
    default: () => <div>Needs attention</div>,
}));
vi.mock("@/features/dashboard/components/MyOpenWork", () => ({
    default: () => <div>My open work</div>,
}));
vi.mock("@/features/dashboard/components/ProjectHealthPanel", () => ({
    default: () => <div>Project health</div>,
}));
vi.mock("@/features/dashboard/components/TeamWorkload", () => ({
    default: () => <div>Team workload</div>,
}));
vi.mock("@/features/dashboard/components/ThroughputChart", () => ({
    default: () => <div>Throughput</div>,
}));
vi.mock("@/features/dashboard/components/StatusMixPanel", () => ({
    default: () => <div>Status mix</div>,
}));
vi.mock("@/features/dashboard/components/PriorityMixChart", () => ({
    default: () => <div>Priority mix</div>,
}));
vi.mock("@/features/dashboard/components/RecentlyUpdated", () => ({
    default: () => <div>Recently updated</div>,
}));
vi.mock("@/features/dashboard/components/DashboardShortcuts", () => ({
    default: () => <div>Quick links</div>,
}));
vi.mock("@/features/dashboard/components/WorkspaceHealthPanel", () => ({
    default: ({ showPeopleMetrics = true }: { showPeopleMetrics?: boolean }) => (
        <div>
            Workspace health
            {showPeopleMetrics ? "People metrics" : ""}
        </div>
    ),
}));
vi.mock("@/features/dashboard/components/GovernancePanel", () => ({
    default: () => <div>Organization governance</div>,
}));

import ViewerDashboard from "@/features/dashboard/variants/ViewerDashboard";
import MemberDashboard from "@/features/dashboard/variants/MemberDashboard";
import AdminDashboard from "@/features/dashboard/variants/AdminDashboard";
import OwnerDashboard from "@/features/dashboard/variants/OwnerDashboard";
import { useDashboardSnapshot } from "@/features/dashboard/hooks/useDashboardSnapshot";
import type { DashboardSnapshot } from "@/features/dashboard/types/dashboard.types";

const snapshot: DashboardSnapshot = {
    role: "viewer",
    isOwner: false,
    generatedAtUtc: "2026-11-30T10:00:00Z",
    myWork: { open: 1, overdue: 0, dueSoon: 0, blocked: 0 },
    myOpenItems: [],
    projectHealth: [],
    projectCount: 0,
    teamWorkload: [],
    statusMix: { total: 0, active: 0, completed: 0, blocked: 0, overdue: 0 },
    priorityMix: { total: 0, low: 0, medium: 0, high: 0, critical: 0 },
    throughput: [],
    recentlyUpdated: [],
    workspaceHealth: {
        totalProjects: 0,
        activeProjects: 0,
        totalMembers: 1,
        overdueWorkItems: 0,
        blockedWorkItems: 0,
        unassignedOpenWorkItems: 0,
        completedWorkItems: 0,
        pendingInvitations: 0,
    },
    governance: {
        totalMembers: 1,
        adminCount: 1,
        ownerName: "Owner",
        singleAdminRisk: true,
        pendingInvitations: 0,
        sensitiveEventsLast30Days: 0,
        archivedProjects: 0,
        archivedBoards: 0,
    },
};

function render(node: ReactNode): string {
    return renderToStaticMarkup(node);
}

describe("role-specific dashboard layouts", () => {
    it("renders a read-only overview for Viewer", () => {
        const markup = render(<ViewerDashboard snapshot={snapshot} />);

        expect(markup).toContain("Project health");
        expect(markup).toContain("Status mix");
        expect(markup).toContain("Priority mix");
        expect(markup).toContain("Recently updated");
        expect(markup).not.toContain("Needs attention");
        expect(markup).not.toContain("My open work");
        expect(markup).not.toContain("Team workload");
        expect(markup).not.toContain("Throughput");
        expect(markup).not.toContain("Workspace health");
        expect(markup).not.toContain("Organization governance");
    });

    it("renders personal execution data for Member", () => {
        const markup = render(<MemberDashboard snapshot={snapshot} />);

        expect(markup).toContain("Needs attention");
        expect(markup).toContain("My open work");
        expect(markup).toContain("Throughput");
        expect(markup).toContain("Project health");
        expect(markup).not.toContain("Team workload");
        expect(markup).not.toContain("Workspace health");
        expect(markup).not.toContain("Organization governance");
    });

    it("renders operational data for Admin", () => {
        const markup = render(<AdminDashboard snapshot={snapshot} />);

        expect(markup).toContain("Workspace health");
        expect(markup).toContain("People metrics");
        expect(markup).toContain("Project health");
        expect(markup).toContain("Team workload");
        expect(markup).toContain("Throughput");
        expect(markup).not.toContain("Needs attention");
        expect(markup).not.toContain("My open work");
        expect(markup).not.toContain("Organization governance");
    });

    it("adds governance to the Admin layout for Owner", () => {
        const markup = render(
            <OwnerDashboard snapshot={{ ...snapshot, role: "owner", isOwner: true }} />
        );

        expect(markup).toContain("Organization governance");
        expect(markup).toContain("Workspace health");
        expect(markup).not.toContain("People metrics");
        expect(markup).toContain("Team workload");
        expect(markup).toContain("Throughput");
    });

    it("keys the snapshot by organization, role and lookback window", () => {
        function Probe() {
            useDashboardSnapshot("organization-1", "admin", 7);
            return null;
        }

        render(<Probe />);

        expect(queryMock).toHaveBeenCalledWith(expect.objectContaining({
            queryKey: ["dashboard", "organization-1", "admin", 7],
            enabled: true,
        }));
    });
});
