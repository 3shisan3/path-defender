export const APP_VERSION = "1.0.0";

export const GRID_COLS = 7;
export const GRID_ROWS = 9;

export const DEFAULT_START_CELL = { col: 3, row: 0 };
export const DEFAULT_GOAL_CELL = { col: 3, row: 8 };

export const TILE_EMPTY = 0;
export const TILE_WALL = 1;
export const TILE_TOWER = 2;
export const TILE_ROCK = 3;

export const COSTS = {
  wall: 10,
  tower: 25,
};

export const TOWER_SPEC = {
  range: 2.45,        // in grid cells
  damage: 22,
  fireInterval: 0.62, // seconds
  projectileSpeed: 12, // cells per second
};

export const ENEMY_VISUALS = {
  normal: {
    name: "步兵",
    color: "#f97316",
    radiusScale: 0.24,
    shape: "circle",
  },
  fast: {
    name: "疾行",
    color: "#facc15",
    radiusScale: 0.21,
    shape: "diamond",
  },
  tank: {
    name: "重甲",
    color: "#a855f7",
    radiusScale: 0.29,
    shape: "hex",
  },
  boss: {
    name: "攻城首领",
    color: "#f43f5e",
    radiusScale: 0.34,
    shape: "boss",
  },
};

export const COLORS = {
  bg: "#0b1220",
  cellA: "#132036",
  cellB: "#162640",
  cellBorder: "#233654",
  start: "#ef4444",
  startGlow: "rgba(239, 68, 68, 0.25)",
  goal: "#22c55e",
  goalGlow: "rgba(34, 197, 94, 0.25)",
  wallFill: "#475569",
  wallTop: "#64748b",
  wallStroke: "#94a3b8",
  rockFill: "#1e293b",
  rockTop: "#334155",
  rockStroke: "#475569",
  towerBase: "#1e3a5f",
  towerRing: "#38bdf8",
  towerBarrel: "#e0f2fe",
  pathLine: "rgba(56, 189, 248, 0.48)",
  pathPreviewOk: "rgba(250, 204, 21, 0.88)",
  validPreview: "rgba(34, 197, 94, 0.35)",
  invalidPreview: "rgba(239, 68, 68, 0.45)",
  rangeRing: "rgba(56, 189, 248, 0.22)",
  rangeStroke: "rgba(56, 189, 248, 0.65)",
  projectile: "#fde047",
};
