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

export const WEAPON_DEFS: Record<WeaponId, WeaponDef> = {
  knife: {
    id: "knife",
    name: "Knife",
    damage: 25,
    fireRate: 1.4,
    magSize: 1,
    reloadTime: 0,
    spreadDegrees: 0,
    range: 62,
    pellets: 1,
    staminaCost: 12,
    knockback: 32,
    reserveAmmoOnPickup: 0
  },
  pistol: {
    id: "pistol",
    name: "Pistol",
    damage: 18,
    fireRate: 3.5,
    magSize: 12,
    reloadTime: 1.2,
    spreadDegrees: 2,
    range: 520,
    pellets: 1,
    staminaCost: 0,
    knockback: 0,
    reserveAmmoOnPickup: 36
  },
  smg: {
    id: "smg",
    name: "SMG",
    damage: 10,
    fireRate: 9,
    magSize: 24,
    reloadTime: 1.6,
    spreadDegrees: 6,
    range: 430,
    pellets: 1,
    staminaCost: 0,
    knockback: 0,
    reserveAmmoOnPickup: 72
  },
  shotgun: {
    id: "shotgun",
    name: "Shotgun",
    damage: 6,
    fireRate: 1,
    magSize: 6,
    reloadTime: 1.9,
    spreadDegrees: 16,
    range: 250,
    pellets: 8,
    staminaCost: 0,
    knockback: 48,
    reserveAmmoOnPickup: 24
  },
  sniper: {
    id: "sniper",
    name: "Sniper",
    damage: 80,
    fireRate: 0.7,
    magSize: 4,
    reloadTime: 2.2,
    spreadDegrees: 0.7,
    range: 900,
    pellets: 1,
    staminaCost: 0,
    knockback: 0,
    reserveAmmoOnPickup: 16
  }
};

const RARITY_MULTIPLIER: Record<Rarity, number> = {
  common: 1,
  uncommon: 1.08,
  rare: 1.16,
  epic: 1.25,
  legendary: 1.35
};

export function withRarityDamage(baseDamage: number, rarity: Rarity): number {
  return Math.round(baseDamage * RARITY_MULTIPLIER[rarity]);
}
