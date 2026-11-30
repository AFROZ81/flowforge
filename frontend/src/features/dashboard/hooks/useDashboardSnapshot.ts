import { useQuery } from "@tanstack/react-query";

import { getDashboardSnapshot } from "../api/dashboard.service";
import type { DashboardRole } from "../types/dashboard.types";

/**
 * The dashboard's only query.
 *
 * Organization, role and the throughput lookback window are part of the key so
 * a workspace switch, permission change or range change can never reuse a
 * snapshot built for a different security context or time span.
 */
export function useDashboardSnapshot(
    organizationId: string | null,
    role: DashboardRole,
    days?: number
) {
    return useQuery({
        queryKey: ["dashboard", organizationId, role, days],
        queryFn: () => getDashboardSnapshot(days),
        enabled: Boolean(organizationId),
        staleTime: 60_000,
    });
}
