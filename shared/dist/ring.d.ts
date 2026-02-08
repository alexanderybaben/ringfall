import type { RingState } from "./types";
export declare function createInitialRingState(): RingState;
export declare function tickRing(ring: RingState, dt: number): RingState;
