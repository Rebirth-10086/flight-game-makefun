// LANTERN POST — a flight game. You are the island sea's mail pilot: take off,
// thread the glowing mail-rings before fuel and light run out, then land the
// letters gently. Three routes, upgrades between them, wind, stall and flare.
//
// Controls: mouse steers (or arrows / A,D + ↑,↓), W/S throttle, Shift boost,
// Space flaps, G gear, M mute, P pause, R restart route, Enter confirm.

import { ROUTES, UPGRADES, buildRings, clamp, lerp, makeRng } from "./missions.js";
import { W, H, HORIZON, drawSky, drawSea, drawIslands, drawRing, drawRunway, roundRect } from "./world.js";
import { drawPlane, drawParticles } from "./plane.js";
import { drawHud } from "./hud.js";
import { initAudio, setEngine, sfx, toggleMute } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 20261219);
const shot = params.get("shot");

const S = {
  mode: "title", routeIdx: 0, route: ROUTES[0], rings: [], nextRing: 0, ringsLit: 0,
  score: 0, totalScore: 0, elapsed: 0, time: 0, message: null, warning: null,
  windNow: 0, fuelMax: 100, upgrades: [], particles: [], shake: 0, paused: false,
  stars: [0, 0, 0], landingGrade: "", crashReason: "", selectedRoute: 0, hoverUpgrade: -1,
  approach: 0, takeoffDist: 0, msgTimer: 0,
  plane: freshPlane(),
};
function freshPlane() {
  return {
    x: 0, y: 0, dist: 0, vx: 0, vy: 0, speedKt: 0, throttle: 0, altFt: 0, vsi: 0,
    heading: 96, roll: 0, pitch: 0, fuel: 100, hull: 3, gear: 1, flaps: false,
    flying: false, screenX: W / 2, screenY: 470, pitchPx: 0, stall: false,
  };
}

const keys = new Set();
const mouse = { x: W / 2, y: H / 2, down: false, seen: false };
let buttons = [];

function startRoute(idx) {
  S.routeIdx = idx; S.route = ROUTES[idx];
  const rng = makeRng(seed + idx * 7919);
  S.rings = buildRings(S.route, rng);
  S.nextRing = 0; S.ringsLit = 0; S.score = 0; S.elapsed = 0;
  S.fuelMax = S.route.fuel + (S.upgrades.includes("tank") ? 35 : 0);
  S.plane = freshPlane(); S.plane.fuel = S.fuelMax;
  S.mode = "takeoff"; S.takeoffDist = 0; S.approach = 0; S.particles = [];
  say(`${S.route.name}: ${S.route.from} → ${S.route.to}`, "#ffd98a", 3.2);
}
function say(text, color = "#ffd98a", secs = 2.2) { S.message = { text, color }; S.msgTimer = secs; }
function burst(x, y, color, n = 26) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 190;
    S.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, r: 2 + Math.random() * 4, life: 1, color });
  }
}

// ---------- simulation ----------
function steerInput() {
  let sx = 0, sy = 0;
  if (keys.has("arrowleft") || keys.has("a")) sx -= 1;
  if (keys.has("arrowright") || keys.has("d")) sx += 1;
  if (keys.has("arrowup")) sy += 1;
  if (keys.has("arrowdown")) sy -= 1;
  if (mouse.seen && sx === 0 && sy === 0) {
    sx = clamp((mouse.x - W / 2) / 330, -1, 1);
    sy = clamp((H / 2 - 40 - mouse.y) / 250, -1, 1);
    if (Math.abs(sx) < 0.07) sx = 0;
    if (Math.abs(sy) < 0.07) sy = 0;
  }
  return { sx, sy };
}

function update(dt) {
  S.time += dt;
  if (S.msgTimer > 0) { S.msgTimer -= dt; if (S.msgTimer <= 0) S.message = null; }
  for (const p of S.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.life -= dt * 1.1; }
  S.particles = S.particles.filter((p) => p.life > 0);
  S.shake = Math.max(0, S.shake - dt * 2.2);
  const pl = S.plane, route = S.route;
  if (S.paused || ["title", "debrief", "crash", "campaign"].includes(S.mode)) { setEngine(0, 0, false); return; }
  S.elapsed += dt;
  const { sx, sy } = steerInput();
  if (keys.has("w")) pl.throttle = clamp(pl.throttle + dt * 0.55, 0, 1);
  if (keys.has("s")) pl.throttle = clamp(pl.throttle - dt * 0.65, 0, 1);
  const boost = (keys.has("shift") || mouse.down) && pl.fuel > 0 && pl.flying;
  const engineBonus = S.upgrades.includes("engine") ? 14 : 0;
  let targetSpeed = pl.throttle * (168 + engineBonus) + (boost ? 42 : 0) - (pl.flaps ? 26 : 0) - Math.max(0, sy) * 16;
  if (pl.flying) targetSpeed = Math.max(targetSpeed, pl.flaps ? 64 : 72); // glide floor: she always flies
  pl.speedKt += clamp(targetSpeed - pl.speedKt, -46 * dt, 30 * dt);
  if (pl.fuel <= 0) { pl.throttle = 0; pl.speedKt = Math.max(38, pl.speedKt - 9 * dt); }
  pl.fuel = Math.max(0, pl.fuel - dt * (0.55 + pl.throttle * 1.05 + (boost ? (S.upgrades.includes("engine") ? 1.1 : 1.9) : 0)));
  S.windNow = route.wind * (Math.sin(S.time * 0.55) + 0.6 * Math.sin(S.time * 1.7 + 2)) * 0.62;

  if (S.mode === "takeoff") {
    pl.dist += pl.speedKt * 0.514 * dt; S.takeoffDist = pl.dist;
    pl.heading = 96; pl.gear = 1;
    if (pl.speedKt > 82 && sy > 0.25) {
      pl.flying = true; S.mode = "fly"; pl.altFt = 60; pl.y = -0.55;
      say("Airborne! Follow the gold ring ✉", "#7fe7a8", 2.6); sfx.ring(false);
    } else if (pl.dist > 1500) {
      crash("You ran out of runway. Throttle up (W), then pull up past 82 kt.");
    }
    S.warning = pl.speedKt > 82 ? "PULL UP ↑ / mouse up" : pl.throttle < 0.5 ? "THROTTLE UP — hold W" : null;
  } else if (S.mode === "fly" || S.mode === "landing") {
    const authority = clamp(pl.speedKt / 95, 0.35, 1.25);
    pl.vx = lerp(pl.vx, sx * 1.15 * authority + S.windNow * 0.34, 1 - Math.exp(-dt * 3.2));
    const climbPower = S.upgrades.includes("engine") ? 1.18 : 1;
    pl.vy = lerp(pl.vy, sy * 0.92 * authority * climbPower, 1 - Math.exp(-dt * 3.0));
    pl.x = clamp(pl.x + pl.vx * dt, -2.1, 2.1);
    pl.y = clamp(pl.y + pl.vy * dt, -1.35, 1.45);
    pl.roll = lerp(pl.roll, clamp(pl.vx * 0.62, -0.85, 0.85), 1 - Math.exp(-dt * 5));
    pl.pitch = lerp(pl.pitch, clamp(pl.vy * 0.55, -0.6, 0.6), 1 - Math.exp(-dt * 5));
    pl.heading = (96 + pl.x * 26 + Math.sin(S.time * 0.2) * 2 + 360) % 360;
    pl.dist += pl.speedKt * 0.514 * dt * 2.1;
    const targetAlt = 620 + pl.y * 520;
    pl.vsi = (targetAlt - pl.altFt) * 2.4;
    pl.altFt = lerp(pl.altFt, targetAlt, 1 - Math.exp(-dt * 1.6));
    pl.gear = lerp(pl.gear, S.mode === "landing" ? 1 : 0, dt * 1.4);
    pl.stall = pl.speedKt < (S.upgrades.includes("engine") ? 52 : 60) && sy > 0.2;
    if (pl.stall) { pl.y -= dt * 0.85; S.shake = Math.max(S.shake, 0.35); }
    S.warning = pl.stall ? "⚠ STALL — nose down, add throttle"
      : pl.fuel < 16 ? "⚠ FUEL LOW" : pl.speedKt > 205 ? "⚠ OVERSPEED" : null;
    if (pl.y < -1.22 && S.mode === "fly") {
      pl.hull -= 1; S.shake = 1; sfx.crash();
      if (pl.hull <= 0) return crash("You ditched in the sea. The letters are drying on a rock somewhere.");
      pl.y = -0.7; pl.vy = 0.5; say("Hull scraped the waves! ♥ lost", "#ff9a7a", 2.4);
    }
    if (S.mode === "fly") checkRings();
    else updateLanding(dt);
  }
  pl.screenX = W / 2 + pl.x * 128 + (Math.random() - 0.5) * S.shake * 9;
  pl.screenY = 468 - pl.y * 92 + (Math.random() - 0.5) * S.shake * 9;
  pl.pitchPx = clamp(pl.y * 66, -80, 96);
  setEngine(pl.throttle, pl.speedKt, pl.flying || S.mode === "takeoff");
}

function checkRings() {
  const pl = S.plane, ring = S.rings[S.nextRing];
  if (!ring) return;
  if (pl.dist >= ring.z) {
    const dx = pl.x - ring.x, dy = pl.y - ring.y;
    const d = Math.hypot(dx, dy);
    const capture = S.upgrades.includes("magnet") ? 0.62 : 0.5;
    const perfectR = S.upgrades.includes("magnet") ? 0.24 : 0.17;
    if (d <= capture) {
      ring.lit = true; S.ringsLit++;
      const perfect = d <= perfectR;
      ring.grade = perfect ? "PERFECT" : "DELIVERED";
      const pts = perfect ? 300 : 180;
      S.score += pts; pl.fuel = Math.min(S.fuelMax, pl.fuel + 4);
      say(`${perfect ? "◎ PERFECT" : "✉ DELIVERED"} +${pts}`, perfect ? "#ffe9a8" : "#7fe7a8", 1.7);
      burst(pl.screenX, pl.screenY - 30, perfect ? "#ffd98a" : "#7fe7a8", perfect ? 42 : 26);
      sfx.ring(perfect);
    } else {
      ring.missed = true; ring.grade = "MISSED";
      say("Ring missed — the letter rides on", "#ffb08a", 1.9); sfx.miss();
    }
    S.nextRing++;
    if (S.nextRing >= S.rings.length) {
      S.mode = "landing"; S.approach = 0; pl.dist = 0;
      say(`All rings flown — land at ${S.route.to} 🛬`, "#ffd98a", 3.4);
    }
  }
}

function updateLanding(dt) {
  const pl = S.plane;
  S.approach = clamp(S.approach + dt * (Math.max(pl.speedKt, 74) / 150) * 0.06, 0, 1);
  if (S.approach >= 1) {
    const aligned = Math.abs(pl.x) < 0.42, gentle = pl.y > -0.95 && pl.y < 0.25, slow = pl.speedKt < 118;
    if (!aligned) return crash(`You touched down beside the strip at ${S.route.to}. Centre the runway, then flare.`);
    if (!slow) return crash(`Too fast at touchdown (${Math.round(pl.speedKt)} kt). Flaps (Space) and throttle back.`);
    if (!gentle) return crash("You arrived from too high and bounced the mail into the sea.");
    const quality = 1 - (Math.abs(pl.x) / 0.42) * 0.45 - Math.max(0, pl.speedKt - 78) / 90;
    S.landingGrade = quality > 0.82 ? "GREASED IT 🧈" : quality > 0.6 ? "SMOOTH" : "FIRM, BUT HOME";
    S.score += Math.round(quality * 500);
    const fuelBonus = Math.round(pl.fuel * 2), timeBonus = Math.max(0, Math.round((S.route.par - S.elapsed) * 4));
    S.score += fuelBonus + timeBonus;
    S.landingDetail = `Landing +${Math.round(quality * 500)} · fuel +${fuelBonus} · time +${timeBonus}`;
    const frac = S.ringsLit / S.rings.length;
    S.stars[S.routeIdx] = frac >= 0.92 && quality > 0.7 ? 3 : frac >= 0.66 ? 2 : 1;
    S.totalScore += S.score;
    S.mode = "debrief"; S.message = null; sfx.thud(); setTimeout(() => sfx.fanfare(), 250);
    burst(W / 2, 430, "#ffd98a", 60);
  }
}
function crash(reason) {
  S.mode = "crash"; S.message = null; S.crashReason = reason; S.shake = 1.4; sfx.crash();
  burst(S.plane.screenX, S.plane.screenY, "#ff9a7a", 54);
}

// ---------- screens ----------
function panel(x, y, w, h) {
  ctx.fillStyle = "rgba(10,17,33,.86)"; roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = "rgba(217,168,78,.75)"; ctx.lineWidth = 2; ctx.stroke();
}
function button(x, y, w, h, label, action, primary = false) {
  const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  ctx.fillStyle = primary ? (hover ? "#e8b34e" : "#d9a84e") : hover ? "rgba(70,96,150,.95)" : "rgba(38,56,92,.95)";
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,220,150,.8)"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = primary ? "#2a1c08" : "#f3e9d2";
  ctx.font = "bold 21px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText(label, x + w / 2, y + h / 2 + 7);
  buttons.push({ x, y, w, h, action });
}
function drawScene() {
  const pl = S.plane, route = S.route;
  drawSky(ctx, route, pl.heading, S.time, pl.pitchPx);
  drawSea(ctx, route, pl.heading, S.time, pl.pitchPx, pl.speedKt);
  drawIslands(ctx, route, pl.heading, S.time, pl.pitchPx);
  if (S.mode === "takeoff") drawRunway(ctx, { ...pl, x: 0 }, clamp(pl.dist / 1500, 0, 0.55), S.time);
  if (S.mode === "landing" || S.mode === "debrief") drawRunway(ctx, pl, S.mode === "debrief" ? 0.92 : S.approach, S.time);
  if (S.mode === "fly" || S.mode === "takeoff") {
    for (let i = Math.min(S.rings.length - 1, S.nextRing + 3); i >= S.nextRing; i--) drawRing(ctx, S.rings[i], pl, i === S.nextRing, S.time);
  }
  // Speed streaks at boost / high speed
  if (pl.speedKt > 150 && pl.flying) {
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2.4;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + S.time * 0.4;
      const r0 = 330 + (i * 53) % 180, r1 = r0 + 46 + pl.speedKt * 0.22;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r0, 350 + Math.sin(a) * r0 * 0.62);
      ctx.lineTo(W / 2 + Math.cos(a) * r1, 350 + Math.sin(a) * r1 * 0.62); ctx.stroke();
    }
  }
  drawParticles(ctx, S.particles);
  const planeScale = S.mode === "takeoff" ? 0.9 + clamp(pl.dist / 1500, 0, 0.3) : 1.16;
  drawPlane(ctx, pl, S.time, planeScale);
}

function drawTitle() {
  S.route = ROUTES[S.selectedRoute];
  S.plane.heading = 96 + Math.sin(S.time * 0.12) * 14;
  S.plane.screenX = W / 2; S.plane.screenY = 452 + Math.sin(S.time * 1.3) * 7;
  S.plane.roll = Math.sin(S.time * 0.7) * 0.16; S.plane.throttle = 0.62; S.plane.speedKt = 118;
  S.plane.flying = true; S.plane.gear = 0; S.plane.pitchPx = 10;
  S.rings = buildRings(S.route, makeRng(seed + S.selectedRoute * 7919));
  S.plane.dist = 260; S.nextRing = 0;
  drawScene();
  ctx.fillStyle = "rgba(6,11,24,.34)"; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd98a"; ctx.font = "bold 76px Georgia, serif";
  ctx.shadowColor = "rgba(0,0,0,.65)"; ctx.shadowBlur = 18;
  ctx.fillText("LANTERN POST", W / 2, 118);
  ctx.shadowBlur = 0; ctx.fillStyle = "#f3e9d2"; ctx.font = "italic 25px Georgia, serif";
  ctx.fillText("a flight game · thread the mail-rings, mind the fuel, grease the landing", W / 2, 156);
  // Route cards
  ROUTES.forEach((r, i) => {
    const x = 150 + i * 345, y = 196, w = 310, h = 196;
    const sel = i === S.selectedRoute;
    ctx.fillStyle = sel ? "rgba(52,40,18,.94)" : "rgba(12,20,38,.88)";
    roundRect(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = sel ? "#ffc44d" : "rgba(160,180,220,.5)"; ctx.lineWidth = sel ? 3.4 : 1.6; ctx.stroke();
    ctx.fillStyle = "#ffd98a"; ctx.font = "bold 29px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText(`${["🌅", "⛈", "🏮"][i]} ${r.name}`, x + w / 2, y + 44);
    ctx.fillStyle = "#f3e9d2"; ctx.font = "19px Georgia, serif";
    ctx.fillText(`${r.from} → ${r.to}`, x + w / 2, y + 76);
    ctx.font = "17px Georgia, serif"; ctx.fillStyle = "#b9c8e2";
    ctx.fillText(`${r.rings} mail-rings · wind ${["calm", "gusting", "steady"][i]} · par ${r.par}s`, x + w / 2, y + 104);
    wrapText(r.brief, x + w / 2, y + 132, w - 36, 21, "#d8e2f2", "16px Georgia, serif");
    if (S.stars[i]) { ctx.fillStyle = "#ffc44d"; ctx.font = "19px Georgia, serif"; ctx.textAlign = "right"; ctx.fillText("★".repeat(S.stars[i]) + "☆".repeat(3 - S.stars[i]), x + w - 16, y + 30); ctx.textAlign = "center"; }
    buttons.push({ x, y, w, h, action: () => { S.selectedRoute = i; sfx.click(); } });
  });
  button(W / 2 - 190, 428, 380, 62, `✈  Fly ${ROUTES[S.selectedRoute].name}`, () => startRoute(S.selectedRoute), true);
  panel(240, 512, 800, 132);
  ctx.fillStyle = "#ffd98a"; ctx.font = "bold 20px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText("HOW TO FLY", W / 2, 544);
  ctx.fillStyle = "#e6edf8"; ctx.font = "18px Georgia, serif";
  ctx.fillText("Mouse steers · W/S throttle · Shift boost · Space flaps · G gear · M mute", W / 2, 576);
  ctx.fillText("Take off past 82 kt, thread gold rings for fuel, land slow & centred. 3 routes · upgrades between.", W / 2, 604);
  ctx.fillStyle = "#9fb4d8"; ctx.font = "15px Georgia, serif";
  ctx.fillText("Keyboard only works too: arrows steer, W/S throttle. Press Enter to fly.", W / 2, 630);
}
function wrapText(text, cx, y, maxW, lh, color, font) {
  ctx.fillStyle = color; ctx.font = font; ctx.textAlign = "center";
  const words = text.split(" "); let line = "", yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { ctx.fillText(line.trim(), cx, yy); yy += lh; line = ""; }
    line += word + " ";
  }
  if (line.trim()) ctx.fillText(line.trim(), cx, yy);
}

function drawDebrief() {
  drawScene(); drawHud(ctx, S);
  ctx.fillStyle = "rgba(6,11,24,.42)"; ctx.fillRect(0, 0, W, H);
  panel(300, 86, 680, 492);
  ctx.textAlign = "center"; ctx.fillStyle = "#ffd98a"; ctx.font = "bold 44px Georgia, serif";
  ctx.fillText(`✉ ${S.route.to} — delivered!`, W / 2, 158);
  ctx.font = "40px Georgia, serif"; ctx.fillStyle = "#ffc44d";
  ctx.fillText("★".repeat(S.stars[S.routeIdx]) + "☆".repeat(3 - S.stars[S.routeIdx]), W / 2, 208);
  ctx.fillStyle = "#f3e9d2"; ctx.font = "22px Georgia, serif";
  const perfect = S.rings.filter((r) => r.grade === "PERFECT").length;
  ctx.fillText(`Rings ${S.ringsLit}/${S.rings.length} · perfect ${perfect} · ${S.landingGrade}`, W / 2, 252);
  ctx.font = "19px Georgia, serif"; ctx.fillStyle = "#b9c8e2";
  ctx.fillText(S.landingDetail || "", W / 2, 284);
  ctx.fillStyle = "#ffd98a"; ctx.font = "bold 34px Georgia, serif";
  ctx.fillText(`Route score ${S.score.toLocaleString()}   ·   Total ${S.totalScore.toLocaleString()}`, W / 2, 332);
  const last = S.routeIdx >= ROUTES.length - 1;
  if (!last) {
    ctx.fillStyle = "#f3e9d2"; ctx.font = "bold 21px Georgia, serif";
    ctx.fillText("Choose one upgrade for the next route:", W / 2, 380);
    UPGRADES.forEach((u, i) => {
      const owned = S.upgrades.includes(u.id);
      const x = 336 + i * 216, y = 398, w = 200, h = 116;
      ctx.fillStyle = owned ? "rgba(40,46,58,.9)" : "rgba(38,56,92,.95)";
      roundRect(ctx, x, y, w, h, 12); ctx.fill();
      ctx.strokeStyle = owned ? "#5a6474" : "#d9a84e"; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.font = "30px Georgia, serif"; ctx.fillStyle = "#ffd98a"; ctx.fillText(u.icon, x + w / 2, y + 38);
      ctx.font = "bold 16px Georgia, serif"; ctx.fillStyle = "#f3e9d2";
      wrapText(owned ? `${u.name} (fitted)` : u.name, x + w / 2, y + 62, w - 18, 19, "#f3e9d2", "bold 16px Georgia, serif");
      wrapText(u.text, x + w / 2, y + 84, w - 20, 17, "#b9c8e2", "13.5px Georgia, serif");
      if (!owned) buttons.push({ x, y, w, h, action: () => { S.upgrades.push(u.id); sfx.fanfare(); startRoute(S.routeIdx + 1); } });
    });
  } else {
    ctx.fillStyle = "#f3e9d2"; ctx.font = "22px Georgia, serif";
    ctx.fillText("Every letter home. The island sea sleeps, lit window by window. 🏮", W / 2, 398);
    button(W / 2 - 180, 440, 360, 58, "Fly the routes again", () => { S.totalScore = 0; S.upgrades = []; S.mode = "title"; }, true);
  }
}
function drawCrash() {
  drawScene(); drawHud(ctx, S);
  ctx.fillStyle = "rgba(24,8,6,.5)"; ctx.fillRect(0, 0, W, H);
  panel(320, 190, 640, 300);
  ctx.textAlign = "center"; ctx.fillStyle = "#ff9a7a"; ctx.font = "bold 46px Georgia, serif";
  ctx.fillText("💥 Down in the drink", W / 2, 268);
  wrapText(S.crashReason, W / 2, 318, 560, 28, "#f3e9d2", "21px Georgia, serif");
  ctx.fillStyle = "#b9c8e2"; ctx.font = "18px Georgia, serif";
  ctx.fillText(`Rings lit ${S.ringsLit}/${S.rings.length} · score ${S.score.toLocaleString()}`, W / 2, 392);
  button(W / 2 - 170, 416, 340, 56, "↻  Fly this route again (R)", () => startRoute(S.routeIdx), true);
}

function drawFooter() {
  ctx.fillStyle = "rgba(8,13,26,.78)"; ctx.fillRect(0, H - 34, W, 34);
  ctx.fillStyle = "#ffd98a"; ctx.font = "600 17px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText("LANTERN POST — a flight game · 3 routes · 30 mail-rings · wind, fuel & stall · runway landings rated · upgrades between routes", W / 2, H - 12);
}

function render() {
  buttons = [];
  if (S.mode === "title") { drawTitle(); drawFooter(); return; }
  drawScene();
  drawHud(ctx, S);
  if (S.mode === "debrief") { buttons = []; drawDebrief(); }
  if (S.mode === "crash") { buttons = []; drawCrash(); }
  if (S.paused) {
    ctx.fillStyle = "rgba(6,11,24,.6)"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#ffd98a"; ctx.font = "bold 44px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("Paused — P to resume", W / 2, H / 2);
  }
  drawFooter();
}

// ---------- input ----------
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener("mousemove", (e) => { const p = canvasPos(e); mouse.x = p.x; mouse.y = p.y; mouse.seen = true; });
canvas.addEventListener("mousedown", (e) => {
  initAudio(); const p = canvasPos(e); mouse.x = p.x; mouse.y = p.y; mouse.down = true; mouse.seen = true;
  for (const b of [...buttons].reverse()) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.action(); return; }
  }
});
window.addEventListener("mouseup", () => { mouse.down = false; });
window.addEventListener("keydown", (e) => {
  initAudio();
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  keys.add(k === " " ? "space" : k);
  if (k === " ") S.plane.flaps = !S.plane.flaps;
  if (k === "g") S.plane.gear = S.plane.gear > 0.5 ? 0 : 1;
  if (k === "m") say(toggleMute() ? "Sound off" : "Sound on", "#b9c8e2", 1.2);
  if (k === "p" && ["fly", "takeoff", "landing"].includes(S.mode)) S.paused = !S.paused;
  if (k === "r" && S.mode !== "title") startRoute(S.routeIdx);
  if (k === "enter") {
    if (S.mode === "title") startRoute(S.selectedRoute);
    else if (S.mode === "crash") startRoute(S.routeIdx);
  }
  if (S.mode === "title" && ["1", "2", "3"].includes(k)) S.selectedRoute = Number(k) - 1;
  if (S.mode === "debrief" && ["1", "2", "3"].includes(k) && S.routeIdx < 2) {
    const u = UPGRADES[Number(k) - 1];
    if (!S.upgrades.includes(u.id)) { S.upgrades.push(u.id); startRoute(S.routeIdx + 1); }
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase() === " " ? "space" : e.key.toLowerCase()));

// ---------- staged screenshot states (real game states, seeded) ----------
function stageShot(name) {
  if (name === "title") { S.mode = "title"; S.selectedRoute = 2; S.stars = [3, 2, 0]; return; }
  if (name === "cover" || name === "night") {
    startRoute(name === "night" ? 2 : 0);
    const pl = S.plane;
    S.mode = "fly"; pl.flying = true; pl.throttle = 0.78; pl.speedKt = 142; pl.fuel = 71;
    pl.x = 0.18; pl.y = 0.12; pl.altFt = 684; pl.vsi = 320; pl.roll = 0.34; pl.pitch = 0.12; pl.gear = 0;
    pl.dist = S.rings[2].z - 620; S.nextRing = 2; S.ringsLit = 2;
    S.rings[0].lit = S.rings[1].lit = true;
    pl.x = S.rings[2].x - 0.22; pl.y = S.rings[2].y + 0.08;
    S.score = 840; S.elapsed = 31; say("◎ PERFECT +300", "#ffe9a8", 99);
    burst(pl.screenX, pl.screenY - 40, "#ffd98a", 30);
    return;
  }
  if (name === "landing") {
    startRoute(2);
    const pl = S.plane;
    S.mode = "landing"; S.approach = 0.55; pl.flying = true; pl.throttle = 0.34; pl.speedKt = 96;
    pl.fuel = 38; pl.x = 0.1; pl.y = -0.28; pl.altFt = 240; pl.vsi = -420; pl.gear = 1; pl.flaps = true;
    S.rings.forEach((r) => { r.lit = true; }); S.ringsLit = S.rings.length; S.nextRing = S.rings.length;
    S.score = 2640; S.elapsed = 104; say("Final approach — Pell Harbor 🛬", "#ffd98a", 99);
    return;
  }
  if (name === "debrief") {
    startRoute(0);
    S.mode = "debrief"; S.approach = 0.92;
    S.rings.forEach((r, i) => { r.lit = i < 7; r.grade = i < 3 ? "PERFECT" : i < 7 ? "DELIVERED" : "MISSED"; });
    S.ringsLit = 7; S.nextRing = S.rings.length; S.stars[0] = 3;
    S.score = 2140; S.totalScore = 2140; S.elapsed = 68; S.message = null; S.landingGrade = "GREASED IT 🧈";
    S.landingDetail = "Landing +462 · fuel +128 · time +96";
    const pl = S.plane; pl.flying = true; pl.speedKt = 64; pl.throttle = 0.12; pl.fuel = 64; pl.gear = 1; pl.altFt = 12;
    return;
  }
}
if (shot) stageShot(shot);
window.__lanternPost = S; // for playtests

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  if (!shot) update(dt); else { S.time += dt; for (const p of S.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 0.4; } }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
