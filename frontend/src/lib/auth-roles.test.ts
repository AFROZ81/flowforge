import { describe, expect, it } from "vitest";

import { getDashboardRole, isAdminRole, isMemberRole } from "./auth-roles";

describe("role helpers", () => {
    it("recognizes current and legacy admin role claims", () => {
        expect(isAdminRole("Admin")).toBe(true);
        expect(isAdminRole("admin")).toBe(true);
        expect(isAdminRole("1")).toBe(true);
        expect(isAdminRole("Member")).toBe(false);
        expect(isAdminRole(null)).toBe(false);
    });

    it("allows members and admins but excludes viewers", () => {
        expect(isMemberRole("Member")).toBe(true);
        expect(isMemberRole("member")).toBe(true);
        expect(isMemberRole("2")).toBe(true);
        expect(isMemberRole("Admin")).toBe(true);
        expect(isMemberRole("Viewer")).toBe(false);
        expect(isMemberRole(null)).toBe(false);
    });

    it("resolves a distinct dashboard role for every permission level", () => {
        expect(getDashboardRole("Viewer", false)).toBe("viewer");
        expect(getDashboardRole("Member", false)).toBe("member");
        expect(getDashboardRole("2", false)).toBe("member");
        expect(getDashboardRole("Admin", false)).toBe("admin");
        expect(getDashboardRole("1", false)).toBe("admin");
        expect(getDashboardRole("Admin", true)).toBe("owner");
    });
});
