import { describe, expect, it } from "vitest";
import { LOOT_KIND_WEIGHTS, weightedPick } from "../loot";
describe("weightedPick", () => {
    it("always returns one of the defined values", () => {
        const seen = new Set();
        let seed = 0;
        const rng = () => {
            seed = (seed * 1664525 + 1013904223) % 0x100000000;
            return seed / 0x100000000;
        };
        for (let i = 0; i < 200; i += 1) {
            seen.add(weightedPick(LOOT_KIND_WEIGHTS, rng));
        }
        expect([...seen].sort()).toEqual(["consumable", "utility", "weapon"]);
    });
});
//# sourceMappingURL=loot.test.js.map