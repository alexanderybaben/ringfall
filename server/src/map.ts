import type { LootContainerState } from "@ringfall/shared";
import { shortId } from "./utils";

export type Poi = {
  name: string;
  x: number;
  y: number;
  lootBias: "meds" | "ranged" | "balanced" | "rare";
};

export type Obstacle = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

export const POIS: Poi[] = [
  { name: "Library Ruins", x: 430, y: 420, lootBias: "meds" },
  { name: "Gym Yard", x: 1490, y: 390, lootBias: "ranged" },
  { name: "Parking Lot", x: 980, y: 470, lootBias: "balanced" },
  { name: "Boiler Room", x: 1620, y: 1310, lootBias: "rare" },
  { name: "Courtyard", x: 430, y: 1420, lootBias: "balanced" },
  { name: "Center Pit", x: 980, y: 980, lootBias: "rare" },
  { name: "Lab Wing", x: 1280, y: 1620, lootBias: "ranged" },
  { name: "Dorm Blocks", x: 690, y: 1620, lootBias: "meds" }
];

export const OBSTACLES: Obstacle[] = [
  { id: "o1", x: 220, y: 220, w: 150, h: 220 },
  { id: "o2", x: 810, y: 250, w: 220, h: 120 },
  { id: "o3", x: 1400, y: 250, w: 220, h: 140 },
  { id: "o4", x: 340, y: 860, w: 180, h: 220 },
  { id: "o5", x: 900, y: 820, w: 210, h: 210 },
  { id: "o6", x: 1460, y: 780, w: 210, h: 190 },
  { id: "o7", x: 300, y: 1420, w: 220, h: 200 },
  { id: "o8", x: 860, y: 1410, w: 260, h: 160 },
  { id: "o9", x: 1470, y: 1390, w: 240, h: 220 }
];

export function generateLootContainers(): LootContainerState[] {
  const containers: LootContainerState[] = [];

  for (const poi of POIS) {
    for (let i = 0; i < 4; i += 1) {
      const angle = (Math.PI * 2 * i) / 4;
      const radius = 65 + i * 10;
      containers.push({
        id: shortId("chest"),
        x: poi.x + Math.cos(angle) * radius,
        y: poi.y + Math.sin(angle) * radius,
        opened: false,
        openingPlayerId: null,
        openingProgress: 0,
        poi: poi.name
      });
    }
  }

  return containers;
}
