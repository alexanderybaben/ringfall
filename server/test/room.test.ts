import { describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { GameRoom } from "../src/room";

function fakeSocket(): WebSocket {
  return {
    OPEN: 1,
    readyState: 1,
    send: () => undefined
  } as unknown as WebSocket;
}

describe("GameRoom", () => {
  it("transitions from lobby to drop to running", () => {
    const room = new GameRoom("ABC123", { onEmpty: () => undefined }, () => 0.5);

    room.addPlayer("p1", fakeSocket(), "A", "#fff");
    room.addPlayer("p2", fakeSocket(), "B", "#fff");

    room.handleMessage("p1", { type: "startMatch" });
    expect(room.debugState().phase).toBe("DROP");

    for (let i = 0; i < 80; i += 1) {
      room.tick(0.1);
    }

    expect(room.debugState().phase).toBe("RUNNING");
  });

  it("applies dash stamina cost", () => {
    const room = new GameRoom("ABC123", { onEmpty: () => undefined }, () => 0.5);

    room.addPlayer("p1", fakeSocket(), "A", "#fff");
    room.addPlayer("p2", fakeSocket(), "B", "#fff");
    room.handleMessage("p1", { type: "startMatch" });

    for (let i = 0; i < 80; i += 1) {
      room.tick(0.1);
    }

    const before = room.debugState().players.find((p) => p.id === "p1");
    expect(before).toBeTruthy();

    room.handleMessage("p1", {
      type: "input",
      seq: 1,
      dt: 0.05,
      moveX: 1,
      moveY: 0,
      aim: 0,
      fire: false,
      alt: false,
      interact: false,
      dash: true,
      slot: 1
    });

    room.tick(0.05);

    const after = room.debugState().players.find((p) => p.id === "p1");
    expect(after).toBeTruthy();
    expect(after!.stamina).toBeLessThan(before!.stamina);
  });
});
