// The island sea: sky, sun path on water, scrolling hill panorama, lit villages,
// mail-rings with beacons, and the runway island. All canvas vector art, one palette
// per route so dawn, storm and night read as the same world at different hours.

import { clamp, lerp } from "./missions.js";

export const W = 1280, H = 720, HORIZON = 430;

// Panorama features are placed by bearing; heading scrolls them past.
const ISLANDS = Array.from({ length: 14 }, (_, i) => ({
  bearing: (i * 360 / 14 + (i * 37) % 19) % 360,
  w: 120 + (i * 53) % 190, h: 26 + (i * 29) % 54,
  lights: 3 + (i * 7) % 8, lighthouse: i % 5 === 2,
}));
const CLOUDS = Array.from({ length: 12 }, (_, i) => ({
  bearing: (i * 47) % 360, y: 36 + (i * 61) % 190, s: 0.42 + ((i * 31) % 10) / 14, drift: (i % 5) - 2,
}));
const STARS = Array.from({ length: 130 }, (_, i) => ({
  x: (i * 173) % W, y: (i * 97) % 340, r: 0.6 + ((i * 13) % 10) / 8, tw: i * 0.7,
}));

function bearingX(bearing, heading, spread = 3.4) {
  let d = ((bearing - heading + 540) % 360) - 180;
  return W / 2 + d * spread;
}

export function drawSky(ctx, route, heading, time, pitchPx) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 60);
  g.addColorStop(0, route.sky[0]); g.addColorStop(0.45, route.sky[1]);
  g.addColorStop(0.78, route.sky[2]); g.addColorStop(1, route.sky[3]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON + 60 + pitchPx);
  if (route.night > 0.1) {
    ctx.save(); ctx.globalAlpha = route.night;
    for (const s of STARS) {
      ctx.globalAlpha = route.night * (0.45 + 0.4 * Math.sin(time * 2 + s.tw));
      ctx.fillStyle = "#eaf0ff"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  // Sun / moon with halo, fixed to its bearing so turns swing it across the sky.
  const sx = bearingX(route.sunBearing, heading, 3.1), sy = HORIZON * route.sunY + pitchPx * 0.4;
  if (sx > -160 && sx < W + 160) {
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 190);
    halo.addColorStop(0, route.sun); halo.addColorStop(0.18, route.sun + "aa"); halo.addColorStop(1, route.sun + "00");
    ctx.fillStyle = halo; ctx.fillRect(sx - 200, sy - 200, 400, 400);
    ctx.fillStyle = route.sun; ctx.beginPath(); ctx.arc(sx, sy, route.night > 0.6 ? 30 : 38, 0, 7); ctx.fill();
    if (route.night > 0.6) { ctx.fillStyle = route.sky[1]; ctx.beginPath(); ctx.arc(sx + 16, sy - 8, 26, 0, 7); ctx.fill(); }
  }
  // Clouds drift with heading and time.
  for (const c of CLOUDS) {
    const x = bearingX(c.bearing + time * c.drift * 0.14, heading, 3.0);
    if (x < -220 || x > W + 220) continue;
    const y = c.y + pitchPx * 0.55, s = c.s;
    const shade = route.night > 0.6 ? "rgba(26,38,70,.8)" : route.night > 0.1 ? "rgba(70,84,108,.85)" : "rgba(214,178,160,.75)";
    const lit = route.night > 0.6 ? "rgba(52,70,116,.85)" : route.night > 0.1 ? "rgba(110,124,150,.9)" : "rgba(255,246,230,.92)";
    for (const [dx, dy, r] of [[0, 6, 46], [-44, 13, 32], [46, 14, 34]]) {
      ctx.fillStyle = shade; ctx.beginPath(); ctx.ellipse(x + dx * s, y + dy * s, r * s * 1.55, r * s * 0.5, 0, 0, 7); ctx.fill();
    }
    for (const [dx, dy, r] of [[0, 0, 46], [-44, 8, 32], [46, 9, 34], [-16, -14, 30], [22, -12, 28]]) {
      ctx.fillStyle = lit; ctx.beginPath(); ctx.ellipse(x + dx * s, y + dy * s, r * s * 1.5, r * s * 0.52, 0, 0, 7); ctx.fill();
    }
  }
}

export function drawSea(ctx, route, heading, time, pitchPx, speedKt) {
  const top = HORIZON + pitchPx;
  const g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, route.sea[0]); g.addColorStop(1, route.sea[1]);
  ctx.fillStyle = g; ctx.fillRect(0, top, W, H - top);
  // Sun path glitter.
  const sx = bearingX(route.sunBearing, heading, 3.1);
  if (sx > -200 && sx < W + 200) {
    for (let i = 0; i < 46; i++) {
      const yy = top + 6 + i * 6.4, spread = 26 + i * 3.4;
      const off = Math.sin(i * 12.9 + time * 2.4) * spread * 0.55;
      ctx.fillStyle = route.sun + (i % 3 ? "55" : "88");
      ctx.fillRect(sx + off - spread / 3, yy, spread * 0.66, 2.2);
    }
  }
  // Wave streaks rushing past sell the speed.
  ctx.strokeStyle = "rgba(220,240,255,.20)"; ctx.lineWidth = 2;
  for (let i = 0; i < 34; i++) {
    const yy = top + ((i * 67 + time * speedKt * 2.6) % Math.max(40, H - top));
    const xx = (i * 211 + Math.sin(i * 7) * 60) % W, len = 26 + (yy - top) * 0.35;
    ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + len, yy); ctx.stroke();
  }
}

export function drawIslands(ctx, route, heading, time, pitchPx) {
  const base = HORIZON + pitchPx;
  // Far hill ridge.
  ctx.fillStyle = route.hillsFar; ctx.beginPath(); ctx.moveTo(0, base);
  for (let x = 0; x <= W; x += 32) {
    const b = heading + (x - W / 2) / 3.4;
    ctx.lineTo(x, base - 34 - 30 * Math.abs(Math.sin(b * 0.055)) - 16 * Math.sin(b * 0.21));
  }
  ctx.lineTo(W, base); ctx.closePath(); ctx.fill();
  for (const isl of ISLANDS) {
    const x = bearingX(isl.bearing, heading);
    if (x < -320 || x > W + 320) continue;
    ctx.fillStyle = route.hills; ctx.beginPath();
    ctx.moveTo(x - isl.w, base + 4);
    ctx.quadraticCurveTo(x - isl.w * 0.4, base - isl.h, x, base - isl.h * 0.92);
    ctx.quadraticCurveTo(x + isl.w * 0.45, base - isl.h * 0.8, x + isl.w, base + 4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,220,170,.35)"; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(x - isl.w, base + 2);
    ctx.quadraticCurveTo(x - isl.w * 0.4, base - isl.h, x, base - isl.h * 0.92);
    ctx.quadraticCurveTo(x + isl.w * 0.45, base - isl.h * 0.8, x + isl.w, base + 2); ctx.stroke();
    ctx.strokeStyle = "rgba(230,245,255,.5)"; ctx.beginPath();
    ctx.moveTo(x - isl.w * 1.04, base + 7); ctx.quadraticCurveTo(x, base + 13, x + isl.w * 1.04, base + 7); ctx.stroke();
    // Village lights along the shore.
    for (let i = 0; i < isl.lights; i++) {
      const lx = x - isl.w * 0.6 + (i * isl.w * 1.2) / Math.max(1, isl.lights - 1);
      const ly = base - 4 - Math.abs(Math.sin(i * 2.7)) * isl.h * 0.34;
      ctx.fillStyle = "#ffca7a"; ctx.beginPath(); ctx.arc(lx, ly, 2.4, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(255,190,100,.30)"; ctx.beginPath(); ctx.arc(lx, ly, 6, 0, 7); ctx.fill();
    }
    if (isl.lighthouse) {
      const lx = x + isl.w * 0.34, ly = base - isl.h * 0.78;
      ctx.fillStyle = "#e8e2d4"; ctx.fillRect(lx - 4, ly - 30, 8, 30);
      ctx.fillStyle = "#c84b3c"; ctx.fillRect(lx - 4, ly - 22, 8, 6); ctx.fillRect(lx - 4, ly - 10, 8, 6);
      const sweep = Math.sin(time * 0.9 + isl.bearing) * 0.7;
      ctx.save(); ctx.translate(lx, ly - 34); ctx.rotate(sweep);
      const beam = ctx.createLinearGradient(0, 0, 230, 0);
      beam.addColorStop(0, "rgba(255,230,160,.55)"); beam.addColorStop(1, "rgba(255,230,160,0)");
      ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(230, -17); ctx.lineTo(230, 17); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#ffe9a8"; ctx.beginPath(); ctx.arc(lx, ly - 34, 5, 0, 7); ctx.fill();
    }
  }
}

// Project a world offset (lateral x, vertical y, distance z) to screen.
export function project(x, y, z, plane) {
  const scale = 620 / Math.max(60, z);
  return {
    sx: W / 2 + (x - plane.x) * 300 * scale,
    sy: HORIZON - 40 + (plane.y - y) * 240 * scale + plane.pitchPx * 0.35,
    r: 118 * scale, scale,
  };
}

export function drawRing(ctx, ring, plane, isNext, time) {
  const dz = ring.z - plane.dist;
  if (dz < -40 || dz > 3400) return null;
  const p = project(ring.x, ring.y, Math.max(60, dz), plane);
  if (p.sx < -260 || p.sx > W + 260 || p.sy < -260 || p.sy > H + 200) return p;
  const pulse = 1 + Math.sin(time * 4) * 0.03;
  const r = p.r * pulse;
  if (isNext && !ring.lit) { // beacon column so the goal reads at a glance
    const bg = ctx.createLinearGradient(0, p.sy - r * 3.2, 0, p.sy + r * 1.4);
    bg.addColorStop(0, "rgba(255,205,90,0)"); bg.addColorStop(0.72, "rgba(255,205,90,.20)"); bg.addColorStop(1, "rgba(255,205,90,0)");
    ctx.fillStyle = bg; ctx.fillRect(p.sx - r * 0.16, p.sy - r * 3.2, r * 0.32, r * 4.6);
  }
  ctx.globalAlpha = isNext || ring.lit ? 1 : 0.55;
  const col = ring.lit ? "#7fe7a8" : ring.missed ? "#8a93a6" : isNext ? "#ffc44d" : "#57d8c9";
  ctx.save();
  ctx.shadowColor = col; ctx.shadowBlur = isNext ? 34 : 18;
  ctx.strokeStyle = col; ctx.lineWidth = clamp(r * 0.13, 3, 17);
  ctx.beginPath(); ctx.ellipse(p.sx, p.sy, r, r * 0.96, 0, 0, 7); ctx.stroke();
  ctx.shadowBlur = 0; ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = clamp(r * 0.035, 1, 4);
  ctx.beginPath(); ctx.ellipse(p.sx, p.sy, r * 0.93, r * 0.89, 0, 0, 7); ctx.stroke();
  // Lanterns hung around the rim.
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + time * 0.25;
    const lx = p.sx + Math.cos(a) * r, ly = p.sy + Math.sin(a) * r * 0.96;
    ctx.fillStyle = ring.lit ? "#c9ffd9" : "#ffe2a0";
    ctx.beginPath(); ctx.arc(lx, ly, clamp(r * 0.055, 2, 7), 0, 7); ctx.fill();
  }
  ctx.restore(); ctx.globalAlpha = 1;
  if (isNext && dz > 120) {
    ctx.fillStyle = "rgba(10,18,36,.72)";
    const label = `${Math.round(dz)} m`;
    ctx.font = "600 19px Georgia, serif"; const tw = ctx.measureText(label).width;
    roundRect(ctx, p.sx - tw / 2 - 10, p.sy - r - 40, tw + 20, 28, 8); ctx.fill();
    ctx.fillStyle = "#ffd98a"; ctx.textAlign = "center"; ctx.fillText(label, p.sx, p.sy - r - 20);
  }
  return p;
}

export function drawRunway(ctx, plane, approach, time) {
  // approach: 0 far .. 1 at threshold. Runway island grows out of the sea.
  const cx = W / 2 - plane.x * 300 * (0.4 + approach * 1.5);
  const horizonY = HORIZON + plane.pitchPx;
  const farY = lerp(horizonY + 6, horizonY - 130, approach);
  const nearY = lerp(horizonY + 120, H + 60, approach);
  const farW = lerp(26, 210, approach), nearW = lerp(120, 900, approach);
  // Island
  ctx.fillStyle = "#2e4a3a"; ctx.beginPath();
  ctx.moveTo(cx - nearW * 1.05, nearY); ctx.lineTo(cx - farW * 2.4, farY + 8);
  ctx.lineTo(cx + farW * 2.4, farY + 8); ctx.lineTo(cx + nearW * 1.05, nearY); ctx.closePath(); ctx.fill();
  // Field patches and tree dots so the island reads as land, not a slab
  for (let i = 0; i < 26; i++) {
    const t = ((i * 37) % 100) / 100, side = i % 2 ? 1 : -1;
    const yy = lerp(farY + 16, nearY - 30, t * t);
    const xx = cx + side * lerp(farW * 0.85, nearW * 0.72, t * t) * (0.55 + ((i * 13) % 40) / 90);
    ctx.fillStyle = i % 3 ? "rgba(24,52,34,.8)" : "rgba(96,128,62,.55)";
    ctx.beginPath(); ctx.ellipse(xx, yy, lerp(7, 44, t), lerp(3, 15, t), 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = "rgba(240,250,255,.55)"; ctx.lineWidth = 3; ctx.beginPath();
  ctx.moveTo(cx - nearW * 1.05, nearY - 4); ctx.lineTo(cx - farW * 2.4, farY + 10);
  ctx.moveTo(cx + nearW * 1.05, nearY - 4); ctx.lineTo(cx + farW * 2.4, farY + 10); ctx.stroke();
  // Strip
  ctx.fillStyle = "#39424f"; ctx.beginPath();
  ctx.moveTo(cx - nearW / 2, nearY); ctx.lineTo(cx - farW / 2, farY);
  ctx.lineTo(cx + farW / 2, farY); ctx.lineTo(cx + nearW / 2, nearY); ctx.closePath(); ctx.fill();
  // Threshold + centreline dashes rushing toward the pilot
  ctx.fillStyle = "#f2ead6";
  for (let i = 0; i < 9; i++) {
    const t = ((i / 9 + (plane.dist * 0.0016) % (1 / 9)) % 1);
    const y = lerp(farY, nearY, t * t), wHalf = lerp(farW, nearW, t * t) / 2;
    ctx.fillRect(cx - wHalf * 0.045, y, wHalf * 0.09, lerp(2, 26, t));
  }
  // Edge lights
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, y = lerp(farY, nearY, t * t), wHalf = lerp(farW, nearW, t * t) / 2;
    for (const s of [-1, 1]) {
      ctx.fillStyle = "#ffd98a"; ctx.beginPath(); ctx.arc(cx + s * wHalf, y, lerp(2, 6, t), 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(255,205,110,.35)"; ctx.beginPath(); ctx.arc(cx + s * wHalf, y, lerp(5, 15, t), 0, 7); ctx.fill();
    }
  }
  // PAPI-style glide lights: two red two white when on the slope
  const slope = clamp(1 - Math.abs(plane.y - (1 - approach) * 0.9), 0, 1);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i < Math.round(slope * 4) ? "#ffffff" : "#ff5347";
    ctx.beginPath(); ctx.arc(cx - farW * 0.85 - i * 16, farY + 14, 5, 0, 7); ctx.fill();
  }
  // Windsocks + hangar + village behind the strip
  ctx.fillStyle = "#24365c"; ctx.fillRect(cx + farW * 1.15, farY - 26, 74, 30);
  ctx.fillStyle = "#ffca7a"; ctx.fillRect(cx + farW * 1.15 + 12, farY - 16, 9, 9); ctx.fillRect(cx + farW * 1.15 + 46, farY - 16, 9, 9);
  ctx.fillStyle = "#c84b3c"; ctx.beginPath();
  ctx.moveTo(cx + farW * 1.15 - 4, farY - 26); ctx.lineTo(cx + farW * 1.15 + 37, farY - 46); ctx.lineTo(cx + farW * 1.15 + 78, farY - 26); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = "#ffca7a"; ctx.beginPath();
    ctx.arc(cx - farW * 1.7 + i * 26, farY - 6 - (i % 3) * 7, 2.6, 0, 7); ctx.fill();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
