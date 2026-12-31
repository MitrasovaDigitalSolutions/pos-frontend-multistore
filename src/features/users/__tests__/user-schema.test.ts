import { describe, expect, it } from "vitest";
import { userSchema } from "../schemas/user-schema";

describe("userSchema", () => {
    it("accepts valid user payload with optional/empty password and default status", () => {
        const parsed = userSchema.parse({
            name: "Budi Kasir",
            username: "budi_kasir",
            password: "",
            roles: ["kasir"],
        });
        expect(parsed.status).toBe("active");
        expect(parsed.roles).toEqual(["kasir"]);
    });

    it("rejects missing name, username, or empty roles array", () => {
        expect(userSchema.safeParse({ name: "", username: "u", roles: ["kasir"] }).success).toBe(false);
        expect(userSchema.safeParse({ name: "U", username: "", roles: ["kasir"] }).success).toBe(false);
        expect(userSchema.safeParse({ name: "U", username: "u", roles: [] }).success).toBe(false);
    });
});
