import { Ban, CheckCircle2, Clock3, Inbox } from "lucide-react";

import FigureStrip from "@/components/ui/figure-strip";
import { formatNumber } from "@/lib/format";

import PriorityMixChart from "../components/PriorityMixChart";
import ProjectHealthPanel from "../components/ProjectHealthPanel";
import RecentlyUpdated from "../components/RecentlyUpdated";
import StatusMixPanel from "../components/StatusMixPanel";
import type { DashboardSnapshot } from "../types/dashboard.types";

export default function ViewerDashboard({
    snapshot,
    days: _days,
    setDays: _setDays,
}: {
    snapshot: DashboardSnapshot;
    days?: number;
    setDays?: (days: number) => void;
}) {
    const { statusMix, priorityMix, projectHealth, projectCount, recentlyUpdated } = snapshot;

    if (
        !statusMix ||
        !priorityMix ||
        !projectHealth ||
        projectCount === undefined ||
        !recentlyUpdated
    ) {
        return null;
    }

    const share = (value: number) => statusMix.total > 0 ? value / statusMix.total : 0;

    return (
        <div className="grid gap-(--dashboard-gap)">
            <section aria-label="Workspace overview" className="space-y-2.5">
                <FigureStrip
                    figures={[
                        {
                            label: "Active work",
                            value: formatNumber(statusMix.active),
                            share: share(statusMix.active),
                            caption: "items currently in progress",
                            icon: Inbox,
                        },
                        {
                            label: "Completed",
                            value: formatNumber(statusMix.completed),
                            tone: "success",
                            share: share(statusMix.completed),
                            caption: "items finished",
                            icon: CheckCircle2,
                        },
                        {
                            label: "Blocked",
                            value: formatNumber(statusMix.blocked),
                            tone: statusMix.blocked > 0 ? "danger" : "default",
                            share: share(statusMix.blocked),
                            caption: "items waiting on a dependency",
                            icon: Ban,
                        },
                        {
                            label: "Past due",
                            value: formatNumber(statusMix.overdue),
                            tone: statusMix.overdue > 0 ? "warning" : "default",
                            share: share(statusMix.overdue),
                            caption: "open items past their due date",
                            icon: Clock3,
                        },
                    ]}
                />
            </section>

            <div className="grid gap-(--dashboard-gap) xl:h-(--dashboard-row-work) xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <ProjectHealthPanel projects={projectHealth} projectCount={projectCount} />

                <div className="flex min-h-0 min-w-0 flex-col gap-(--dashboard-gap)">
                    <StatusMixPanel mix={statusMix} />
                    <PriorityMixChart mix={priorityMix} />
                </div>
            </div>

            <div className="grid gap-(--dashboard-gap) xl:h-(--dashboard-row-activity)">
                <RecentlyUpdated items={recentlyUpdated} />
            </div>
        </div>
    );
}
