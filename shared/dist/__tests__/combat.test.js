import { describe, expect, it } from "vitest";
import { resolveDamage } from "../combat";
describe("resolveDamage", () => {
    it("applies shield before hp", () => {
        const result = resolveDamage(100, 50, 30);
        expect(result.shieldDamage).toBe(30);
        expect(result.hpDamage).toBe(0);
        expect(result.nextShield).toBe(20);
        expect(result.nextHp).toBe(100);
        expect(result.eliminated).toBe(false);
    });
    it("spills over to hp", () => {
        const result = resolveDamage(70, 10, 35);
        expect(result.shieldDamage).toBe(10);
        expect(result.hpDamage).toBe(25);
        expect(result.nextShield).toBe(0);
        expect(result.nextHp).toBe(45);
    });
    it("marks elimination", () => {
        const result = resolveDamage(20, 0, 25);
        expect(result.nextHp).toBe(0);
        expect(result.eliminated).toBe(true);
    });
});
//# sourceMappingURL=combat.test.js.map