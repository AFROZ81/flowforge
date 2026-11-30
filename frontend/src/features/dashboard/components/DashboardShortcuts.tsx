import { Link } from "react-router";
import {
    ArrowUpRight,
    ChartNoAxesCombined,
    FolderKanban,
    Settings,
    ShieldCheck,
} from "lucide-react";

import DataSection from "@/components/ui/data-section";

import type { DashboardRole } from "../types/dashboard.types";

const LINKS = {
    viewer: [
        { to: "/projects", label: "Browse projects", icon: FolderKanban },
        { to: "/reports", label: "View reports", icon: ChartNoAxesCombined },
    ],
    member: [
        { to: "/projects", label: "Browse projects", icon: FolderKanban },
        { to: "/reports", label: "View reports", icon: ChartNoAxesCombined },
    ],
    admin: [
        { to: "/settings?section=organization", label: "Members and invitations", icon: Settings },
        { to: "/audit-logs", label: "Audit logs", icon: ShieldCheck },
    ],
    owner: [
        { to: "/settings?section=organization", label: "Organization settings", icon: Settings },
        { to: "/audit-logs", label: "Audit logs", icon: ShieldCheck },
    ],
} satisfies Record<DashboardRole, Array<{ to: string; label: string; icon: typeof FolderKanban }>>;

export default function DashboardShortcuts({ role }: { role: DashboardRole }) {
    return (
        <DataSection
            title="Quick links"
            icon={ArrowUpRight}
        >
            <ul className="divide-y divide-border">
                {LINKS[role].map((item) => {
                    const Icon = item.icon;

                    return (
                        <li key={item.to}>
                            <Link
                                to={item.to}
                                className="group flex items-center gap-3 px-4 py-3 outline-none transition-colors hover:bg-surface-muted focus-visible:ring-[3px] focus-visible:ring-ring/40"
                            >
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-muted-foreground">
                                    <Icon className="size-4" strokeWidth={1.8} />
                                </span>
                                <span className="min-w-0 flex-1 text-sm font-medium text-foreground group-hover:underline">
                                    {item.label}
                                </span>
                                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </DataSection>
    );
}
