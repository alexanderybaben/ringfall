import { randomUUID } from "node:crypto";

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function distanceSquared(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function distance(ax: number, ay: number, bx: number, by: number): number {
  return Math.sqrt(distanceSquared(ax, ay, bx, by));
}

export function normalize(x: number, y: number): { x: number; y: number } {
  const mag = Math.hypot(x, y);
  if (mag < 1e-6) {
    return { x: 0, y: 0 };
  }
  return { x: x / mag, y: y / mag };
}

export function randomCode(): string {
  return randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
}

export function shortId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 10)}`;
}

export function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function randomSpread(angle: number, spreadDegrees: number, rng: () => number): number {
  if (spreadDegrees <= 0) {
    return angle;
  }
  const spread = (rng() * 2 - 1) * toRadians(spreadDegrees);
  return angle + spread;
}

export function lineIntersectsAABB(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);

  if (maxX < rx || minX > rx + rw || maxY < ry || minY > ry + rh) {
    return false;
  }

  const steps = 12;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    if (x >= rx && x <= rx + rw && y >= ry && y <= ry + rh) {
      return true;
    }
  }
  return false;
}
