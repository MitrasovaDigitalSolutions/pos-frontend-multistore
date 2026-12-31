import { describe, expect, it } from "vitest";
import {
    ADMIN_ROLES,
    ALL_ROLES,
    PERMISSIONS,
    ROLES,
    canAccessAdmin,
    hasPermission,
    hasRole,
} from "../roles";

describe("roles & permissions", () => {
    it("defines 4 unique roles and expected admin/all role hierarchies", () => {
        expect(Object.values(ROLES)).toEqual([
            "admin",
            "manajer_toko",
            "supervisor",
            "kasir",
        ]);
        expect(ADMIN_ROLES).toEqual([
            ROLES.ADMIN,
            ROLES.MANAJER_TOKO,
            ROLES.SUPERVISOR,
        ]);
        expect(ALL_ROLES).toEqual([
            ROLES.ADMIN,
            ROLES.MANAJER_TOKO,
            ROLES.SUPERVISOR,
            ROLES.KASIR,
        ]);
        expect(ADMIN_ROLES).not.toContain(ROLES.KASIR);
    });

    it("defines unique permission strings with no duplicates", () => {
        const values = Object.values(PERMISSIONS);
        const unique = new Set(values);
        expect(values.length).toBeGreaterThanOrEqual(45);
        expect(unique.size).toBe(values.length);
    });

    it("evaluates hasRole with admin wildcard override", () => {
        expect(hasRole([ROLES.ADMIN], ROLES.KASIR)).toBe(true);
        expect(hasRole([ROLES.ADMIN], "nonexistent_role")).toBe(true);
        expect(hasRole([ROLES.MANAJER_TOKO], ROLES.MANAJER_TOKO)).toBe(true);
        expect(hasRole([ROLES.SUPERVISOR], ROLES.MANAJER_TOKO)).toBe(false);
        expect(hasRole([ROLES.KASIR], ROLES.ADMIN)).toBe(false);
        expect(hasRole([], ROLES.KASIR)).toBe(false);
    });

    it("evaluates hasPermission with direct match and admin wildcard override", () => {
        expect(hasPermission([ROLES.ADMIN], [], PERMISSIONS.MANAGE_USERS)).toBe(true);
        expect(hasPermission([ROLES.ADMIN], [], "custom_future_perm")).toBe(true);
        expect(
            hasPermission(
                [ROLES.SUPERVISOR],
                [PERMISSIONS.VIEW_INVENTORY, PERMISSIONS.MANAGE_PRODUCTION],
                PERMISSIONS.VIEW_INVENTORY
            )
        ).toBe(true);
        expect(
            hasPermission(
                [ROLES.KASIR],
                [PERMISSIONS.CREATE_SALES],
                PERMISSIONS.VOID_SALES
            )
        ).toBe(false);
        expect(hasPermission([], [], PERMISSIONS.CREATE_SALES)).toBe(false);
    });

    it("evaluates canAccessAdmin for all roles including mixed roles", () => {
        expect(canAccessAdmin([ROLES.ADMIN])).toBe(true);
        expect(canAccessAdmin([ROLES.MANAJER_TOKO])).toBe(true);
        expect(canAccessAdmin([ROLES.SUPERVISOR])).toBe(true);
        expect(canAccessAdmin([ROLES.KASIR])).toBe(false);
        expect(canAccessAdmin(["kasir", "supervisor"])).toBe(true);
        expect(canAccessAdmin(["guest"])).toBe(false);
        expect(canAccessAdmin([])).toBe(false);
    });
});
