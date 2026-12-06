export const LEVELS = [
  {
    id: 1,
    name: "边塞前哨",
    subtitle: "开阔沙盘 · 学习绕路与布塔",
    start: { col: 3, row: 0 },
    goal: { col: 3, row: 8 },
    initialGold: 95,
    initialHp: 5,
    rocks: [
      { col: 1, row: 4 },
      { col: 5, row: 4 },
    ],
    waves: [
      {
        id: 1,
        label: "斥候先遣",
        groups: [
          { type: "normal", count: 5, hp: 44, speed: 1.5, interval: 0.85, goldReward: 10, scoreReward: 12 },
        ],
        clearGold: 28,
        clearScore: 50,
      },
      {
        id: 2,
        label: "轻骑突袭",
        groups: [
          { type: "normal", count: 5, hp: 60, speed: 1.62, interval: 0.78, goldReward: 11, scoreReward: 15 },
          { type: "fast", count: 3, hp: 36, speed: 2.18, interval: 0.56, goldReward: 12, scoreReward: 18 },
        ],
        clearGold: 32,
        clearScore: 80,
      },
      {
        id: 3,
        label: "重甲压境",
        groups: [
          { type: "normal", count: 5, hp: 76, speed: 1.68, interval: 0.72, goldReward: 12, scoreReward: 18 },
          { type: "fast", count: 3, hp: 46, speed: 2.25, interval: 0.52, goldReward: 14, scoreReward: 22 },
          { type: "tank", count: 1, hp: 175, speed: 1.12, interval: 1.0, goldReward: 26, scoreReward: 45 },
        ],
        clearGold: 45,
        clearScore: 130,
      },
    ],
  },
  {
    id: 2,
    name: "断崖隘口",
    subtitle: "中路巨岩 · 巧用折返拉长路线",
    start: { col: 1, row: 0 },
    goal: { col: 5, row: 8 },
    initialGold: 105,
    initialHp: 5,
    rocks: [
      { col: 3, row: 2 },
      { col: 3, row: 3 },
      { col: 2, row: 5 },
      { col: 4, row: 5 },
    ],
    waves: [
      {
        id: 1,
        label: "前锋试探",
        groups: [
          { type: "normal", count: 6, hp: 56, speed: 1.6, interval: 0.78, goldReward: 10, scoreReward: 15 },
        ],
        clearGold: 28,
        clearScore: 60,
      },
      {
        id: 2,
        label: "疾风穿插",
        groups: [
          { type: "fast", count: 6, hp: 44, speed: 2.28, interval: 0.55, goldReward: 12, scoreReward: 20 },
          { type: "normal", count: 4, hp: 74, speed: 1.68, interval: 0.7, goldReward: 12, scoreReward: 18 },
        ],
        clearGold: 34,
        clearScore: 95,
      },
      {
        id: 3,
        label: "铁甲推进",
        groups: [
          { type: "tank", count: 2, hp: 195, speed: 1.12, interval: 1.25, goldReward: 24, scoreReward: 45 },
          { type: "normal", count: 6, hp: 82, speed: 1.72, interval: 0.68, goldReward: 12, scoreReward: 20 },
        ],
        clearGold: 38,
        clearScore: 120,
      },
      {
        id: 4,
        label: "合围总攻",
        groups: [
          { type: "fast", count: 5, hp: 54, speed: 2.35, interval: 0.48, goldReward: 13, scoreReward: 22 },
          { type: "tank", count: 2, hp: 230, speed: 1.15, interval: 1.15, goldReward: 28, scoreReward: 55 },
          { type: "normal", count: 5, hp: 96, speed: 1.76, interval: 0.62, goldReward: 14, scoreReward: 24 },
        ],
        clearGold: 50,
        clearScore: 160,
      },
    ],
  },
  {
    id: 3,
    name: "迷雾峡谷",
    subtitle: "错落岩壁 · 构筑交叉火力网",
    start: { col: 5, row: 0 },
    goal: { col: 1, row: 8 },
    initialGold: 115,
    initialHp: 5,
    rocks: [
      { col: 1, row: 2 },
      { col: 2, row: 2 },
      { col: 4, row: 4 },
      { col: 5, row: 4 },
      { col: 2, row: 6 },
    ],
    waves: [
      {
        id: 1,
        label: "峡谷先锋",
        groups: [
          { type: "normal", count: 7, hp: 68, speed: 1.65, interval: 0.72, goldReward: 11, scoreReward: 16 },
          { type: "fast", count: 3, hp: 46, speed: 2.3, interval: 0.52, goldReward: 12, scoreReward: 20 },
        ],
        clearGold: 30,
        clearScore: 75,
      },
      {
        id: 2,
        label: "双甲护航",
        groups: [
          { type: "tank", count: 2, hp: 225, speed: 1.14, interval: 1.2, goldReward: 26, scoreReward: 50 },
          { type: "fast", count: 6, hp: 52, speed: 2.35, interval: 0.48, goldReward: 13, scoreReward: 22 },
        ],
        clearGold: 36,
        clearScore: 110,
      },
      {
        id: 3,
        label: "疾行狂潮",
        groups: [
          { type: "fast", count: 9, hp: 60, speed: 2.42, interval: 0.44, goldReward: 13, scoreReward: 24 },
          { type: "normal", count: 6, hp: 100, speed: 1.78, interval: 0.6, goldReward: 14, scoreReward: 24 },
        ],
        clearGold: 42,
        clearScore: 145,
      },
      {
        id: 4,
        label: "重装破阵",
        groups: [
          { type: "tank", count: 3, hp: 270, speed: 1.16, interval: 1.1, goldReward: 30, scoreReward: 65 },
          { type: "normal", count: 6, hp: 115, speed: 1.82, interval: 0.56, goldReward: 15, scoreReward: 26 },
          { type: "fast", count: 5, hp: 64, speed: 2.45, interval: 0.44, goldReward: 15, scoreReward: 26 },
        ],
        clearGold: 55,
        clearScore: 200,
      },
    ],
  },
  {
    id: 4,
    name: "终焉王城",
    subtitle: "五波死守 · 击退攻城首领",
    start: { col: 3, row: 0 },
    goal: { col: 3, row: 8 },
    initialGold: 125,
    initialHp: 5,
    rocks: [
      { col: 2, row: 2 },
      { col: 4, row: 2 },
      { col: 3, row: 4 },
      { col: 1, row: 6 },
      { col: 5, row: 6 },
    ],
    waves: [
      {
        id: 1,
        label: "王城警戒",
        groups: [
          { type: "normal", count: 8, hp: 78, speed: 1.7, interval: 0.68, goldReward: 11, scoreReward: 18 },
          { type: "fast", count: 4, hp: 52, speed: 2.35, interval: 0.5, goldReward: 12, scoreReward: 22 },
        ],
        clearGold: 32,
        clearScore: 90,
      },
      {
        id: 2,
        label: "破城重骑",
        groups: [
          { type: "tank", count: 3, hp: 250, speed: 1.16, interval: 1.15, goldReward: 28, scoreReward: 55 },
          { type: "normal", count: 6, hp: 102, speed: 1.78, interval: 0.6, goldReward: 14, scoreReward: 24 },
        ],
        clearGold: 38,
        clearScore: 130,
      },
      {
        id: 3,
        label: "闪袭兵团",
        groups: [
          { type: "fast", count: 11, hp: 66, speed: 2.46, interval: 0.4, goldReward: 14, scoreReward: 25 },
          { type: "tank", count: 2, hp: 280, speed: 1.18, interval: 1.05, goldReward: 30, scoreReward: 65 },
        ],
        clearGold: 44,
        clearScore: 170,
      },
      {
        id: 4,
        label: "铁壁连营",
        groups: [
          { type: "tank", count: 4, hp: 310, speed: 1.18, interval: 1.0, goldReward: 32, scoreReward: 70 },
          { type: "fast", count: 7, hp: 74, speed: 2.5, interval: 0.42, goldReward: 15, scoreReward: 28 },
        ],
        clearGold: 52,
        clearScore: 210,
      },
      {
        id: 5,
        label: "首领决战",
        groups: [
          { type: "fast", count: 6, hp: 78, speed: 2.5, interval: 0.42, goldReward: 15, scoreReward: 28 },
          { type: "boss", count: 1, hp: 760, speed: 0.96, interval: 1.2, goldReward: 80, scoreReward: 220 },
          { type: "tank", count: 2, hp: 320, speed: 1.18, interval: 0.95, goldReward: 34, scoreReward: 75 },
          { type: "fast", count: 6, hp: 82, speed: 2.55, interval: 0.4, goldReward: 16, scoreReward: 30 },
        ],
        clearGold: 80,
        clearScore: 320,
      },
    ],
  },
];

export function getLevelByIndex(index) {
  const safe = Math.max(0, Math.min(LEVELS.length - 1, index));
  return LEVELS[safe];
}

export function flattenWaveQueue(wave) {
  const queue = [];
  if (!wave || !Array.isArray(wave.groups)) return queue;
  for (const g of wave.groups) {
    for (let i = 0; i < g.count; i++) {
      queue.push({
        type: g.type || "normal",
        hp: g.hp,
        speed: g.speed,
        interval: g.interval,
        goldReward: g.goldReward,
        scoreReward: g.scoreReward,
      });
    }
  }
  return queue;
}
