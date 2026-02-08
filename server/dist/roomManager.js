import { GameRoom } from "./room";
import { randomCode } from "./utils";
export class RoomManager {
    rooms = new Map();
    get(roomCode) {
        return this.rooms.get(roomCode.toUpperCase());
    }
    getOrCreate(roomCode) {
        if (roomCode) {
            const normalized = roomCode.toUpperCase();
            const existing = this.rooms.get(normalized);
            if (existing) {
                return existing;
            }
        }
        const code = roomCode?.toUpperCase() ?? this.createUniqueCode();
        const room = new GameRoom(code, {
            onEmpty: (c) => {
                this.rooms.delete(c);
            }
        });
        this.rooms.set(code, room);
        return room;
    }
    createUniqueCode() {
        let code = randomCode();
        while (this.rooms.has(code)) {
            code = randomCode();
        }
        return code;
    }
    join(roomCode, playerId, ws, name, color) {
        const room = this.getOrCreate(roomCode);
        const result = room.addPlayer(playerId, ws, name, color);
        return { room, hostId: result.hostId };
    }
    tick(dt) {
        for (const room of this.rooms.values()) {
            room.tick(dt);
        }
    }
}
