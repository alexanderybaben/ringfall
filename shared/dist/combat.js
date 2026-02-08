import { PLAYER_MAX_HP, PLAYER_MAX_SHIELD } from "./constants";
export function resolveDamage(currentHp, currentShield, amount) {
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
//# sourceMappingURL=combat.js.map