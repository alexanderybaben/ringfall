import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";
import { RoomManager } from "./roomManager";
function send(ws, payload) {
    if (ws.readyState === 1) {
        ws.send(JSON.stringify(payload));
    }
}
const PORT = Number(process.env.PORT ?? 8080);
const TICK_RATE = 30;
const TICK_MS = 1000 / TICK_RATE;
const roomManager = new RoomManager();
const sessions = new Map();
const server = createServer((req, res) => {
    if (req.url === "/health") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
        return;
    }
    res.writeHead(404);
    res.end();
});
const wss = new WebSocketServer({ server });
wss.on("connection", (ws) => {
    const session = {
        id: randomUUID().replace(/-/g, "").slice(0, 12),
        roomCode: null
    };
    sessions.set(ws, session);
    ws.on("message", (raw) => {
        let parsed;
        try {
            parsed = JSON.parse(raw.toString());
        }
        catch {
            send(ws, { type: "error", code: "BAD_JSON", message: "Invalid JSON" });
            return;
        }
        if (parsed.type === "join") {
            try {
                const roomCode = parsed.roomCode ?? roomManager.createUniqueCode();
                const { room, hostId } = roomManager.join(roomCode, session.id, ws, parsed.name.trim().slice(0, 18) || "Player", parsed.color.trim().slice(0, 12) || "#22c55e");
                session.roomCode = room.code;
                send(ws, {
                    type: "welcome",
                    playerId: session.id,
                    roomCode: room.code,
                    hostId
                });
            }
            catch (error) {
                send(ws, {
                    type: "error",
                    code: "JOIN_FAILED",
                    message: error instanceof Error ? error.message : "Unable to join"
                });
            }
            return;
        }
        if (!session.roomCode) {
            send(ws, {
                type: "error",
                code: "NOT_JOINED",
                message: "Join a room first"
            });
            return;
        }
        const room = roomManager.get(session.roomCode);
        if (!room) {
            send(ws, {
                type: "error",
                code: "ROOM_MISSING",
                message: "Room no longer exists"
            });
            return;
        }
        room.handleMessage(session.id, parsed);
    });
    ws.on("close", () => {
        const existing = sessions.get(ws);
        sessions.delete(ws);
        if (!existing?.roomCode) {
            return;
        }
        const room = roomManager.get(existing.roomCode);
        if (!room) {
            return;
        }
        room.removePlayer(existing.id);
    });
});
let previous = Date.now();
setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.1, (now - previous) / 1000);
    previous = now;
    roomManager.tick(dt);
}, TICK_MS);
server.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`Ringfall server listening on :${PORT}`);
});
