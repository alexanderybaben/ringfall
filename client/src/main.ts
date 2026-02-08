import {
  Application,
  Color,
  Container,
  Graphics,
  Rectangle,
  Text
} from "pixi.js";
import {
  WORLD_SIZE,
  type ClientMessage,
  type GroundLootState,
  type InputMessage,
  type LobbyStateMessage,
  type MatchPhase,
  type OutboundEvent,
  type PlayerState,
  type RingState,
  type ServerMessage,
  type SnapshotMessage
} from "@ringfall/shared";

type Obstacle = { x: number; y: number; w: number; h: number };

const OBSTACLES: Obstacle[] = [
  { x: 220, y: 220, w: 150, h: 220 },
  { x: 810, y: 250, w: 220, h: 120 },
  { x: 1400, y: 250, w: 220, h: 140 },
  { x: 340, y: 860, w: 180, h: 220 },
  { x: 900, y: 820, w: 210, h: 210 },
  { x: 1460, y: 780, w: 210, h: 190 },
  { x: 300, y: 1420, w: 220, h: 200 },
  { x: 860, y: 1410, w: 260, h: 160 },
  { x: 1470, y: 1390, w: 240, h: 220 }
];

const POIS = [
  { name: "Library Ruins", x: 430, y: 420 },
  { name: "Gym Yard", x: 1490, y: 390 },
  { name: "Parking Lot", x: 980, y: 470 },
  { name: "Boiler Room", x: 1620, y: 1310 },
  { name: "Courtyard", x: 430, y: 1420 },
  { name: "Center Pit", x: 980, y: 980 },
  { name: "Lab Wing", x: 1280, y: 1620 },
  { name: "Dorm Blocks", x: 690, y: 1620 }
];

const lobbyPanel = document.getElementById("lobby-panel") as HTMLDivElement;
const nameInput = document.getElementById("name-input") as HTMLInputElement;
const colorInput = document.getElementById("color-input") as HTMLInputElement;
const roomInput = document.getElementById("room-input") as HTMLInputElement;
const joinBtn = document.getElementById("join-btn") as HTMLButtonElement;
const readyBtn = document.getElementById("ready-btn") as HTMLButtonElement;
const startBtn = document.getElementById("start-btn") as HTMLButtonElement;
const roomLabel = document.getElementById("room-label") as HTMLDivElement;
const lobbyList = document.getElementById("lobby-list") as HTMLDivElement;

const hud = document.getElementById("hud") as HTMLDivElement;
const eventFeed = document.getElementById("event-feed") as HTMLDivElement;
const winnerBanner = document.getElementById("winner-banner") as HTMLDivElement;

const app = new Application();
await app.init({
  resizeTo: window,
  antialias: true,
  backgroundColor: new Color("#05160d")
});
document.body.appendChild(app.canvas);

const world = new Container();
app.stage.addChild(world);

const mapLayer = new Graphics();
const dynamicLayer = new Graphics();
const markerLayer = new Container();

world.addChild(mapLayer);
world.addChild(dynamicLayer);
world.addChild(markerLayer);

const miniMap = new Graphics();
app.stage.addChild(miniMap);

const keys = new Set<string>();
let mouseX = 0;
let mouseY = 0;
let leftMouse = false;
let rightMouse = false;
let selectedSlot: 1 | 2 | 3 | 4 = 1;

let socket: WebSocket | null = null;
let selfId: string | null = null;
let hostId: string | null = null;
let roomCode: string | null = null;
let lobbyState: LobbyStateMessage | null = null;

let phase: MatchPhase = "LOBBY";
let selfState: PlayerState | null = null;
let remotePlayers: PlayerState[] = [];
let groundLoot: GroundLootState[] = [];
let containers: SnapshotMessage["containers"] = [];
let ring: RingState | null = null;
let leaderboard: SnapshotMessage["leaderboard"] = [];

let latestTick = 0;
let eventsLog: string[] = [];
let winnerText = "";

let inputAccumulator = 0;
let inputSeq = 0;
let lastSentInput = "";

const entitySmoothing = new Map<string, { x: number; y: number }>();

function wsUrl(): string {
  const custom = import.meta.env.VITE_WS_URL as string | undefined;
  if (custom) {
    return custom;
  }
  const proto = window.location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${window.location.hostname}:8080`;
}

function sendMessage(msg: ClientMessage): void {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    return;
  }
  socket.send(JSON.stringify(msg));
}

function connectAndJoin(): void {
  const name = nameInput.value.trim() || "Player";
  const color = colorInput.value || "#22c55e";
  const typedRoom = roomInput.value.trim().toUpperCase();

  if (socket && socket.readyState === WebSocket.OPEN) {
    sendMessage({ type: "join", name, color, roomCode: typedRoom || undefined });
    return;
  }

  socket = new WebSocket(wsUrl());

  socket.addEventListener("open", () => {
    sendMessage({ type: "join", name, color, roomCode: typedRoom || undefined });
  });

  socket.addEventListener("message", (event) => {
    const payload = JSON.parse(event.data as string) as ServerMessage;
    onServerMessage(payload);
  });

  socket.addEventListener("close", () => {
    eventsLog.unshift("Disconnected from server");
    eventsLog = eventsLog.slice(0, 8);
    renderEventFeed();
  });
}

function onServerMessage(message: ServerMessage): void {
  switch (message.type) {
    case "welcome":
      selfId = message.playerId;
      hostId = message.hostId;
      roomCode = message.roomCode;
      roomLabel.textContent = `Room: ${roomCode}`;
      readyBtn.disabled = false;
      break;
    case "lobbyState":
      lobbyState = message;
      hostId = message.hostId;
      renderLobbyPlayers();
      if (!selfId) {
        startBtn.disabled = true;
      } else {
        startBtn.disabled = !(hostId === selfId && message.canStart);
      }
      break;
    case "matchState":
      phase = message.phase;
      if (phase === "LOBBY") {
        showLobby(true);
        winnerText = "";
      } else {
        showLobby(false);
      }
      break;
    case "snapshot":
      consumeSnapshot(message);
      break;
    case "event":
      pushEvent(`${message.kind}`);
      break;
    case "error":
      pushEvent(`Error: ${message.message}`);
      break;
    case "pong":
      break;
    default:
      break;
  }
}

function consumeSnapshot(snapshot: SnapshotMessage): void {
  latestTick = snapshot.tick;
  selfState = snapshot.self;
  remotePlayers = snapshot.players;
  groundLoot = snapshot.loot;
  containers = snapshot.containers;
  ring = snapshot.ring;
  leaderboard = snapshot.leaderboard;

  for (const player of [snapshot.self, ...snapshot.players]) {
    const point = entitySmoothing.get(player.id);
    if (!point) {
      entitySmoothing.set(player.id, { x: player.x, y: player.y });
    }
  }

  if (snapshot.events.length > 0) {
    for (const event of snapshot.events) {
      handleEventText(event);
    }
  }

  renderHud();
}

function handleEventText(event: OutboundEvent): void {
  switch (event.kind) {
    case "hit":
      if (event.data.targetId === selfId) {
        pushEvent(`Hit for ${Math.round(event.data.amount)} damage`);
      }
      break;
    case "lootOpen":
      pushEvent(`Chest opened`);
      break;
    case "pickup":
      if (event.data.playerId === selfId) {
        pushEvent(`Picked up item`);
      }
      break;
    case "eliminate":
      pushEvent(`Elimination`);
      break;
    case "ringWarn":
      pushEvent(`Ring closes in ${event.data.seconds}s`);
      break;
    case "winner":
      winnerText = `Winner: ${event.data.winnerName}`;
      showWinnerBanner(true);
      break;
    default:
      break;
  }
}

function pushEvent(text: string): void {
  eventsLog.unshift(text);
  eventsLog = eventsLog.slice(0, 8);
  renderEventFeed();
}

function showLobby(show: boolean): void {
  lobbyPanel.classList.toggle("hidden", !show);
  hud.classList.toggle("hidden", show);
  eventFeed.classList.toggle("hidden", show);
}

function showWinnerBanner(show: boolean): void {
  winnerBanner.classList.toggle("hidden", !show);
  if (show) {
    const table = leaderboard
      .map((entry) => `${entry.name}: K ${entry.kills} / Dmg ${entry.damageDealt} / Time ${entry.survivalTime}s`)
      .join("<br>");
    winnerBanner.innerHTML = `<h2>${winnerText}</h2><p>${table}</p><p>Returning to lobby soon...</p>`;
  } else {
    winnerBanner.innerHTML = "";
  }
}

function renderLobbyPlayers(): void {
  if (!lobbyState) {
    lobbyList.innerHTML = "";
    return;
  }

  lobbyList.innerHTML = lobbyState.players
    .map((p) => `<div><span style=\"color:${p.color}\">●</span> ${p.name} ${p.id === hostId ? "(Host)" : ""}</div>`)
    .join("");
}

function renderEventFeed(): void {
  eventFeed.innerHTML = `<strong>Events</strong><br>${eventsLog.join("<br>")}`;
}

function renderHud(): void {
  if (!selfState) {
    return;
  }

  const hp = Math.round(selfState.hp);
  const shield = Math.round(selfState.shield);
  const stamina = Math.round(selfState.stamina);

  const selectedText = `Slot ${selfState.inventory.selectedSlot}`;

  hud.innerHTML = [
    `<strong>Phase:</strong> ${phase}`,
    `<strong>Room:</strong> ${roomCode ?? "-"}`,
    `<strong>HP:</strong> ${hp} | <strong>Shield:</strong> ${shield} | <strong>Stamina:</strong> ${stamina}`,
    `<strong>${selectedText}</strong>`,
    `<strong>K/Dmg:</strong> ${selfState.kills}/${Math.round(selfState.damageDealt)}`,
    `<strong>Alive:</strong> ${leaderboard.filter((p) => p.alive).length}`,
    `<strong>Tick:</strong> ${latestTick}`
  ].join("<br>");

  if (phase !== "ENDED") {
    showWinnerBanner(false);
  }
}

function mapColorForRarity(rarity: string): number {
  switch (rarity) {
    case "common":
      return 0xb4bdcc;
    case "uncommon":
      return 0x4ade80;
    case "rare":
      return 0x3b82f6;
    case "epic":
      return 0xe879f9;
    case "legendary":
      return 0xfacc15;
    default:
      return 0xffffff;
  }
}

function drawStaticMap(): void {
  mapLayer.clear();

  mapLayer.rect(0, 0, WORLD_SIZE, WORLD_SIZE).fill(0x113d2a);

  for (let x = 0; x <= WORLD_SIZE; x += 100) {
    mapLayer.moveTo(x, 0).lineTo(x, WORLD_SIZE).stroke({ color: 0x1a5036, alpha: 0.35, width: 1 });
  }
  for (let y = 0; y <= WORLD_SIZE; y += 100) {
    mapLayer.moveTo(0, y).lineTo(WORLD_SIZE, y).stroke({ color: 0x1a5036, alpha: 0.35, width: 1 });
  }

  mapLayer.rect(760, 760, 480, 480).fill({ color: 0x6b4c1e, alpha: 0.25 });

  for (const poi of POIS) {
    mapLayer.circle(poi.x, poi.y, 20).fill({ color: 0x224b92, alpha: 0.5 });
    const label = new Text({
      text: poi.name,
      style: {
        fill: "#d5e7ff",
        fontSize: 12,
        fontFamily: "Trebuchet MS"
      }
    });
    label.x = poi.x - label.width / 2;
    label.y = poi.y - 34;
    markerLayer.addChild(label);
  }

  for (const obstacle of OBSTACLES) {
    mapLayer.rect(obstacle.x, obstacle.y, obstacle.w, obstacle.h).fill(0x31363f);
  }
}

drawStaticMap();

function updateWorldView(dt: number): void {
  if (!selfState) {
    return;
  }
  const self = selfState;

  const allPlayers = [self, ...remotePlayers];
  for (const player of allPlayers) {
    const smooth = entitySmoothing.get(player.id) ?? { x: player.x, y: player.y };
    smooth.x += (player.x - smooth.x) * Math.min(1, dt * 14);
    smooth.y += (player.y - smooth.y) * Math.min(1, dt * 14);
    entitySmoothing.set(player.id, smooth);
  }

  const perspective = self.alive ? self : remotePlayers.find((p) => p.id === self.spectatingId) ?? self;

  world.x = app.screen.width * 0.5 - perspective.x;
  world.y = app.screen.height * 0.5 - perspective.y;

  world.x = Math.min(0, Math.max(app.screen.width - WORLD_SIZE, world.x));
  world.y = Math.min(0, Math.max(app.screen.height - WORLD_SIZE, world.y));

  dynamicLayer.clear();

  if (ring) {
    dynamicLayer.circle(ring.centerX, ring.centerY, ring.radius).stroke({ color: 0x9bfca5, width: 3, alpha: 0.9 });
    dynamicLayer
      .circle(ring.centerX, ring.centerY, ring.radius + 12)
      .stroke({ color: ring.suddenDeath ? 0xff3b3b : 0xffbf69, width: 2, alpha: 0.35 });
  }

  for (const chest of containers) {
    if (chest.opened) {
      continue;
    }
    dynamicLayer.rect(chest.x - 9, chest.y - 9, 18, 18).fill(0x9f783f);
    if (chest.openingPlayerId) {
      dynamicLayer
        .arc(chest.x, chest.y, 14, -Math.PI / 2, -Math.PI / 2 + chest.openingProgress * 4)
        .stroke({ color: 0x8fd3ff, width: 2 });
    }
  }

  for (const loot of groundLoot) {
    dynamicLayer.rect(loot.x - 6, loot.y - 6, 12, 12).fill(mapColorForRarity(loot.rarity));
  }

  for (const player of allPlayers) {
    const smooth = entitySmoothing.get(player.id) ?? { x: player.x, y: player.y };
    const isSelf = player.id === self.id;
    const baseColor = isSelf ? 0x37d58d : parseInt(player.color.replace("#", ""), 16);

    dynamicLayer.circle(smooth.x, smooth.y, 16).fill({ color: baseColor, alpha: player.alive ? 0.95 : 0.25 });

    const aimX = smooth.x + Math.cos(player.aimAngle) * 22;
    const aimY = smooth.y + Math.sin(player.aimAngle) * 22;
    dynamicLayer.moveTo(smooth.x, smooth.y).lineTo(aimX, aimY).stroke({ color: 0xffffff, width: 2, alpha: 0.8 });

    const hpRatio = Math.max(0, player.hp / 100);
    dynamicLayer.rect(smooth.x - 16, smooth.y - 26, 32, 4).fill(0x2a2a2a);
    dynamicLayer.rect(smooth.x - 16, smooth.y - 26, 32 * hpRatio, 4).fill(0x37d58d);
  }

  drawMinimap();
}

function drawMinimap(): void {
  miniMap.clear();
  const size = 164;
  const pad = 16;
  const x = app.screen.width - size - pad;
  const y = app.screen.height - size - pad;

  miniMap.roundRect(x, y, size, size, 12).fill({ color: 0x06111d, alpha: 0.65 });
  miniMap.roundRect(x, y, size, size, 12).stroke({ color: 0x9ac4ff, alpha: 0.3, width: 1 });

  if (ring) {
    const scale = size / WORLD_SIZE;
    miniMap
      .circle(x + ring.centerX * scale, y + ring.centerY * scale, ring.radius * scale)
      .stroke({ color: 0xffc85e, width: 2, alpha: 0.7 });
  }

  if (selfState) {
    const scale = size / WORLD_SIZE;
    miniMap.circle(x + selfState.x * scale, y + selfState.y * scale, 3).fill(0x3be293);

    for (const p of remotePlayers) {
      miniMap.circle(x + p.x * scale, y + p.y * scale, 2.5).fill(p.alive ? 0xffa9a9 : 0x6f7684);
    }
  }
}

function buildInput(dt: number): InputMessage {
  const up = keys.has("KeyW") || keys.has("ArrowUp");
  const down = keys.has("KeyS") || keys.has("ArrowDown");
  const left = keys.has("KeyA") || keys.has("ArrowLeft");
  const right = keys.has("KeyD") || keys.has("ArrowRight");

  const moveX = (right ? 1 : 0) - (left ? 1 : 0);
  const moveY = (down ? 1 : 0) - (up ? 1 : 0);

  let aim = 0;
  if (selfState) {
    const worldMouseX = mouseX - world.x;
    const worldMouseY = mouseY - world.y;
    aim = Math.atan2(worldMouseY - selfState.y, worldMouseX - selfState.x);
  }

  const moveXClamped = Math.max(-1, Math.min(1, moveX)) as -1 | 0 | 1;
  const moveYClamped = Math.max(-1, Math.min(1, moveY)) as -1 | 0 | 1;

  return {
    type: "input",
    seq: ++inputSeq,
    dt,
    moveX: moveXClamped,
    moveY: moveYClamped,
    aim,
    fire: leftMouse,
    alt: rightMouse,
    interact: keys.has("KeyE"),
    dash: keys.has("Space"),
    slot: selectedSlot
  };
}

function step(dt: number): void {
  if (!socket || socket.readyState !== WebSocket.OPEN || !selfId) {
    updateWorldView(dt);
    return;
  }

  inputAccumulator += dt;
  const sendInterval = 1 / 20;

  while (inputAccumulator >= sendInterval) {
    inputAccumulator -= sendInterval;
    const input = buildInput(sendInterval);
    const serialized = JSON.stringify(input);
    if (serialized !== lastSentInput || input.fire || input.alt || input.interact || input.dash) {
      sendMessage(input);
      lastSentInput = serialized;
    }
  }

  updateWorldView(dt);
}

app.ticker.add((ticker) => {
  step(ticker.deltaMS / 1000);
});

window.addEventListener("keydown", (event) => {
  keys.add(event.code);

  if (event.code === "Digit1") {
    selectedSlot = 1;
  }
  if (event.code === "Digit2") {
    selectedSlot = 2;
  }
  if (event.code === "Digit3") {
    selectedSlot = 3;
  }
  if (event.code === "Digit4") {
    selectedSlot = 4;
  }

  if (event.code === "BracketLeft") {
    sendMessage({ type: "spectateNext", dir: -1 });
  }
  if (event.code === "BracketRight") {
    sendMessage({ type: "spectateNext", dir: 1 });
  }

  if (event.code === "KeyF") {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => undefined);
    } else {
      document.exitFullscreen().catch(() => undefined);
    }
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

app.canvas.addEventListener("mousemove", (event) => {
  mouseX = event.clientX;
  mouseY = event.clientY;
});

app.canvas.addEventListener("mousedown", (event) => {
  if (event.button === 0) {
    leftMouse = true;
  }
  if (event.button === 2) {
    rightMouse = true;
  }
});

app.canvas.addEventListener("mouseup", (event) => {
  if (event.button === 0) {
    leftMouse = false;
  }
  if (event.button === 2) {
    rightMouse = false;
  }
});

app.canvas.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

joinBtn.addEventListener("click", () => {
  connectAndJoin();
});

readyBtn.addEventListener("click", () => {
  sendMessage({ type: "ready" });
});

startBtn.addEventListener("click", () => {
  sendMessage({ type: "startMatch" });
});

function renderGameToText(): string {
  return JSON.stringify({
    coordinateSystem: "origin: top-left, +x right, +y down",
    roomCode,
    phase,
    tick: latestTick,
    self: selfState
      ? {
          id: selfState.id,
          x: Math.round(selfState.x),
          y: Math.round(selfState.y),
          hp: Math.round(selfState.hp),
          shield: Math.round(selfState.shield),
          stamina: Math.round(selfState.stamina),
          alive: selfState.alive,
          selectedSlot: selfState.inventory.selectedSlot,
          spectatingId: selfState.spectatingId
        }
      : null,
    visiblePlayers: remotePlayers.map((p) => ({ id: p.id, x: Math.round(p.x), y: Math.round(p.y), alive: p.alive })),
    visibleLoot: groundLoot.map((l) => ({ id: l.id, kind: l.kind, rarity: l.rarity, x: Math.round(l.x), y: Math.round(l.y) })),
    visibleContainers: containers.filter((c) => !c.opened).length,
    ring: ring
      ? {
          centerX: Math.round(ring.centerX),
          centerY: Math.round(ring.centerY),
          radius: Math.round(ring.radius),
          stageIndex: ring.stageIndex,
          suddenDeath: ring.suddenDeath
        }
      : null,
    leaderboard,
    recentEvents: eventsLog
  });
}

window.render_game_to_text = renderGameToText;
window.advanceTime = (ms: number) => {
  const steps = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < steps; i += 1) {
    step(1 / 60);
  }
};

showLobby(true);
renderEventFeed();
