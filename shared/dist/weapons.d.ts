import type { Rarity, WeaponId } from "./types";
export type WeaponDef = {
    id: WeaponId;
    name: string;
    damage: number;
    fireRate: number;
    magSize: number;
    reloadTime: number;
    spreadDegrees: number;
    range: number;
    pellets: number;
    staminaCost: number;
    knockback: number;
    reserveAmmoOnPickup: number;
};
export declare const WEAPON_DEFS: Record<WeaponId, WeaponDef>;
export declare function withRarityDamage(baseDamage: number, rarity: Rarity): number;
