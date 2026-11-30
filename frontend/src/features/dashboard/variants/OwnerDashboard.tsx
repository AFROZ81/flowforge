import AdminDashboard from "./AdminDashboard";
import GovernancePanel from "../components/GovernancePanel";
import type { DashboardSnapshot } from "../types/dashboard.types";

export default function OwnerDashboard({
    snapshot,
    days,
    setDays,
}: {
    snapshot: DashboardSnapshot;
    days?: number;
    setDays?: (days: number) => void;
}) {
    if (!snapshot.governance) {
        return null;
    }

    return (
        <div className="grid gap-(--dashboard-gap)">
            <GovernancePanel summary={snapshot.governance} />
            <AdminDashboard snapshot={snapshot} days={days} setDays={setDays} />
        </div>
    );
}
