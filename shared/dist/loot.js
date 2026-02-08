export const RARITY_WEIGHTS = [
    { value: "common", weight: 54 },
    { value: "uncommon", weight: 24 },
    { value: "rare", weight: 14 },
    { value: "epic", weight: 6 },
    { value: "legendary", weight: 2 }
];
export const WEAPON_WEIGHTS = [
    { value: "pistol", weight: 28 },
    { value: "smg", weight: 24 },
    { value: "shotgun", weight: 22 },
    { value: "sniper", weight: 12 },
    { value: "knife", weight: 14 }
];
export const CONSUMABLE_WEIGHTS = [
    { value: "bandage", weight: 40 },
    { value: "shield_cell", weight: 35 },
    { value: "medkit", weight: 15 },
    { value: "shield_pack", weight: 10 }
];
export const LOOT_KIND_WEIGHTS = [
    { value: "weapon", weight: 58 },
    { value: "consumable", weight: 35 },
    { value: "utility", weight: 7 }
];
export function weightedPick(items, rng) {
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
//# sourceMappingURL=loot.js.map