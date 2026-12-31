import { describe, expect, it } from "vitest";
import { loginSchema } from "../schemas/login-schema";

describe("loginSchema", () => {
    it("accepts valid username and password", () => {
        expect(
            loginSchema.safeParse({ username: "owner_admin", password: "secret" }).success
        ).toBe(true);
    });

    it("rejects empty or missing credentials", () => {
        expect(loginSchema.safeParse({ username: "", password: "secret" }).success).toBe(false);
        expect(loginSchema.safeParse({ username: "owner_admin", password: "" }).success).toBe(false);
        expect(loginSchema.safeParse({}).success).toBe(false);
    });
});
