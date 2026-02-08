export type DamageResolution = {
    shieldDamage: number;
    hpDamage: number;
    nextShield: number;
    nextHp: number;
    eliminated: boolean;
};
export declare function resolveDamage(currentHp: number, currentShield: number, amount: number): DamageResolution;
