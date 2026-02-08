import { PLAYER_MAX_HP, PLAYER_MAX_SHIELD } from "./constants";

export type DamageResolution = {
  shieldDamage: number;
  hpDamage: number;
  nextShield: number;
  nextHp: number;
  eliminated: boolean;
};

export function resolveDamage(currentHp: number, currentShield: number, amount: number): DamageResolution {
  const clampedHp = Math.max(0, Math.min(PLAYER_MAX_HP, currentHp));
  const clampedShield = Math.max(0, Math.min(PLAYER_MAX_SHIELD, currentShield));

  const shieldDamage = Math.min(clampedShield, amount);
  const remaining = Math.max(0, amount - shieldDamage);
  const hpDamage = Math.min(clampedHp, remaining);

  const nextShield = clampedShield - shieldDamage;
  const nextHp = clampedHp - hpDamage;

  return {
    shieldDamage,
    hpDamage,
    nextShield,
    nextHp,
    eliminated: nextHp <= 0
  };
}
