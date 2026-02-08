import type { WebSocket } from "ws";
import { GameRoom } from "./room";
import { randomCode } from "./utils";

export class RoomManager {
  private readonly rooms = new Map<string, GameRoom>();

  get(roomCode: string): GameRoom | undefined {
    return this.rooms.get(roomCode.toUpperCase());
  }

  getOrCreate(roomCode?: string): GameRoom {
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

  createUniqueCode(): string {
    let code = randomCode();
    while (this.rooms.has(code)) {
      code = randomCode();
    }
    return code;
  }

  join(roomCode: string, playerId: string, ws: WebSocket, name: string, color: string): { room: GameRoom; hostId: string } {
    const room = this.getOrCreate(roomCode);
    const result = room.addPlayer(playerId, ws, name, color);
    return { room, hostId: result.hostId };
  }

  tick(dt: number): void {
    for (const room of this.rooms.values()) {
      room.tick(dt);
    }
  }
}
