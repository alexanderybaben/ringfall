export type MatchPhase = "LOBBY" | "DROP" | "RUNNING" | "FINAL" | "ENDED";

export const WORLD_SIZE = 2000;
export const WORLD_CENTER = { x: 1000, y: 1000 };
export const MAX_PLAYERS = 4;
export const MIN_PLAYERS = 2;
export const VIEW_RADIUS = 900;

export const SERVER_TICK_RATE = 30;
export const SNAPSHOT_RATE = 12;
export const INPUT_SEND_RATE = 20;

export const PLAYER_RADIUS = 16;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_SHIELD = 100;
export const PLAYER_MAX_STAMINA = 100;
export const PLAYER_MOVE_SPEED = 220;
export const DASH_BURST_SPEED = 380;
export const DASH_DURATION = 0.12;
export const DASH_COOLDOWN = 2.5;
export const DASH_STAMINA_COST = 25;
export const STAMINA_REGEN_PER_SECOND = 18;
export const STAMINA_REGEN_DELAY = 0.4;

export const INTERACT_RANGE = 70;
export const CHEST_OPEN_TIME = 0.4;

export const MATCH_END_DELAY_SECONDS = 10;
export const DROP_PHASE_SECONDS = 7;

export type RingStage = {
  startRadius: number;
  waitSeconds: number;
  targetRadius: number;
  shrinkSeconds: number;
  damagePerSecond: number;
};

export const RING_STAGES: RingStage[] = [
  { startRadius: 900, waitSeconds: 30, targetRadius: 650, shrinkSeconds: 45, damagePerSecond: 2 },
  { startRadius: 650, waitSeconds: 20, targetRadius: 450, shrinkSeconds: 40, damagePerSecond: 4 },
  { startRadius: 450, waitSeconds: 15, targetRadius: 300, shrinkSeconds: 35, damagePerSecond: 7 },
  { startRadius: 300, waitSeconds: 10, targetRadius: 160, shrinkSeconds: 30, damagePerSecond: 10 },
  { startRadius: 160, waitSeconds: 0, targetRadius: 80, shrinkSeconds: 25, damagePerSecond: 14 }
];

export const SUDDEN_DEATH_DELAY = 20;
export const SUDDEN_DEATH_MULTIPLIER = 1.5;
