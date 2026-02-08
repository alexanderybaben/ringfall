import process from "node:process";

const url = process.env.WS_URL ?? "ws://localhost:8080";
const clients = Number(process.env.CLIENTS ?? 12);
const durationMs = Number(process.env.DURATION_MS ?? 15000);

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomInput(seq) {
  const pick = () => Math.floor(Math.random() * 3) - 1;
  return {
    type: "input",
    seq,
    dt: 0.05,
    moveX: pick(),
    moveY: pick(),
    aim: Math.random() * Math.PI * 2,
    fire: Math.random() < 0.25,
    alt: Math.random() < 0.06,
    interact: Math.random() < 0.08,
    dash: Math.random() < 0.08,
    slot: (Math.floor(Math.random() * 4) + 1)
  };
}

async function createClient(index, roomCode) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });

  ws.send(
    JSON.stringify({
      type: "join",
      name: `Bot${index}`,
      color: "#22c55e",
      roomCode: roomCode || undefined
    })
  );

  const code = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("timeout waiting for welcome")), 4000);
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data.toString());
      if (msg.type === "welcome") {
        clearTimeout(timeout);
        resolve(msg.roomCode);
      }
    });
  });

  return { ws, roomCode: code };
}

async function main() {
  const sockets = [];
  let roomCode = "";

  for (let i = 0; i < clients; i += 1) {
    const created = await createClient(i, roomCode);
    roomCode = created.roomCode;
    sockets.push(created.ws);
  }

  sockets[0].send(JSON.stringify({ type: "startMatch" }));

  const start = Date.now();
  let seq = 0;
  while (Date.now() - start < durationMs) {
    for (const ws of sockets) {
      ws.send(JSON.stringify(randomInput(seq++)));
    }
    await wait(50);
  }

  for (const ws of sockets) {
    ws.close();
  }

  console.log(`Load burst completed: ${clients} clients for ${durationMs}ms in room ${roomCode}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
