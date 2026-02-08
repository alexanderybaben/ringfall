import { randomUUID } from "node:crypto";
export function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}
export function distanceSquared(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
}
export function distance(ax, ay, bx, by) {
    return Math.sqrt(distanceSquared(ax, ay, bx, by));
}
export function normalize(x, y) {
    const mag = Math.hypot(x, y);
    if (mag < 1e-6) {
        return { x: 0, y: 0 };
    }
    return { x: x / mag, y: y / mag };
}
export function randomCode() {
    return randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
}
export function shortId(prefix) {
    return `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 10)}`;
}
export function toRadians(degrees) {
    return (degrees * Math.PI) / 180;
}
export function randomSpread(angle, spreadDegrees, rng) {
    if (spreadDegrees <= 0) {
        return angle;
    }
    const spread = (rng() * 2 - 1) * toRadians(spreadDegrees);
    return angle + spread;
}
export function lineIntersectsAABB(x1, y1, x2, y2, rx, ry, rw, rh) {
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
