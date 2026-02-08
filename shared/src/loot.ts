import type { ConsumableId, LootKind, Rarity, WeaponId } from "./types";

type Weighted<T> = { value: T; weight: number };

export const RARITY_WEIGHTS: Weighted<Rarity>[] = [
  { value: "common", weight: 54 },
  { value: "uncommon", weight: 24 },
  { value: "rare", weight: 14 },
  { value: "epic", weight: 6 },
  { value: "legendary", weight: 2 }
];

export const WEAPON_WEIGHTS: Weighted<WeaponId>[] = [
  { value: "pistol", weight: 28 },
  { value: "smg", weight: 24 },
  { value: "shotgun", weight: 22 },
  { value: "sniper", weight: 12 },
  { value: "knife", weight: 14 }
];

export const CONSUMABLE_WEIGHTS: Weighted<ConsumableId>[] = [
  { value: "bandage", weight: 40 },
  { value: "shield_cell", weight: 35 },
  { value: "medkit", weight: 15 },
  { value: "shield_pack", weight: 10 }
];

export const LOOT_KIND_WEIGHTS: Weighted<LootKind>[] = [
  { value: "weapon", weight: 58 },
  { value: "consumable", weight: 35 },
  { value: "utility", weight: 7 }
];

export function weightedPick<T>(items: Weighted<T>[], rng: () => number): T {
  const total = items.reduce((sum, i) => sum + i.weight, 0);
  const roll = rng() * total;
  let running = 0;
  for (const item of items) {
    running += item.weight;
    if (roll <= running) {
      return item.value;
    }
  }
  return items[items.length - 1].value;
}
