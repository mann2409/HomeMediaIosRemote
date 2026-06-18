// Deterministic duotone gradient selection keyed by a stable seed (itemId).
// Same seed always maps to the same gradient so each title is visually stable.

export type Gradient = {
  colors: [string, string, ...string[]];
  start: { x: number; y: number };
  end: { x: number; y: number };
};

const PRESETS: Gradient[] = [
  // Violet / indigo
  {
    colors: ["#7c5cff", "#9d6bff", "#5b3fd6"],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
  },
  // Teal / emerald
  {
    colors: ["#0e6b5e", "#13b89a", "#0a4a44"],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
  },
  // Crimson / rose
  {
    colors: ["#b8265a", "#e0556f", "#7d1f44"],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
  },
];

function hashSeed(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h << 5) - h + seed.charCodeAt(i);
    h |= 0; // force 32-bit int
  }
  return Math.abs(h);
}

export function gradientForSeed(seed: string): Gradient {
  const idx = hashSeed(seed) % PRESETS.length;
  return PRESETS[idx];
}
