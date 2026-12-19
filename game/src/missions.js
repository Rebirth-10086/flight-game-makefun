// The three mail routes of the island sea, and the upgrades between them.
// Each route is a palette, a ring count, a wind and a story beat: dawn mail,
// a storm crossing, and the night lantern run that gives the game its name.

export const ROUTES = [
  {
    id: "dawn", name: "Dawn Mail", from: "Pell Harbor", to: "Sora Isle",
    rings: 8, wind: 0.25, fuel: 100, par: 75,
    brief: "First light, calm sea. Thread every mail-ring and bring the letters home before breakfast.",
    sky: ["#2b4a7a", "#7fb0d8", "#f6c177", "#fde8c8"], sea: ["#2e6b8a", "#17425e"],
    sun: "#ffd98a", sunY: 0.62, sunBearing: 96, hills: "#3d5a80", hillsFar: "#6d8cae", night: 0,
  },
  {
    id: "storm", name: "Storm Post", from: "Sora Isle", to: "Gale Rock",
    rings: 10, wind: 1.0, fuel: 105, par: 95,
    brief: "A squall line sits on the route. Gusts shove the nose sideways — correct early, burn fuel wisely.",
    sky: ["#232c3e", "#46536b", "#7d8aa0", "#c3cdd8"], sea: ["#274b5e", "#122a3a"],
    sun: "#dfe8f2", sunY: 0.30, sunBearing: 68, hills: "#2c3a4e", hillsFar: "#55677e", night: 0.25,
  },
  {
    id: "night", name: "Night Lanterns", from: "Gale Rock", to: "Pell Harbor",
    rings: 12, wind: 0.55, fuel: 115, par: 115,
    brief: "No moon worth naming. The rings are your road — each one lit, each letter a small sun.",
    sky: ["#060d24", "#101d42", "#1d2f5e", "#33477e"], sea: ["#10263f", "#081426"],
    sun: "#f4ecd8", sunY: 0.18, sunBearing: 152, hills: "#131f38", hillsFar: "#24365c", night: 1,
  },
];

export const UPGRADES = [
  { id: "tank", name: "Brass Reserve Tank", text: "+35 fuel on every route from now on.", icon: "⛽" },
  { id: "engine", name: "Sora-Tuned Engine", text: "Stronger climb and gentler stall; boost burns less.", icon: "✈" },
  { id: "magnet", name: "Lantern Magnet", text: "Rings forgive more: wider capture, bigger perfect zone.", icon: "◎" },
];

// Deterministic ring layout per route: a wandering line the pilot must follow,
// never two identical neighbours, always reachable at cruise speed.
export function buildRings(route, rng) {
  const rings = [];
  let x = 0, y = 0;
  for (let i = 0; i < route.rings; i++) {
    x = clamp(x + (rng() * 2 - 1) * 0.85, -1.15, 1.15);
    y = clamp(y + (rng() * 2 - 1) * 0.62, -0.75, 0.85);
    rings.push({ x, y, z: 900 + i * 780, lit: false, missed: false, grade: null });
  }
  return rings;
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }

// Small seeded RNG so ?seed= runs and screenshots are reproducible.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
