import api from "@/lib/api";

import type { DashboardRole, DashboardSnapshot } from "../types/dashboard.types";

function normalizeRole(value: string): DashboardRole {
    switch (value.toLowerCase()) {
        case "owner":
            return "owner";
        case "admin":
            return "admin";
        case "member":
            return "member";
        default:
            return "viewer";
    }
}

/**
 * The dashboard in one request.
 *
 * The server derives the role from the validated session and omits every
 * unauthorized section from the payload. `days` selects the throughput lookback
 * window (7, 14 or 30 days) and defaults to 14 on the server.
 */
export async function getDashboardSnapshot(days?: number): Promise<DashboardSnapshot> {
    const url = days === undefined
        ? "/Dashboard"
        : `/Dashboard?days=${encodeURIComponent(days)}`;
    const response = await api.get<{ data: DashboardSnapshot }>(url);
    const snapshot = response.data.data;

    return {
        ...snapshot,
        role: normalizeRole(snapshot.role),
    };
}

export const dashboardService = {
    getDashboardSnapshot,
};
