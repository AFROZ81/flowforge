import MyOpenWork from "../components/MyOpenWork";
import NeedsAttention from "../components/NeedsAttention";
import PriorityMixChart from "../components/PriorityMixChart";
import ProjectHealthPanel from "../components/ProjectHealthPanel";
import RecentlyUpdated from "../components/RecentlyUpdated";
import StatusMixPanel from "../components/StatusMixPanel";
import ThroughputChart from "../components/ThroughputChart";
import ThroughputRangeSelector from "../components/ThroughputRangeSelector";
import type { DashboardSnapshot } from "../types/dashboard.types";

export default function MemberDashboard({
    snapshot,
    days = 7,
    setDays,
}: {
    snapshot: DashboardSnapshot;
    days?: number;
    setDays?: (days: number) => void;
}) {
    const {
        myWork,
        myOpenItems,
        statusMix,
        priorityMix,
        projectHealth,
        projectCount,
        throughput,
        recentlyUpdated,
    } = snapshot;

    if (
        !myWork ||
        !myOpenItems ||
        !statusMix ||
        !priorityMix ||
        !projectHealth ||
        projectCount === undefined ||
        !throughput ||
        !recentlyUpdated
    ) {
        return null;
    }

    const rangeOptions = [
        { label: "7 days", value: 7 },
        { label: "14 days", value: 14 },
        { label: "1 month", value: 30 },
    ] as const;

    return (
        <div className="grid gap-(--dashboard-gap)">
            <NeedsAttention summary={myWork} />

            <div className="grid gap-(--dashboard-gap) xl:h-(--dashboard-row-work) xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <MyOpenWork items={myOpenItems} total={myWork.open} />

                <div className="flex min-h-0 min-w-0 flex-col gap-(--dashboard-gap)">
                    <StatusMixPanel mix={statusMix} />
                    <PriorityMixChart mix={priorityMix} />
                </div>
            </div>

            <div className="grid gap-(--dashboard-gap) xl:h-(--dashboard-row-portfolio) xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <ThroughputChart
                    points={throughput}
                    controls={(
                        <ThroughputRangeSelector
                            value={days}
                            options={rangeOptions}
                            onChange={setDays}
                        />
                    )}
                />
                <ProjectHealthPanel projects={projectHealth} projectCount={projectCount} />
            </div>

            <div className="grid gap-(--dashboard-gap) xl:h-(--dashboard-row-activity)">
                <RecentlyUpdated items={recentlyUpdated} />
            </div>
        </div>
    );
}
