import { RING_STAGES, SUDDEN_DEATH_DELAY, SUDDEN_DEATH_MULTIPLIER, WORLD_CENTER } from "./constants";
export function createInitialRingState() {
    const first = RING_STAGES[0];
    return {
        centerX: WORLD_CENTER.x,
        centerY: WORLD_CENTER.y,
        stageIndex: 0,
        phase: "waiting",
        stageElapsed: 0,
        radius: first.startRadius,
        targetRadius: first.targetRadius,
        damagePerSecond: first.damagePerSecond,
        suddenDeath: false,
        suddenDeathElapsed: 0
    };
}
export function tickRing(ring, dt) {
    const stage = RING_STAGES[Math.min(ring.stageIndex, RING_STAGES.length - 1)];
    const next = {
        ...ring,
        stageElapsed: ring.stageElapsed + dt,
        damagePerSecond: stage.damagePerSecond
    };
    if (next.phase === "waiting") {
        next.radius = stage.startRadius;
        if (next.stageElapsed >= stage.waitSeconds) {
            next.phase = "shrinking";
            next.stageElapsed = 0;
        }
    }
    else {
        const t = stage.shrinkSeconds <= 0 ? 1 : Math.min(1, next.stageElapsed / stage.shrinkSeconds);
        next.radius = stage.startRadius + (stage.targetRadius - stage.startRadius) * t;
        if (t >= 1) {
            if (next.stageIndex < RING_STAGES.length - 1) {
                next.stageIndex += 1;
                const upcoming = RING_STAGES[next.stageIndex];
                next.phase = "waiting";
                next.stageElapsed = 0;
                next.radius = upcoming.startRadius;
                next.targetRadius = upcoming.targetRadius;
                next.damagePerSecond = upcoming.damagePerSecond;
            }
            else {
                next.radius = stage.targetRadius;
            }
        }
    }
    if (next.stageIndex === RING_STAGES.length - 1 && next.radius <= 80) {
        next.suddenDeathElapsed += dt;
        if (next.suddenDeathElapsed >= SUDDEN_DEATH_DELAY) {
            next.suddenDeath = true;
            next.damagePerSecond = stage.damagePerSecond * SUDDEN_DEATH_MULTIPLIER;
        }
    }
    return next;
}
//# sourceMappingURL=ring.js.map