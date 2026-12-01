import { CircleAlert } from "lucide-react";
import { useState } from "react";

import AppLayout from "@/layouts/AppLayout";
import { Button } from "@/components/ui/button";
import { RefreshIcon } from "@/components/ui/refresh-icon";
import { normalizeError } from "@/lib/errors";
import { getDashboardRole } from "@/lib/auth-roles";
import { useAuthStore } from "@/stores/auth.store";

import DashboardHeader from "../components/DashboardHeader";
import DashboardSkeleton from "../components/DashboardSkeleton";
import { useDashboardSnapshot } from "../hooks/useDashboardSnapshot";
import AdminDashboard from "../variants/AdminDashboard";
import MemberDashboard from "../variants/MemberDashboard";
import OwnerDashboard from "../variants/OwnerDashboard";
import ViewerDashboard from "../variants/ViewerDashboard";
import type { DashboardSnapshot } from "../types/dashboard.types";

function DashboardVariant({
    role,
    snapshot,
    days,
    setDays,
}: {
    role: DashboardSnapshot["role"];
    snapshot: DashboardSnapshot;
    days: number;
    setDays: (days: number) => void;
}) {
    switch (role) {
        case "owner":
            return <OwnerDashboard snapshot={snapshot} days={days} setDays={setDays} />;
        case "admin":
            return <AdminDashboard snapshot={snapshot} days={days} setDays={setDays} />;
        case "member":
            return <MemberDashboard snapshot={snapshot} days={days} setDays={setDays} />;
        default:
            return <ViewerDashboard snapshot={snapshot} days={days} setDays={setDays} />;
    }
}

/**
 * Role-aware dashboard shell.
 *
 * The backend snapshot is authoritative: it derives the role from the validated
 * organization session and omits every section the caller may not receive.
 */
export default function DashboardPage() {
    const user = useAuthStore((state) => state.user);
    const sessionRole = getDashboardRole(user?.role, user?.isOwner);
    const [days, setDays] = useState<number>(7);
    const { data, isPending, isFetching, error, refetch } = useDashboardSnapshot(
        user?.organizationId ?? null,
        sessionRole,
        days
    );
    const role = data?.role ?? sessionRole;
    const failure = error ? normalizeError(error) : null;

    return (
        <AppLayout>
            <div className="flex flex-col gap-(--dashboard-gap)">
                <DashboardHeader
                    generatedAtUtc={data?.generatedAtUtc ?? null}
                    isFetching={isFetching}
                    onRefresh={() => void refetch()}
                />

                {failure ? (
                    <div
                        role="alert"
                        className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
                    >
                        <CircleAlert className="size-4 shrink-0" />
                        <span className="min-w-0 flex-1">
                            <span className="font-medium">{failure.title}</span>{" "}
                            {failure.description}
                        </span>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void refetch()}
                        >
                            <RefreshIcon />
                            Retry
                        </Button>
                    </div>
                ) : null}

                {isPending ? (
                    <DashboardSkeleton role={role} />
                ) : data ? (
                    <DashboardVariant
                        role={role}
                        snapshot={data}
                        days={days}
                        setDays={setDays}
                    />
                ) : null}
            </div>
        </AppLayout>
    );
}
