import { describe, expect, it } from "vitest";
import { createInitialRingState, tickRing } from "../ring";
describe("ring progression", () => {
    it("waits then shrinks stage 1", () => {
        let ring = createInitialRingState();
        ring = tickRing(ring, 30);
        expect(ring.phase).toBe("shrinking");
        ring = tickRing(ring, 22.5);
        expect(Math.round(ring.radius)).toBe(775);
    });
    it("triggers sudden death at final stage", () => {
        let ring = createInitialRingState();
        for (let i = 0; i < 500; i += 1) {
            ring = tickRing(ring, 1);
        }
        expect(ring.radius).toBeLessThanOrEqual(80);
        for (let i = 0; i < 25; i += 1) {
            ring = tickRing(ring, 1);
        }
        expect(ring.suddenDeath).toBe(true);
        expect(ring.damagePerSecond).toBeGreaterThan(14);
    });
});
//# sourceMappingURL=ring.test.js.map