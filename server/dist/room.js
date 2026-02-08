import { CHEST_OPEN_TIME, DASH_BURST_SPEED, DASH_COOLDOWN, DASH_DURATION, DASH_STAMINA_COST, DROP_PHASE_SECONDS, INTERACT_RANGE, MATCH_END_DELAY_SECONDS, MAX_PLAYERS, MIN_PLAYERS, PLAYER_MAX_HP, PLAYER_MAX_SHIELD, PLAYER_MAX_STAMINA, PLAYER_MOVE_SPEED, PLAYER_RADIUS, STAMINA_REGEN_DELAY, STAMINA_REGEN_PER_SECOND, VIEW_RADIUS, WORLD_CENTER, WORLD_SIZE, createInitialRingState, resolveDamage, tickRing, weightedPick, CONSUMABLE_WEIGHTS, LOOT_KIND_WEIGHTS, RARITY_WEIGHTS, WEAPON_DEFS, WEAPON_WEIGHTS, withRarityDamage } from "@ringfall/shared";
import { OBSTACLES, generateLootContainers } from "./map";
import { clamp, distance, distanceSquared, lineIntersectsAABB, normalize, randomSpread, shortId } from "./utils";
const DEFAULT_INPUT = {
    type: "input",
    seq: 0,
    dt: 1 / 20,
    moveX: 0,
    moveY: 0,
    aim: 0,
    fire: false,
    alt: false,
    interact: false,
    dash: false,
    slot: 1
};
function createStarterWeapon() {
    const def = WEAPON_DEFS.knife;
    return {
        id: "knife",
        rarity: "common",
        ammoInMag: def.magSize,
        reserveAmmo: 0,
        reloadingUntil: 0,
        nextFireTime: 0
    };
}
function createStarterState(id, name, color) {
    return {
        id,
        name,
        color,
        x: WORLD_CENTER.x,
        y: WORLD_CENTER.y,
        vx: 0,
        vy: 0,
        aimAngle: 0,
        hp: PLAYER_MAX_HP,
        shield: 0,
        stamina: PLAYER_MAX_STAMINA,
        alive: true,
        kills: 0,
        damageDealt: 0,
        survivalTime: 0,
        dashCooldownUntil: 0,
        dashingUntil: 0,
        staminaRegenBlockedUntil: 0,
        inventory: {
            slot1Weapon: createStarterWeapon(),
            slot2Weapon: null,
            slot3Consumable: { id: "bandage", quantity: 1 },
            slot4Consumable: null,
            utility: { id: "grenade", quantity: 0 },
            selectedSlot: 1
        },
        activeHeal: null,
        spectatingId: null
    };
}
function send(ws, payload) {
    if (ws.readyState === 1) {
        ws.send(JSON.stringify(payload));
    }
}
function copyState(state) {
    return JSON.parse(JSON.stringify(state));
}
export class GameRoom {
    code;
    players = new Map();
    events;
    rng;
    hostId = null;
    phase = "LOBBY";
    phaseElapsed = 0;
    tickCounter = 0;
    matchClock = 0;
    snapshotAccumulator = 0;
    ring = createInitialRingState();
    containers = [];
    groundLoot = [];
    queuedEvents = [];
    grenadeCooldowns = new Map();
    constructor(code, events, rng = Math.random) {
        this.code = code;
        this.events = events;
        this.rng = rng;
        this.resetWorld();
    }
    addPlayer(playerId, ws, name, color) {
        if (this.players.size >= MAX_PLAYERS) {
            throw new Error("Room full");
        }
        const state = createStarterState(playerId, name, color);
        const joinedAt = Date.now() / 1000;
        this.players.set(playerId, {
            ws,
            ready: false,
            state,
            latestInput: DEFAULT_INPUT,
            joinedAt,
            messagesInCurrentSecond: 0,
            messageSecondBucket: Math.floor(joinedAt),
            openedChests: 0
        });
        this.grenadeCooldowns.set(playerId, 0);
        if (!this.hostId) {
            this.hostId = playerId;
        }
        this.broadcastLobby();
        this.broadcastMatchState();
        return { hostId: this.hostId };
    }
    removePlayer(playerId) {
        this.players.delete(playerId);
        this.grenadeCooldowns.delete(playerId);
        if (this.hostId === playerId) {
            this.hostId = this.players.keys().next().value ?? null;
        }
        if (this.phase !== "LOBBY" && this.alivePlayers().length <= 1) {
            this.finishMatch();
        }
        this.broadcastLobby();
        if (this.players.size === 0) {
            this.events.onEmpty(this.code);
        }
    }
    handleMessage(playerId, msg) {
        const roomPlayer = this.players.get(playerId);
        if (!roomPlayer) {
            return;
        }
        const nowSec = Math.floor(Date.now() / 1000);
        if (roomPlayer.messageSecondBucket !== nowSec) {
            roomPlayer.messageSecondBucket = nowSec;
            roomPlayer.messagesInCurrentSecond = 0;
        }
        roomPlayer.messagesInCurrentSecond += 1;
        if (roomPlayer.messagesInCurrentSecond > 80) {
            send(roomPlayer.ws, { type: "error", code: "RATE_LIMIT", message: "Message rate exceeded" });
            return;
        }
        switch (msg.type) {
            case "ready":
                if (this.phase === "LOBBY") {
                    roomPlayer.ready = true;
                    this.broadcastLobby();
                }
                break;
            case "startMatch":
                if (this.phase !== "LOBBY") {
                    return;
                }
                if (this.hostId !== playerId) {
                    send(roomPlayer.ws, { type: "error", code: "HOST_ONLY", message: "Only host can start" });
                    return;
                }
                if (this.players.size < MIN_PLAYERS) {
                    send(roomPlayer.ws, {
                        type: "error",
                        code: "NOT_ENOUGH_PLAYERS",
                        message: `Need at least ${MIN_PLAYERS} players`
                    });
                    return;
                }
                this.startMatch();
                break;
            case "input": {
                const dt = clamp(msg.dt, 0, 0.2);
                roomPlayer.latestInput = { ...msg, dt };
                roomPlayer.state.inventory.selectedSlot = msg.slot;
                roomPlayer.state.aimAngle = msg.aim;
                break;
            }
            case "spectateNext":
                this.cycleSpectator(roomPlayer.state, msg.dir);
                break;
            case "ping":
                send(roomPlayer.ws, { type: "pong", t: msg.t });
                break;
            case "chat":
                break;
            default:
                break;
        }
    }
    tick(dt) {
        this.tickCounter += 1;
        this.matchClock += dt;
        this.phaseElapsed += dt;
        if (this.phase === "LOBBY") {
            this.snapshotAccumulator += dt;
            if (this.snapshotAccumulator >= 1 / 2) {
                this.snapshotAccumulator = 0;
                this.sendSnapshots();
            }
            return;
        }
        for (const roomPlayer of this.players.values()) {
            if (roomPlayer.state.alive && (this.phase === "RUNNING" || this.phase === "FINAL" || this.phase === "DROP")) {
                roomPlayer.state.survivalTime += dt;
            }
            this.completeReloadIfNeeded(roomPlayer.state, this.matchClock);
            this.resolveHeal(roomPlayer.state, dt);
        }
        if (this.phase === "DROP" && this.phaseElapsed >= DROP_PHASE_SECONDS) {
            this.phase = "RUNNING";
            this.phaseElapsed = 0;
            this.broadcastMatchState();
        }
        if (this.phase === "RUNNING" || this.phase === "FINAL") {
            this.processInputs(dt);
            this.ring = tickRing(this.ring, dt);
            if (this.ring.stageIndex >= 4) {
                this.phase = "FINAL";
            }
            this.applyRingDamage(dt);
            this.checkWinner();
        }
        if (this.phase === "ENDED" && this.phaseElapsed >= MATCH_END_DELAY_SECONDS) {
            this.resetToLobby();
        }
        this.snapshotAccumulator += dt;
        if (this.snapshotAccumulator >= 1 / 12) {
            this.snapshotAccumulator = 0;
            this.sendSnapshots();
        }
    }
    startMatch() {
        this.phase = "DROP";
        this.phaseElapsed = 0;
        this.matchClock = 0;
        this.tickCounter = 0;
        this.queuedEvents = [];
        this.resetWorld();
        const players = [...this.players.values()];
        const ringSpawnRadius = 620;
        players.forEach((player, index) => {
            const angle = (Math.PI * 2 * index) / Math.max(1, players.length);
            const x = WORLD_CENTER.x + Math.cos(angle) * ringSpawnRadius;
            const y = WORLD_CENTER.y + Math.sin(angle) * ringSpawnRadius;
            player.state = {
                ...createStarterState(player.state.id, player.state.name, player.state.color),
                x,
                y
            };
            player.latestInput = DEFAULT_INPUT;
            player.ready = false;
            player.openedChests = 0;
            this.grenadeCooldowns.set(player.state.id, 0);
        });
        this.broadcastMatchState();
    }
    resetWorld() {
        this.ring = createInitialRingState();
        this.containers = generateLootContainers();
        this.groundLoot = [];
    }
    resetToLobby() {
        this.phase = "LOBBY";
        this.phaseElapsed = 0;
        this.matchClock = 0;
        this.resetWorld();
        for (const player of this.players.values()) {
            player.ready = false;
            player.latestInput = DEFAULT_INPUT;
            player.state = createStarterState(player.state.id, player.state.name, player.state.color);
        }
        this.broadcastMatchState();
        this.broadcastLobby();
    }
    broadcastLobby() {
        const publicPlayers = [...this.players.values()].map((p) => ({
            id: p.state.id,
            name: p.state.name,
            color: p.state.color,
            alive: p.state.alive,
            kills: p.state.kills,
            damageDealt: Math.round(p.state.damageDealt)
        }));
        const payload = {
            type: "lobbyState",
            players: publicPlayers,
            hostId: this.hostId,
            minPlayers: MIN_PLAYERS,
            maxPlayers: MAX_PLAYERS,
            canStart: this.players.size >= MIN_PLAYERS
        };
        for (const p of this.players.values()) {
            send(p.ws, payload);
        }
    }
    broadcastMatchState() {
        const payload = {
            type: "matchState",
            phase: this.phase,
            t: this.matchClock,
            aliveCount: this.alivePlayers().length
        };
        for (const p of this.players.values()) {
            send(p.ws, payload);
        }
    }
    processInputs(dt) {
        for (const roomPlayer of this.players.values()) {
            const state = roomPlayer.state;
            if (!state.alive) {
                continue;
            }
            const input = roomPlayer.latestInput;
            state.aimAngle = input.aim;
            state.inventory.selectedSlot = input.slot;
            this.handleDash(state, input);
            this.handleMovement(state, input, dt);
            this.handleInteraction(roomPlayer, input, dt);
            if (input.alt) {
                this.tryReload(state);
                this.tryThrowGrenade(state);
            }
            if (input.fire) {
                this.handleFire(state);
            }
        }
    }
    handleDash(state, input) {
        if (!input.dash) {
            return;
        }
        if (this.matchClock < state.dashCooldownUntil) {
            return;
        }
        if (state.stamina < DASH_STAMINA_COST) {
            return;
        }
        state.stamina -= DASH_STAMINA_COST;
        state.stamina = clamp(state.stamina, 0, PLAYER_MAX_STAMINA);
        state.dashCooldownUntil = this.matchClock + DASH_COOLDOWN;
        state.dashingUntil = this.matchClock + DASH_DURATION;
        state.staminaRegenBlockedUntil = this.matchClock + STAMINA_REGEN_DELAY;
    }
    handleMovement(state, input, dt) {
        const movement = normalize(input.moveX, input.moveY);
        const isDashing = this.matchClock < state.dashingUntil;
        const speed = PLAYER_MOVE_SPEED + (isDashing ? DASH_BURST_SPEED : 0);
        const dx = movement.x * speed * dt;
        const dy = movement.y * speed * dt;
        const maxDelta = (PLAYER_MOVE_SPEED + DASH_BURST_SPEED + 20) * dt;
        const deltaMag = Math.hypot(dx, dy);
        const finalDx = deltaMag > maxDelta ? (dx / deltaMag) * maxDelta : dx;
        const finalDy = deltaMag > maxDelta ? (dy / deltaMag) * maxDelta : dy;
        const nextX = clamp(state.x + finalDx, PLAYER_RADIUS, WORLD_SIZE - PLAYER_RADIUS);
        const nextY = clamp(state.y + finalDy, PLAYER_RADIUS, WORLD_SIZE - PLAYER_RADIUS);
        const blocked = OBSTACLES.some((o) => nextX + PLAYER_RADIUS > o.x &&
            nextX - PLAYER_RADIUS < o.x + o.w &&
            nextY + PLAYER_RADIUS > o.y &&
            nextY - PLAYER_RADIUS < o.y + o.h);
        if (!blocked) {
            state.x = nextX;
            state.y = nextY;
            state.vx = finalDx / Math.max(dt, 1e-4);
            state.vy = finalDy / Math.max(dt, 1e-4);
        }
        else {
            state.vx = 0;
            state.vy = 0;
        }
        if (this.matchClock >= state.staminaRegenBlockedUntil) {
            state.stamina = clamp(state.stamina + STAMINA_REGEN_PER_SECOND * dt, 0, PLAYER_MAX_STAMINA);
        }
    }
    completeReloadIfNeeded(state, now) {
        const weapon = this.currentWeapon(state);
        if (!weapon) {
            return;
        }
        if (weapon.reloadingUntil <= 0 || now < weapon.reloadingUntil) {
            return;
        }
        if (weapon.id === "knife") {
            weapon.reloadingUntil = 0;
            return;
        }
        const def = WEAPON_DEFS[weapon.id];
        const needed = def.magSize - weapon.ammoInMag;
        if (needed <= 0 || weapon.reserveAmmo <= 0) {
            weapon.reloadingUntil = 0;
            return;
        }
        const move = Math.min(needed, weapon.reserveAmmo);
        weapon.reserveAmmo -= move;
        weapon.ammoInMag += move;
        weapon.reloadingUntil = 0;
    }
    tryReload(state) {
        const weapon = this.currentWeapon(state);
        if (!weapon || weapon.id === "knife") {
            return;
        }
        const def = WEAPON_DEFS[weapon.id];
        if (weapon.reloadingUntil > this.matchClock) {
            return;
        }
        if (weapon.ammoInMag >= def.magSize || weapon.reserveAmmo <= 0) {
            return;
        }
        weapon.reloadingUntil = this.matchClock + def.reloadTime;
    }
    currentWeapon(state) {
        if (state.inventory.selectedSlot === 1) {
            return state.inventory.slot1Weapon;
        }
        if (state.inventory.selectedSlot === 2) {
            return state.inventory.slot2Weapon;
        }
        return null;
    }
    handleFire(state) {
        if (state.inventory.selectedSlot >= 3) {
            this.tryStartHeal(state);
            return;
        }
        const weapon = this.currentWeapon(state);
        if (!weapon) {
            return;
        }
        const def = WEAPON_DEFS[weapon.id];
        if (weapon.reloadingUntil > this.matchClock) {
            return;
        }
        if (this.matchClock < weapon.nextFireTime) {
            return;
        }
        if (weapon.id === "knife") {
            if (state.stamina < def.staminaCost) {
                return;
            }
            state.stamina -= def.staminaCost;
            state.staminaRegenBlockedUntil = this.matchClock + STAMINA_REGEN_DELAY;
        }
        else {
            if (weapon.ammoInMag <= 0) {
                this.tryReload(state);
                return;
            }
            weapon.ammoInMag -= 1;
        }
        weapon.nextFireTime = this.matchClock + 1 / def.fireRate;
        for (let i = 0; i < def.pellets; i += 1) {
            const shotAngle = randomSpread(state.aimAngle, def.spreadDegrees, this.rng);
            const hit = this.raycastPlayerHit(state.id, state.x, state.y, shotAngle, def.range);
            if (!hit) {
                continue;
            }
            const damageAmount = withRarityDamage(def.damage, weapon.rarity);
            this.applyPlayerDamage(state.id, hit.targetId, damageAmount, weapon.id);
            if (def.knockback > 0) {
                const victim = this.players.get(hit.targetId);
                if (victim && victim.state.alive) {
                    const dir = normalize(victim.state.x - state.x, victim.state.y - state.y);
                    victim.state.x = clamp(victim.state.x + dir.x * def.knockback * 0.05, PLAYER_RADIUS, WORLD_SIZE - PLAYER_RADIUS);
                    victim.state.y = clamp(victim.state.y + dir.y * def.knockback * 0.05, PLAYER_RADIUS, WORLD_SIZE - PLAYER_RADIUS);
                }
            }
        }
    }
    raycastPlayerHit(shooterId, startX, startY, angle, range) {
        const endX = startX + Math.cos(angle) * range;
        const endY = startY + Math.sin(angle) * range;
        const blocked = OBSTACLES.some((o) => lineIntersectsAABB(startX, startY, endX, endY, o.x, o.y, o.w, o.h));
        if (blocked) {
            return null;
        }
        let nearest = null;
        for (const [id, candidate] of this.players) {
            if (id === shooterId || !candidate.state.alive) {
                continue;
            }
            const projection = ((candidate.state.x - startX) * (endX - startX) + (candidate.state.y - startY) * (endY - startY)) /
                Math.max(1e-4, range * range);
            if (projection < 0 || projection > 1) {
                continue;
            }
            const closestX = startX + (endX - startX) * projection;
            const closestY = startY + (endY - startY) * projection;
            const offAxis = distance(candidate.state.x, candidate.state.y, closestX, closestY);
            if (offAxis > PLAYER_RADIUS) {
                continue;
            }
            const shotDistance = distance(startX, startY, candidate.state.x, candidate.state.y);
            if (!nearest || shotDistance < nearest.distance) {
                nearest = { targetId: id, distance: shotDistance };
            }
        }
        return nearest;
    }
    applyPlayerDamage(attackerId, targetId, amount, weaponId) {
        const attacker = this.players.get(attackerId);
        const target = this.players.get(targetId);
        if (!target || !target.state.alive) {
            return;
        }
        this.interruptHeal(target.state);
        const result = resolveDamage(target.state.hp, target.state.shield, amount);
        target.state.shield = result.nextShield;
        target.state.hp = result.nextHp;
        if (attacker && attackerId !== targetId) {
            attacker.state.damageDealt += result.hpDamage + result.shieldDamage;
        }
        this.queuedEvents.push({
            kind: "hit",
            data: {
                attackerId,
                targetId,
                amount,
                shieldDamage: result.shieldDamage,
                hpDamage: result.hpDamage,
                weaponId
            }
        });
        if (result.eliminated) {
            target.state.alive = false;
            target.state.hp = 0;
            target.state.activeHeal = null;
            target.state.spectatingId = this.alivePlayers()[0]?.id ?? null;
            if (attacker && attackerId !== targetId) {
                attacker.state.kills += 1;
            }
            this.dropOnElimination(target.state);
            this.queuedEvents.push({
                kind: "eliminate",
                data: {
                    attackerId: attackerId === targetId ? null : attackerId,
                    victimId: targetId
                }
            });
            this.checkWinner();
        }
    }
    dropOnElimination(state) {
        const weapon = this.currentWeapon(state);
        if (weapon) {
            this.groundLoot.push({
                id: shortId("loot"),
                x: state.x + 10,
                y: state.y + 10,
                kind: "weapon",
                rarity: weapon.rarity,
                weaponId: weapon.id
            });
        }
        this.groundLoot.push({
            id: shortId("loot"),
            x: state.x - 8,
            y: state.y + 8,
            kind: "consumable",
            rarity: "common",
            consumableId: "bandage",
            quantity: 1
        });
    }
    handleInteraction(roomPlayer, input, dt) {
        const state = roomPlayer.state;
        if (!input.interact) {
            for (const chest of this.containers) {
                if (chest.openingPlayerId === state.id) {
                    chest.openingPlayerId = null;
                    chest.openingProgress = 0;
                }
            }
            return;
        }
        const nearbyLoot = this.closestGroundLoot(state.x, state.y, INTERACT_RANGE);
        if (nearbyLoot) {
            this.pickupLoot(state, nearbyLoot);
            return;
        }
        const chest = this.closestChest(state.x, state.y, INTERACT_RANGE);
        if (!chest || chest.opened) {
            return;
        }
        if (chest.openingPlayerId && chest.openingPlayerId !== state.id) {
            return;
        }
        chest.openingPlayerId = state.id;
        chest.openingProgress += dt;
        if (chest.openingProgress >= CHEST_OPEN_TIME) {
            chest.opened = true;
            chest.openingPlayerId = null;
            chest.openingProgress = 0;
            roomPlayer.openedChests += 1;
            const spawned = this.rollChestLoot(chest.x, chest.y, chest.poi);
            this.groundLoot.push(spawned);
            this.queuedEvents.push({
                kind: "lootOpen",
                data: { playerId: state.id, chestId: chest.id }
            });
        }
    }
    closestGroundLoot(x, y, range) {
        let best = null;
        let bestDistSq = range * range;
        for (const loot of this.groundLoot) {
            const dSq = distanceSquared(x, y, loot.x, loot.y);
            if (dSq <= bestDistSq) {
                best = loot;
                bestDistSq = dSq;
            }
        }
        return best;
    }
    closestChest(x, y, range) {
        let best = null;
        let bestDistSq = range * range;
        for (const chest of this.containers) {
            if (chest.opened) {
                continue;
            }
            const dSq = distanceSquared(x, y, chest.x, chest.y);
            if (dSq <= bestDistSq) {
                best = chest;
                bestDistSq = dSq;
            }
        }
        return best;
    }
    pickupLoot(state, loot) {
        let picked = false;
        if (loot.kind === "weapon" && loot.weaponId) {
            const newWeapon = {
                id: loot.weaponId,
                rarity: loot.rarity,
                ammoInMag: WEAPON_DEFS[loot.weaponId].magSize,
                reserveAmmo: WEAPON_DEFS[loot.weaponId].reserveAmmoOnPickup,
                reloadingUntil: 0,
                nextFireTime: 0
            };
            if (!state.inventory.slot1Weapon || state.inventory.slot1Weapon.id === "knife") {
                state.inventory.slot1Weapon = newWeapon;
                picked = true;
            }
            else if (!state.inventory.slot2Weapon) {
                state.inventory.slot2Weapon = newWeapon;
                picked = true;
            }
            else {
                state.inventory.slot2Weapon = newWeapon;
                picked = true;
            }
        }
        if (loot.kind === "consumable" && loot.consumableId) {
            const quantity = loot.quantity ?? 1;
            if (!state.inventory.slot3Consumable || state.inventory.slot3Consumable.id === loot.consumableId) {
                state.inventory.slot3Consumable = {
                    id: loot.consumableId,
                    quantity: (state.inventory.slot3Consumable?.quantity ?? 0) + quantity
                };
                picked = true;
            }
            else if (!state.inventory.slot4Consumable || state.inventory.slot4Consumable.id === loot.consumableId) {
                state.inventory.slot4Consumable = {
                    id: loot.consumableId,
                    quantity: (state.inventory.slot4Consumable?.quantity ?? 0) + quantity
                };
                picked = true;
            }
        }
        if (loot.kind === "utility" && loot.utilityId === "grenade") {
            const utility = state.inventory.utility;
            state.inventory.utility = {
                id: "grenade",
                quantity: (utility?.quantity ?? 0) + (loot.quantity ?? 1)
            };
            picked = true;
        }
        if (!picked) {
            return;
        }
        this.groundLoot = this.groundLoot.filter((l) => l.id !== loot.id);
        this.queuedEvents.push({
            kind: "pickup",
            data: { playerId: state.id, lootId: loot.id }
        });
    }
    rollChestLoot(x, y, poiName) {
        const kind = weightedPick(LOOT_KIND_WEIGHTS, this.rng);
        const rarity = this.pickRarityForPoi(poiName);
        if (kind === "weapon") {
            return {
                id: shortId("loot"),
                x,
                y,
                kind,
                rarity,
                weaponId: weightedPick(WEAPON_WEIGHTS, this.rng)
            };
        }
        if (kind === "consumable") {
            return {
                id: shortId("loot"),
                x,
                y,
                kind,
                rarity,
                consumableId: weightedPick(CONSUMABLE_WEIGHTS, this.rng),
                quantity: 1
            };
        }
        return {
            id: shortId("loot"),
            x,
            y,
            kind: "utility",
            rarity,
            utilityId: "grenade",
            quantity: 1
        };
    }
    pickRarityForPoi(poiName) {
        if (poiName === "Center Pit" || poiName === "Boiler Room") {
            const boosted = [
                { value: "common", weight: 30 },
                { value: "uncommon", weight: 25 },
                { value: "rare", weight: 22 },
                { value: "epic", weight: 16 },
                { value: "legendary", weight: 7 }
            ];
            return weightedPick(boosted, this.rng);
        }
        return weightedPick(RARITY_WEIGHTS, this.rng);
    }
    applyRingDamage(dt) {
        for (const player of this.players.values()) {
            if (!player.state.alive) {
                continue;
            }
            const d = distance(player.state.x, player.state.y, this.ring.centerX, this.ring.centerY);
            if (d <= this.ring.radius) {
                continue;
            }
            const damage = this.ring.damagePerSecond * dt;
            this.applyPlayerDamage(player.state.id, player.state.id, damage, "ring");
        }
    }
    tryStartHeal(state) {
        if (state.activeHeal) {
            return;
        }
        let slot = state.inventory.slot3Consumable;
        if (state.inventory.selectedSlot === 4) {
            slot = state.inventory.slot4Consumable;
        }
        if (!slot || slot.quantity < 0.5) {
            return;
        }
        const now = this.matchClock;
        const duration = slot.id === "medkit" || slot.id === "shield_pack" ? 4 : 2;
        state.activeHeal = {
            id: slot.id,
            startedAt: now,
            finishAt: now + duration
        };
    }
    resolveHeal(state, dt) {
        const heal = state.activeHeal;
        if (!heal) {
            return;
        }
        if (this.matchClock < heal.finishAt) {
            return;
        }
        const amountMap = {
            bandage: 25,
            medkit: 100,
            shield_cell: 25,
            shield_pack: 100
        };
        const amount = amountMap[heal.id];
        if (heal.id === "bandage" || heal.id === "medkit") {
            state.hp = clamp(state.hp + amount, 0, PLAYER_MAX_HP);
        }
        else {
            state.shield = clamp(state.shield + amount, 0, PLAYER_MAX_SHIELD);
        }
        this.consumeItem(state, heal.id, 1);
        state.activeHeal = null;
        void dt;
    }
    interruptHeal(state) {
        if (!state.activeHeal) {
            return;
        }
        this.consumeItem(state, state.activeHeal.id, 0.5);
        state.activeHeal = null;
    }
    consumeItem(state, id, amount) {
        const slots = [state.inventory.slot3Consumable, state.inventory.slot4Consumable];
        for (let i = 0; i < slots.length; i += 1) {
            const slot = slots[i];
            if (!slot || slot.id !== id) {
                continue;
            }
            const nextQty = Math.max(0, slot.quantity - amount);
            if (nextQty <= 0.001) {
                if (i === 0) {
                    state.inventory.slot3Consumable = null;
                }
                else {
                    state.inventory.slot4Consumable = null;
                }
            }
            else {
                if (i === 0) {
                    state.inventory.slot3Consumable = { ...slot, quantity: nextQty };
                }
                else {
                    state.inventory.slot4Consumable = { ...slot, quantity: nextQty };
                }
            }
            return;
        }
    }
    tryThrowGrenade(state) {
        const utility = state.inventory.utility;
        if (!utility || utility.quantity <= 0) {
            return;
        }
        const nextAllowed = this.grenadeCooldowns.get(state.id) ?? 0;
        if (this.matchClock < nextAllowed) {
            return;
        }
        utility.quantity -= 1;
        this.grenadeCooldowns.set(state.id, this.matchClock + 1.2);
        const blastX = state.x + Math.cos(state.aimAngle) * 120;
        const blastY = state.y + Math.sin(state.aimAngle) * 120;
        for (const [id, target] of this.players) {
            if (id === state.id || !target.state.alive) {
                continue;
            }
            const d = distance(target.state.x, target.state.y, blastX, blastY);
            if (d <= 90) {
                const falloff = 1 - d / 90;
                this.applyPlayerDamage(state.id, id, 40 * falloff, "grenade");
            }
        }
    }
    alivePlayers() {
        return [...this.players.values()].map((p) => p.state).filter((p) => p.alive);
    }
    checkWinner() {
        if (this.phase === "ENDED" || this.phase === "LOBBY") {
            return;
        }
        const alive = this.alivePlayers();
        if (alive.length > 1) {
            return;
        }
        this.finishMatch();
    }
    finishMatch() {
        const alive = this.alivePlayers();
        const winner = alive[0] ?? null;
        this.phase = "ENDED";
        this.phaseElapsed = 0;
        this.queuedEvents.push({
            kind: "winner",
            data: {
                winnerId: winner?.id ?? null,
                winnerName: winner?.name ?? "No winner"
            }
        });
        this.broadcastMatchState();
    }
    leaderboard() {
        return [...this.players.values()]
            .map((p) => ({
            id: p.state.id,
            name: p.state.name,
            kills: p.state.kills,
            damageDealt: Math.round(p.state.damageDealt),
            alive: p.state.alive,
            survivalTime: Math.round(p.state.survivalTime)
        }))
            .sort((a, b) => {
            if (a.alive !== b.alive) {
                return a.alive ? -1 : 1;
            }
            if (a.kills !== b.kills) {
                return b.kills - a.kills;
            }
            return b.damageDealt - a.damageDealt;
        });
    }
    sendSnapshots() {
        const events = this.queuedEvents;
        this.queuedEvents = [];
        const leaderboard = this.leaderboard();
        for (const roomPlayer of this.players.values()) {
            const perspective = this.resolvePerspective(roomPlayer.state);
            const playersVisible = [...this.players.values()]
                .map((p) => p.state)
                .filter((state) => {
                if (state.id === perspective.id) {
                    return false;
                }
                return distanceSquared(state.x, state.y, perspective.x, perspective.y) <= VIEW_RADIUS * VIEW_RADIUS;
            })
                .map(copyState);
            const visibleLoot = this.groundLoot
                .filter((loot) => distanceSquared(loot.x, loot.y, perspective.x, perspective.y) <= VIEW_RADIUS * VIEW_RADIUS)
                .map((loot) => ({ ...loot }));
            const visibleContainers = this.containers
                .filter((container) => distanceSquared(container.x, container.y, perspective.x, perspective.y) <= VIEW_RADIUS * VIEW_RADIUS)
                .map((container) => ({ ...container }));
            const payload = {
                type: "snapshot",
                tick: this.tickCounter,
                self: copyState(roomPlayer.state),
                players: playersVisible,
                loot: visibleLoot,
                containers: visibleContainers,
                ring: { ...this.ring },
                events,
                leaderboard
            };
            send(roomPlayer.ws, payload);
        }
    }
    resolvePerspective(state) {
        if (state.alive) {
            return state;
        }
        const spectating = state.spectatingId ? this.players.get(state.spectatingId)?.state : null;
        return spectating ?? state;
    }
    cycleSpectator(state, dir) {
        if (state.alive) {
            return;
        }
        const alive = this.alivePlayers();
        if (alive.length === 0) {
            state.spectatingId = null;
            return;
        }
        if (!state.spectatingId) {
            state.spectatingId = alive[0].id;
            return;
        }
        const index = alive.findIndex((p) => p.id === state.spectatingId);
        const next = (index + dir + alive.length) % alive.length;
        state.spectatingId = alive[next].id;
    }
    debugState() {
        const players = [...this.players.values()].map((p) => copyState(p.state));
        return {
            phase: this.phase,
            players,
            aliveCount: players.filter((p) => p.alive).length,
            ringRadius: this.ring.radius
        };
    }
}
