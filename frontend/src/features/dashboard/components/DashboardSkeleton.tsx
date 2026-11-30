import { Skeleton } from "@/components/ui/skeleton";

import type { DashboardRole } from "../types/dashboard.types";

export default function DashboardSkeleton({ role }: { role: DashboardRole }) {
    const isAdmin = role === "admin" || role === "owner";

    return (
        <div
            role="status"
            aria-label="Loading dashboard"
            className="grid gap-(--dashboard-gap)"
        >
            <KpiBlock count={isAdmin ? 7 : 4} />

            {role === "owner" ? <Block rows={2} /> : null}

            {role === "viewer" ? (
                <>
                    <div className="grid gap-(--dashboard-gap) xl:h-(--dashboard-row-work) xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                        <Block rows={5} />
                        <div className="flex min-h-0 min-w-0 flex-col gap-(--dashboard-gap)">
                            <Block rows={3} />
                            <RingBlock />
                        </div>
                    </div>
                    <div className="grid gap-(--dashboard-gap) xl:h-(--dashboard-row-activity) xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                        <Block rows={4} />
                        <Block rows={2} />
                    </div>
                </>
            ) : null}

            {role === "member" ? (
                <>
                    <div className="grid gap-(--dashboard-gap) xl:h-(--dashboard-row-work) xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                        <Block rows={5} />
                        <div className="flex min-h-0 min-w-0 flex-col gap-(--dashboard-gap)">
                            <Block rows={3} />
                            <RingBlock />
                        </div>
                    </div>
                    <div className="grid gap-(--dashboard-gap) xl:h-(--dashboard-row-portfolio) xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                        <Block rows={4} />
                        <ChartBlock />
                    </div>
                    <div className="grid gap-(--dashboard-gap) xl:h-(--dashboard-row-activity) xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                        <Block rows={4} />
                        <Block rows={2} />
                    </div>
                </>
            ) : null}

            {isAdmin ? (
                <>
                    <div className="grid gap-(--dashboard-gap) xl:h-(--dashboard-row-portfolio) xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                        <Block rows={4} />
                        <Block rows={3} />
                    </div>
                    <div className="grid gap-(--dashboard-gap) xl:h-(--dashboard-row-work) xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                        <ChartBlock />
                        <div className="flex min-h-0 min-w-0 flex-col gap-(--dashboard-gap)">
                            <Block rows={3} />
                            <RingBlock />
                        </div>
                    </div>
                    <div className="grid gap-(--dashboard-gap) xl:h-(--dashboard-row-activity) xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                        <Block rows={4} />
                        <Block rows={2} />
                    </div>
                </>
            ) : null}
        </div>
    );
}

function KpiBlock({ count }: { count: number }) {
    return (
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(10rem,1fr))] sm:gap-4">
            {Array.from({ length: count }).map((_, index) => (
                <div
                    key={index}
                    className="rounded-xl border bg-card px-4 py-3.5 shadow-xs"
                >
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                            <Skeleton className="h-3 w-16" />
                            <Skeleton className="mt-2.5 h-7 w-12" />
                        </div>
                        <Skeleton className="size-8 shrink-0 rounded-lg" />
                    </div>
                    <Skeleton className="mt-3 h-1 w-full rounded-full" />
                    <Skeleton className="mt-2.5 h-2.5 w-24" />
                </div>
            ))}
        </div>
    );
}

function Block({ rows }: { rows: number }) {
    return (
        <div className="overflow-hidden rounded-xl border bg-card">
            <div className="flex items-center gap-3 border-b px-4 py-3">
                <Skeleton className="size-8 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="mt-1.5 h-2.5 w-24" />
                </div>
            </div>

            {Array.from({ length: rows }).map((_, index) => (
                <div
                    key={index}
                    className="flex items-center gap-4 border-b px-4 py-3 last:border-b-0"
                >
                    <Skeleton className="h-4 w-2/5" />
                    <Skeleton className="h-4 flex-1 opacity-70" />
                    <Skeleton className="h-4 w-10" />
                </div>
            ))}
        </div>
    );
}

function RingBlock() {
    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card">
            <div className="flex items-center gap-3 border-b px-4 py-3">
                <Skeleton className="size-8 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="mt-1.5 h-2.5 w-40" />
                </div>
            </div>

            <div className="flex min-h-[9rem] flex-1 items-center gap-6 px-4 py-4">
                <Skeleton className="size-[132px] shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2.5">
                    {[0, 1, 2, 3].map((index) => (
                        <Skeleton key={index} className="h-4 w-full" />
                    ))}
                </div>
            </div>
        </div>
    );
}

function ChartBlock() {
    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card">
            <div className="flex items-center gap-3 border-b px-4 py-3">
                <Skeleton className="size-8 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="mt-1.5 h-2.5 w-44" />
                </div>
            </div>

            <div className="flex flex-1 flex-col gap-3 px-4 py-4">
                <Skeleton className="h-3 w-52 shrink-0" />
                <Skeleton className="min-h-40 flex-1 rounded-md opacity-40" />
            </div>
        </div>
    );
}
