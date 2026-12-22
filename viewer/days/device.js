// What this screen can carry: small is a phone or tablet. quality is lowered step by step by main.js when frames come late.
export const small = matchMedia("(pointer: coarse)").matches || Math.min(screen.width, screen.height) < 820;
export const quality = { near: small ? 0.55 : 1, crowd: small ? 0.6 : 1, shadow: small ? 1024 : 2048, sharpest: small ? 1.35 : 1.75 };
export function easier() {
  if (quality.crowd <= 0.35) return false;
  quality.near *= 0.7;
  quality.crowd = Math.max(0.35, quality.crowd - 0.2);
  return true;
}
