import {
    Ban,
    CheckCircle2,
    FolderKanban,
    Mail,
    TriangleAlert,
    UserRoundX,
    UsersRound,
} from "lucide-react";

import FigureStrip, { type Figure } from "@/components/ui/figure-strip";
import { formatNumber } from "@/lib/format";

import type { WorkspaceHealthSummary } from "../types/dashboard.types";

export default function WorkspaceHealthPanel({
    summary,
    showPeopleMetrics = true,
}: {
    summary: WorkspaceHealthSummary;
    showPeopleMetrics?: boolean;
}) {
    const figures: Figure[] = [
        {
            label: "Active projects",
            value: formatNumber(summary.activeProjects),
            caption: `${formatNumber(summary.totalProjects)} total projects`,
            icon: FolderKanban,
        },
        ...(showPeopleMetrics
            ? [
                  {
                      label: "Members",
                      value: formatNumber(summary.totalMembers),
                      caption: "active workspace members",
                      icon: UsersRound,
                  },
                  {
                      label: "Pending invitations",
                      value: formatNumber(summary.pendingInvitations),
                      tone: "neutral" as const,
                      caption: "awaiting acceptance",
                      icon: Mail,
                  },
              ]
            : []),
        {
            label: "Overdue work",
            value: formatNumber(summary.overdueWorkItems),
            tone: summary.overdueWorkItems > 0 ? "danger" : "default",
            caption: "past due and still open",
            icon: TriangleAlert,
        },
        {
            label: "Blocked work",
            value: formatNumber(summary.blockedWorkItems),
            tone: summary.blockedWorkItems > 0 ? "danger" : "default",
            caption: "waiting on a dependency",
            icon: Ban,
        },
        {
            label: "Unassigned",
            value: formatNumber(summary.unassignedOpenWorkItems),
            tone: summary.unassignedOpenWorkItems > 0 ? "warning" : "default",
            caption: "open items without an owner",
            icon: UserRoundX,
        },
        {
            label: "Completed",
            value: formatNumber(summary.completedWorkItems),
            tone: "success",
            caption: "work items finished",
            icon: CheckCircle2,
        },
    ];

    return (
        <section aria-labelledby="workspace-health-heading" className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h2
                        id="workspace-health-heading"
                        className="font-heading text-lg font-semibold tracking-[-0.01em] text-foreground"
                    >
                        Workspace health
                    </h2>
                </div>
            </div>

            <FigureStrip figures={figures} />
        </section>
    );
}
