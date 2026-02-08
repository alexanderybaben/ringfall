import process from "node:process";

const url = process.env.WS_URL ?? "ws://localhost:8080";

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runClient(name, roomCode) {
  const ws = new WebSocket(url);
  let assignedRoom = roomCode;
  let playerId = null;

  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });

  ws.send(JSON.stringify({ type: "join", name, color: "#22c55e", roomCode: assignedRoom || undefined }));

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("welcome timeout")), 3000);
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data.toString());
      if (msg.type === "welcome") {
        clearTimeout(timeout);
        playerId = msg.playerId;
        assignedRoom = msg.roomCode;
        resolve();
      }
    });
  });

  return { ws, playerId, roomCode: assignedRoom };
}

async function main() {
  const host = await runClient("Host", process.env.ROOM_CODE ?? "");
  const guest = await runClient("Guest", host.roomCode);

  host.ws.send(JSON.stringify({ type: "startMatch" }));

  for (let i = 0; i < 60; i += 1) {
    host.ws.send(
      JSON.stringify({
        type: "input",
        seq: i,
        dt: 0.05,
        moveX: i % 2 === 0 ? 1 : 0,
        moveY: 0,
        aim: 0,
        fire: i % 8 === 0,
        alt: false,
        interact: false,
        dash: i % 15 === 0,
        slot: 1
      })
    );

    guest.ws.send(
      JSON.stringify({
        type: "input",
        seq: i,
        dt: 0.05,
        moveX: 0,
        moveY: i % 2 === 0 ? 1 : 0,
        aim: Math.PI,
        fire: i % 10 === 0,
        alt: false,
        interact: false,
        dash: i % 15 === 0,
        slot: 1
      })
    );

    await wait(50);
  }

  host.ws.close();
  guest.ws.close();
  console.log(`Integration flow completed in room ${host.roomCode}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
