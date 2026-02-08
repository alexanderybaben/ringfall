import type { MatchPhase } from "./constants";
export type Vec2 = {
    x: number;
    y: number;
};
export type WeaponId = "knife" | "pistol" | "smg" | "shotgun" | "sniper";
export type ConsumableId = "bandage" | "medkit" | "shield_cell" | "shield_pack";
export type UtilityId = "grenade";
export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";
export type LootKind = "weapon" | "consumable" | "utility";
export type WeaponState = {
    id: WeaponId;
    rarity: Rarity;
    ammoInMag: number;
    reserveAmmo: number;
    reloadingUntil: number;
    nextFireTime: number;
};
export type ConsumableState = {
    id: ConsumableId;
    quantity: number;
};
export type UtilityState = {
    id: UtilityId;
    quantity: number;
};
export type InventoryState = {
    slot1Weapon: WeaponState | null;
    slot2Weapon: WeaponState | null;
    slot3Consumable: ConsumableState | null;
    slot4Consumable: ConsumableState | null;
    utility: UtilityState | null;
    selectedSlot: 1 | 2 | 3 | 4;
};
export type PlayerState = {
    id: string;
    name: string;
    color: string;
    x: number;
    y: number;
    vx: number;
    vy: number;
    aimAngle: number;
    hp: number;
    shield: number;
    stamina: number;
    alive: boolean;
    kills: number;
    damageDealt: number;
    survivalTime: number;
    dashCooldownUntil: number;
    dashingUntil: number;
    staminaRegenBlockedUntil: number;
    inventory: InventoryState;
    activeHeal: {
        id: ConsumableId;
        startedAt: number;
        finishAt: number;
    } | null;
    spectatingId: string | null;
};
export type LootContainerState = {
    id: string;
    x: number;
    y: number;
    opened: boolean;
    openingPlayerId: string | null;
    openingProgress: number;
    poi: string;
};
export type GroundLootState = {
    id: string;
    x: number;
    y: number;
    kind: LootKind;
    rarity: Rarity;
    weaponId?: WeaponId;
    consumableId?: ConsumableId;
    utilityId?: UtilityId;
    quantity?: number;
};
export type RingState = {
    centerX: number;
    centerY: number;
    stageIndex: number;
    phase: "waiting" | "shrinking";
    stageElapsed: number;
    radius: number;
    targetRadius: number;
    damagePerSecond: number;
    suddenDeath: boolean;
    suddenDeathElapsed: number;
};
export type RoomPublicPlayer = {
    id: string;
    name: string;
    color: string;
    alive: boolean;
    kills: number;
    damageDealt: number;
};
export type LeaderboardEntry = {
    id: string;
    name: string;
    kills: number;
    damageDealt: number;
    alive: boolean;
    survivalTime: number;
};
export type MatchStatePayload = {
    phase: MatchPhase;
    t: number;
    aliveCount: number;
};
export type DamageEvent = {
    attackerId: string;
    targetId: string;
    amount: number;
    shieldDamage: number;
    hpDamage: number;
    weaponId: WeaponId | UtilityId | "ring";
};
export type EliminationEvent = {
    attackerId: string | null;
    victimId: string;
};
export type OutboundEvent = {
    kind: "hit";
    data: DamageEvent;
} | {
    kind: "lootOpen";
    data: {
        playerId: string;
        chestId: string;
    };
} | {
    kind: "pickup";
    data: {
        playerId: string;
        lootId: string;
    };
} | {
    kind: "eliminate";
    data: EliminationEvent;
} | {
    kind: "ringWarn";
    data: {
        seconds: number;
    };
} | {
    kind: "winner";
    data: {
        winnerId: string | null;
        winnerName: string;
    };
};
export type JoinMessage = {
    type: "join";
    name: string;
    color: string;
    roomCode?: string;
};
export type ReadyMessage = {
    type: "ready";
};
export type StartMatchMessage = {
    type: "startMatch";
};
export type InputMessage = {
    type: "input";
    seq: number;
    dt: number;
    moveX: -1 | 0 | 1;
    moveY: -1 | 0 | 1;
    aim: number;
    fire: boolean;
    alt: boolean;
    interact: boolean;
    dash: boolean;
    slot: 1 | 2 | 3 | 4;
};
export type SpectateNextMessage = {
    type: "spectateNext";
    dir: 1 | -1;
};
export type PingMessage = {
    type: "ping";
    t: number;
};
export type ChatMessage = {
    type: "chat";
    msg: string;
};
export type ClientMessage = JoinMessage | ReadyMessage | StartMatchMessage | InputMessage | SpectateNextMessage | PingMessage | ChatMessage;
export type WelcomeMessage = {
    type: "welcome";
    playerId: string;
    roomCode: string;
    hostId: string;
};
export type LobbyStateMessage = {
    type: "lobbyState";
    players: RoomPublicPlayer[];
    hostId: string | null;
    minPlayers: number;
    maxPlayers: number;
    canStart: boolean;
    countdown?: number;
};
export type MatchStateMessage = {
    type: "matchState";
} & MatchStatePayload;
export type SnapshotMessage = {
    type: "snapshot";
    tick: number;
    self: PlayerState;
    players: PlayerState[];
    loot: GroundLootState[];
    containers: LootContainerState[];
    ring: RingState;
    events: OutboundEvent[];
    leaderboard: LeaderboardEntry[];
};
export type EventMessage = {
    type: "event";
    kind: OutboundEvent["kind"];
    data: unknown;
};
export type ErrorMessage = {
    type: "error";
    code: string;
    message: string;
};
export type PongMessage = {
    type: "pong";
    t: number;
};
export type ServerMessage = WelcomeMessage | LobbyStateMessage | MatchStateMessage | SnapshotMessage | EventMessage | ErrorMessage | PongMessage;
