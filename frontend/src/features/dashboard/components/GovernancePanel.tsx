import {
    FolderKanban,
    LayoutDashboard,
    Mail,
    ShieldAlert,
    ShieldCheck,
    UsersRound,
} from "lucide-react";

import { formatNumber } from "@/lib/format";

import type { GovernanceSummary } from "../types/dashboard.types";

export default function GovernancePanel({
    summary,
}: {
    summary: GovernanceSummary;
}) {
    const stats = [
        {
            label: "Members",
            value: formatNumber(summary.totalMembers),
            icon: UsersRound,
        },
        {
            label: "Admins",
            value: formatNumber(summary.adminCount),
            icon: ShieldCheck,
        },
        {
            label: "Pending invitations",
            value: formatNumber(summary.pendingInvitations),
            icon: Mail,
        },
        {
            label: "Sensitive events · 30d",
            value: formatNumber(summary.sensitiveEventsLast30Days),
            icon: ShieldAlert,
        },
        {
            label: "Archived projects",
            value: formatNumber(summary.archivedProjects),
            icon: FolderKanban,
        },
        {
            label: "Archived boards",
            value: formatNumber(summary.archivedBoards),
            icon: LayoutDashboard,
        },
    ];

    return (
        <section aria-labelledby="organization-governance-heading" className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h2
                        id="organization-governance-heading"
                        className="font-heading text-lg font-semibold tracking-[-0.01em] text-foreground"
                    >
                        Organization governance
                    </h2>
                </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                <dl className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
                    {stats.map((stat) => {
                        const Icon = stat.icon;

                        return (
                            <div
                                key={stat.label}
                                className="flex items-center gap-3 rounded-xl border border-border/70 bg-surface-muted/25 px-3.5 py-3"
                            >
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-card text-primary">
                                    <Icon className="size-4" strokeWidth={1.8} />
                                </span>
                                <div className="min-w-0">
                                    <dt className="truncate text-xs text-muted-foreground">
                                        {stat.label}
                                    </dt>
                                    <dd className="mt-0.5 text-lg leading-none font-semibold tabular-nums text-foreground">
                                        {stat.value}
                                    </dd>
                                </div>
                            </div>
                        );
                    })}
                </dl>

                <div className="mx-4 mb-4 rounded-xl border border-border/70 bg-surface-muted/25 px-3.5 py-3 text-sm sm:mx-5 sm:mb-5">
                    <p className="text-xs text-muted-foreground">Workspace Owner</p>
                    <p className="mt-1 font-semibold text-foreground">{summary.ownerName}</p>
                </div>
            </div>
        </section>
    );
}
