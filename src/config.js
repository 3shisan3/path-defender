export const GRID_COLS = 7;
export const GRID_ROWS = 9;

export const START_CELL = { col: 3, row: 0 };
export const GOAL_CELL = { col: 3, row: 8 };

export const TILE_EMPTY = 0;
export const TILE_WALL = 1;
export const TILE_TOWER = 2;

export const INITIAL_GOLD = 90;
export const INITIAL_HP = 5;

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

export const WAVES = [
  {
    id: 1,
    count: 5,
    hp: 45,
    speed: 1.55,
    interval: 0.85,
    goldReward: 10,
    scoreReward: 10,
    clearGold: 25,
    clearScore: 50,
    color: "#f97316",
  },
  {
    id: 2,
    count: 7,
    hp: 70,
    speed: 1.7,
    interval: 0.72,
    goldReward: 12,
    scoreReward: 15,
    clearGold: 30,
    clearScore: 80,
    color: "#ef4444",
  },
  {
    id: 3,
    count: 9,
    hp: 105,
    speed: 1.8,
    interval: 0.65,
    goldReward: 15,
    scoreReward: 20,
    clearGold: 40,
    clearScore: 120,
    color: "#ec4899",
  },
];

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
  towerBase: "#1e3a5f",
  towerRing: "#38bdf8",
  towerBarrel: "#e0f2fe",
  pathLine: "rgba(56, 189, 248, 0.45)",
  pathPreviewOk: "rgba(250, 204, 21, 0.85)",
  validPreview: "rgba(34, 197, 94, 0.35)",
  invalidPreview: "rgba(239, 68, 68, 0.45)",
  rangeRing: "rgba(56, 189, 248, 0.22)",
  rangeStroke: "rgba(56, 189, 248, 0.65)",
  projectile: "#fde047",
};
