import type { ConsumableId, LootKind, Rarity, WeaponId } from "./types";
type Weighted<T> = {
    value: T;
    weight: number;
};
export declare const RARITY_WEIGHTS: Weighted<Rarity>[];
export declare const WEAPON_WEIGHTS: Weighted<WeaponId>[];
export declare const CONSUMABLE_WEIGHTS: Weighted<ConsumableId>[];
export declare const LOOT_KIND_WEIGHTS: Weighted<LootKind>[];
export declare function weightedPick<T>(items: Weighted<T>[], rng: () => number): T;
export {};
