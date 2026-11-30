export function isAdminRole(role?: string | null): boolean {
    return role === "1" || role?.toLowerCase() === "admin";
}

export function isMemberRole(role?: string | null): boolean {
    return isAdminRole(role) || role === "2" || role?.toLowerCase() === "member";
}

export type DashboardRole = "viewer" | "member" | "admin" | "owner";

export function getDashboardRole(
    role?: string | null,
    isOwner?: boolean | null
): DashboardRole {
    if (isOwner && isAdminRole(role)) {
        return "owner";
    }

    if (isAdminRole(role)) {
        return "admin";
    }

    if (isMemberRole(role)) {
        return "member";
    }

    return "viewer";
}
