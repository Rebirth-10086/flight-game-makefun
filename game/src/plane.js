// The mail plane, drawn as a built machine: cream fuselage, red wings, brass
// lantern cargo, blurred propeller, exhaust puffs and a scarf that streams with speed.

import { clamp } from "./missions.js";

export function drawPlane(ctx, plane, time, scale = 1) {
  const x = plane.screenX, y = plane.screenY;
  ctx.save(); ctx.translate(x, y); ctx.rotate(plane.roll * 0.85); ctx.scale(scale, scale * (1 - Math.abs(plane.pitch) * 0.10));
  const bob = Math.sin(time * 7) * 1.6;
  ctx.translate(0, bob);
  // Soft shadow glow of the lantern cargo under the belly
  const glow = ctx.createRadialGradient(0, 26, 4, 0, 26, 120);
  glow.addColorStop(0, "rgba(255,190,90,.40)"); glow.addColorStop(1, "rgba(255,190,90,0)");
  ctx.fillStyle = glow; ctx.fillRect(-130, -40, 260, 150);
  // Tailplane + fin
  ctx.fillStyle = "#b8402f";
  ctx.beginPath(); ctx.moveTo(-58, 16); ctx.lineTo(58, 16); ctx.lineTo(40, 30); ctx.lineTo(-40, 30); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-7, 18); ctx.lineTo(0, -34); ctx.lineTo(9, 18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f3e3c2"; ctx.beginPath(); ctx.arc(1, -16, 6, 0, 7); ctx.fill();
  // Main wing (behind fuselage), slight dihedral, red with cream tips
  const wingDip = plane.roll * 26;
  ctx.fillStyle = "#c84b3c";
  ctx.beginPath();
  ctx.moveTo(-178, 4 + wingDip); ctx.lineTo(-30, -10); ctx.lineTo(30, -10); ctx.lineTo(178, 4 - wingDip);
  ctx.lineTo(170, 24 - wingDip); ctx.lineTo(28, 13); ctx.lineTo(-28, 13); ctx.lineTo(-170, 24 + wingDip);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f3e3c2";
  ctx.fillRect(-178, 2 + wingDip, 32, 20); ctx.fillRect(146, 2 - wingDip, 32, 20);
  // Navigation lights
  ctx.fillStyle = "#ff5347"; ctx.beginPath(); ctx.arc(-176, 13 + wingDip, 5, 0, 7); ctx.fill();
  ctx.fillStyle = "#51e88a"; ctx.beginPath(); ctx.arc(176, 13 - wingDip, 5, 0, 7); ctx.fill();
  // Fuselage: tapered body seen from behind-above
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, "#cdbb96");
  body.addColorStop(0.5, "#f6ead0"); body.addColorStop(1, "#c9b489");
  ctx.fillStyle = body; ctx.beginPath();
  ctx.moveTo(0, -58); ctx.bezierCurveTo(30, -44, 36, -6, 26, 30);
  ctx.bezierCurveTo(18, 52, -18, 52, -26, 30); ctx.bezierCurveTo(-36, -6, -30, -44, 0, -58);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,64,32,.45)"; ctx.lineWidth = 2; ctx.stroke();
  // Red cheatline + mail roundel
  ctx.fillStyle = "#c84b3c"; ctx.fillRect(-27, 18, 54, 7);
  ctx.fillStyle = "#274b73"; ctx.beginPath(); ctx.arc(0, 38, 11, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffd98a"; ctx.font = "bold 13px Georgia, serif"; ctx.textAlign = "center"; ctx.fillText("✉", 0, 43);
  // Cockpit glass with pilot silhouette + scarf
  ctx.fillStyle = "#9fd4e8"; ctx.beginPath(); ctx.ellipse(0, -26, 19, 24, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.beginPath(); ctx.ellipse(-7, -36, 7, 12, -0.5, 0, 7); ctx.fill();
  ctx.fillStyle = "#5a3d24"; ctx.beginPath(); ctx.arc(0, -20, 10, 0, 7); ctx.fill(); // helmet
  ctx.fillStyle = "#e8b98a"; ctx.beginPath(); ctx.arc(0, -14, 7, 0, 7); ctx.fill(); // face shade
  const scarfWave = Math.sin(time * 11) * 6;
  ctx.strokeStyle = "#d94f3d"; ctx.lineWidth = 7; ctx.lineCap = "round"; ctx.beginPath();
  ctx.moveTo(8, -12); ctx.quadraticCurveTo(30, -4 + scarfWave, 48 - plane.speedKt * 0.05, 12 + scarfWave * 1.6); ctx.stroke();
  // Engine cowling + propeller blur at the nose (top of frame)
  ctx.fillStyle = "#8a4a34"; ctx.beginPath(); ctx.ellipse(0, -56, 20, 13, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(0, -62); ctx.globalAlpha = 0.32;
  ctx.fillStyle = "#2c2c34"; ctx.beginPath(); ctx.ellipse(0, 0, 74, 9, Math.sin(time * 40) * 0.16, 0, 7); ctx.fill();
  ctx.globalAlpha = 0.16; ctx.beginPath(); ctx.ellipse(0, 0, 78, 15, 0, 0, 7); ctx.fill(); ctx.restore();
  ctx.fillStyle = "#e8c87a"; ctx.beginPath(); ctx.arc(0, -62, 6, 0, 7); ctx.fill();
  // Landing gear struts + wheels (visible when gear down / slow)
  if (plane.gear > 0.05) {
    ctx.strokeStyle = "#4a4238"; ctx.lineWidth = 5;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 18, 34); ctx.lineTo(s * 34, 34 + 30 * plane.gear); ctx.stroke();
      ctx.fillStyle = "#22242a"; ctx.beginPath(); ctx.ellipse(s * 36, 38 + 30 * plane.gear, 8, 12 * plane.gear + 2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#cfc4a8"; ctx.beginPath(); ctx.arc(s * 36, 38 + 30 * plane.gear, 3.4, 0, 7); ctx.fill();
    }
  }
  // Lantern cargo slung under the belly — the letters, glowing
  for (const [dx, dy] of [[-16, 52], [0, 60], [16, 52]]) {
    ctx.strokeStyle = "rgba(70,50,26,.8)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(dx * 0.5, 40); ctx.lineTo(dx, dy - 9); ctx.stroke();
    const lg = ctx.createRadialGradient(dx, dy, 1, dx, dy, 22);
    lg.addColorStop(0, "rgba(255,220,150,.95)"); lg.addColorStop(0.4, "rgba(255,180,80,.55)"); lg.addColorStop(1, "rgba(255,180,80,0)");
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(dx, dy, 22, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffdf9e"; ctx.beginPath(); ctx.ellipse(dx, dy, 7, 9, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "#a86a2c"; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.restore();
  // Exhaust puffs trail behind, faster throttle = denser
  if (plane.throttle > 0.15 && plane.flying) {
    for (let i = 0; i < 3; i++) {
      const t = ((time * (1.6 + plane.throttle * 2) + i / 3) % 1);
      ctx.fillStyle = `rgba(235,238,244,${0.30 * (1 - t)})`;
      ctx.beginPath(); ctx.arc(x + Math.sin(t * 9 + i) * 9, y + 58 * scale + t * 96, (7 + t * 22) * scale, 0, 7); ctx.fill();
    }
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
