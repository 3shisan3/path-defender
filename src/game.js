import {
  COSTS,
  ENEMY_VISUALS,
  GRID_COLS,
  GRID_ROWS,
  TILE_EMPTY,
  TILE_ROCK,
  TILE_TOWER,
  TILE_WALL,
  TOWER_SPEC,
} from "./config.js";
import { LEVELS, flattenWaveQueue, getLevelByIndex } from "./levels.js";
import { findPath, inBounds } from "./pathfinding.js";

const MAX_PARTICLES = 120;
const MAX_FLOATING_TEXTS = 24;
const MAX_MUZZLE_FLASHES = 24;

let nextEntityId = 1;

export class PathDefenderGame {
  constructor({ storage, audio } = {}) {
    this.storage = storage || null;
    this.audio = audio || null;
    this.speedMultiplier = 1;
    this.levelIndex = 0;
    this.score = 0;
    this.levelStartScore = 0;
    this.levelScore = 0;
    this.bestScore = this.storage ? this.storage.getBestScore() : 0;
    this.newBestAchieved = false;
    this.totalKills = 0;
    this.levelKills = 0;
    this.maxPathLen = 0;
    this.pausedFrom = null;
    this.elapsed = 0;
    this.shakeTime = 0;
    this.gateFlash = 0;
    this.gridVersion = 0;
    this.tutorialDone = this.storage ? this.storage.isTutorialDone() : false;

    // Start on title screen with highest unlocked level previewed (default level 1)
    const initialIdx = this.storage
      ? Math.max(0, Math.min(LEVELS.length - 1, this.storage.getMaxUnlockedLevel() - 1))
      : 0;
    this.loadLevelBoard(initialIdx, { status: "title", resetRunScore: true });
  }

  get totalLevels() {
    return LEVELS.length;
  }

  get waves() {
    return this.level.waves;
  }

  get isPlaying() {
    return this.status === "prep" || this.status === "wave";
  }

  get isResultScreen() {
    return (
      this.status === "level_won" ||
      this.status === "campaign_won" ||
      this.status === "lost"
    );
  }

  loadLevelBoard(levelIndex, { status = "prep", resetRunScore = false, carryScore = null } = {}) {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
    this.level = getLevelByIndex(this.levelIndex);
    this.startCell = { ...this.level.start };
    this.goalCell = { ...this.level.goal };

    this.grid = Array.from({ length: GRID_ROWS }, () =>
      Array(GRID_COLS).fill(TILE_EMPTY)
    );
    for (const rock of this.level.rocks || []) {
      if (
        inBounds(rock.col, rock.row) &&
        !(rock.col === this.startCell.col && rock.row === this.startCell.row) &&
        !(rock.col === this.goalCell.col && rock.row === this.goalCell.row)
      ) {
        this.grid[rock.row][rock.col] = TILE_ROCK;
      }
    }

    if (resetRunScore) {
      this.score = 0;
      this.levelStartScore = 0;
      this.totalKills = 0;
      this.newBestAchieved = false;
    } else if (typeof carryScore === "number") {
      this.score = carryScore;
      this.levelStartScore = carryScore;
    } else {
      this.score = this.levelStartScore;
    }

    this.levelScore = 0;
    this.levelKills = 0;
    this.gold = this.level.initialGold;
    this.hp = this.level.initialHp;
    this.maxHp = this.level.initialHp;
    this.waveIndex = 0;
    this.status = status;
    this.pausedFrom = null;
    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.muzzleFlashes = [];
    this.tileAnims = new Map();
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.activeWave = null;
    this.shakeTime = 0;
    this.gateFlash = 0;
    this.wallsPlaced = 0;
    this.lastPlacedWall = null;
    this.inspectedTowerId = null;
    this.gridVersion += 1;
    this.path = findPath(this.grid, this.startCell, this.goalCell);
    this.maxPathLen = this.path ? this.path.length : 0;
    this.bestScore = Math.max(this.bestScore, this.storage ? this.storage.getBestScore() : 0);
    this.guideCacheKey = "";
    this.guideCache = null;

    if (status === "title") {
      this.toast = {
        text: `第 ${this.level.id} 关「${this.level.name}」· ${this.level.subtitle}`,
        timer: 0,
        tone: "info",
      };
    } else {
      this.toast = {
        text: this.getDefaultPrepToast(),
        timer: 0,
        tone: "info",
      };
    }
  }

  getDefaultPrepToast() {
    const guide = this.getGuideState();
    if (guide) {
      if (guide.step === "wall") {
        return "新手指引 ①：拖拽或点击闪光格放置「绕路块」，拉长敌军路线";
      }
      if (guide.step === "tower") {
        return "新手指引 ②：选中「哨戒塔」建在绕路块或路旁进行拦截";
      }
      if (guide.step === "wave") {
        return "新手指引 ③：防线已就绪！点击「开始第 1 波」迎战敌军";
      }
    }
    const nextWaveNum = Math.min(this.waveIndex + 1, this.waves.length);
    return `第 ${this.level.id} 关备战中：铺块绕路 / 部署炮塔，点击「开始第 ${nextWaveNum} 波」`;
  }

  /**
   * Non-blocking visual onboarding state for Level 1 Wave 1 prep.
   * Returns { step: "wall"|"tower"|"wave", targetCell, label } or null.
   */
  getGuideState() {
    if (
      this.tutorialDone ||
      this.status !== "prep" ||
      this.level.id !== 1 ||
      this.waveIndex !== 0
    ) {
      return null;
    }

    const key = `${this.gridVersion}|${this.wallsPlaced}|${this.towers.length}|${this.gold}`;
    if (key === this.guideCacheKey) {
      return this.guideCache;
    }
    this.guideCacheKey = key;

    if (this.towers.length > 0) {
      this.guideCache = {
        step: "wave",
        targetCell: null,
        label: "开始迎战",
      };
      return this.guideCache;
    }

    if (this.wallsPlaced === 0 && this.gold >= COSTS.wall) {
      let targetCell = null;
      const baseLen = this.path ? this.path.length : 0;
      if (this.path && this.path.length > 2) {
        const mid = Math.floor(this.path.length / 2);
        const candidates = [];
        for (let offset = 0; offset < this.path.length; offset++) {
          const idx1 = mid + offset;
          const idx2 = mid - offset;
          if (idx1 > 1 && idx1 < this.path.length - 2) candidates.push(this.path[idx1]);
          if (offset > 0 && idx2 > 1 && idx2 < this.path.length - 2) candidates.push(this.path[idx2]);
        }
        for (const c of candidates) {
          const check = this.evaluatePlacement("wall", c.col, c.row);
          if (check.valid && check.path && check.path.length >= baseLen) {
            targetCell = { col: c.col, row: c.row };
            break;
          }
        }
      }
      this.guideCache = {
        step: "wall",
        targetCell,
        label: "点此/拖入绕路块",
      };
      return this.guideCache;
    }

    if (this.gold >= COSTS.tower) {
      let targetCell = null;
      if (
        this.lastPlacedWall &&
        inBounds(this.lastPlacedWall.col, this.lastPlacedWall.row) &&
        this.grid[this.lastPlacedWall.row][this.lastPlacedWall.col] === TILE_WALL
      ) {
        targetCell = { ...this.lastPlacedWall };
      } else if (this.path && this.path.length > 2) {
        const mid = this.path[Math.floor(this.path.length / 2)];
        const neighbors = [
          { col: mid.col - 1, row: mid.row },
          { col: mid.col + 1, row: mid.row },
          { col: mid.col, row: mid.row },
        ];
        for (const n of neighbors) {
          if (this.evaluatePlacement("tower", n.col, n.row).valid) {
            targetCell = n;
            break;
          }
        }
      }
      this.guideCache = {
        step: "tower",
        targetCell,
        label: "点此建哨戒塔",
      };
      return this.guideCache;
    }

    this.guideCache = {
      step: "wave",
      targetCell: null,
      label: "开始迎战",
    };
    return this.guideCache;
  }

  inspectTowerAt(col, row) {
    const tower = this.towers.find((t) => t.col === col && t.row === row);
    if (!tower) {
      this.inspectedTowerId = null;
      return null;
    }
    this.inspectedTowerId = this.inspectedTowerId === tower.id ? null : tower.id;
    return this.inspectedTowerId ? tower : null;
  }

  getInspectedTower() {
    if (!this.inspectedTowerId) return null;
    return this.towers.find((t) => t.id === this.inspectedTowerId) || null;
  }

  selectLevel(levelIndex) {
    const target = getLevelByIndex(levelIndex);
    if (this.storage && !this.storage.isLevelUnlocked(target.id)) {
      this.playSound("invalid");
      return false;
    }
    this.playSound("uiClick");
    this.loadLevelBoard(levelIndex, { status: "title", resetRunScore: true });
    return true;
  }

  startGame(levelIndex = this.levelIndex) {
    const target = getLevelByIndex(levelIndex);
    if (this.storage && !this.storage.isLevelUnlocked(target.id)) {
      levelIndex = 0;
    }
    this.playSound("uiClick");
    this.loadLevelBoard(levelIndex, { status: "prep", resetRunScore: true });
    return true;
  }

  advanceToNextLevel() {
    if (this.levelIndex + 1 >= LEVELS.length) {
      return this.startGame(0);
    }
    this.playSound("uiClick");
    this.loadLevelBoard(this.levelIndex + 1, {
      status: "prep",
      resetRunScore: false,
      carryScore: this.score,
    });
    return true;
  }

  restartLevel() {
    this.playSound("uiClick");
    this.loadLevelBoard(this.levelIndex, {
      status: "prep",
      resetRunScore: false,
    });
    return true;
  }

  reset() {
    return this.restartLevel();
  }

  returnToTitle() {
    this.playSound("uiClick");
    this.loadLevelBoard(this.levelIndex, { status: "title", resetRunScore: true });
  }

  togglePause() {
    if (this.status === "prep" || this.status === "wave") {
      this.pausedFrom = this.status;
      this.status = "paused";
      this.inspectedTowerId = null;
      this.playSound("uiClick");
      this.setToast("战斗已暂停，按 P / Esc 或点击「继续」恢复", "info", 0);
      return true;
    }
    if (this.status === "paused") {
      this.status = this.pausedFrom || "prep";
      this.pausedFrom = null;
      this.playSound("uiClick");
      this.setToast("战斗恢复！", "info", 1.5);
      return true;
    }
    return false;
  }

  pauseIfActive() {
    if (this.status === "wave") {
      this.pausedFrom = "wave";
      this.status = "paused";
      this.inspectedTowerId = null;
      this.setToast("切回前台后点击「继续」恢复波次", "info", 0);
      return true;
    }
    return false;
  }

  playSound(name) {
    if (this.audio) {
      this.audio.play(name);
    }
  }

  addScore(points) {
    const pts = Math.max(0, Math.floor(points));
    if (pts <= 0) return;
    this.score += pts;
    this.levelScore += pts;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.newBestAchieved = true;
      if (this.storage) {
        this.storage.recordScore(this.score);
      }
    }
  }

  setToast(text, tone = "info", duration = 2.6) {
    this.toast = { text, timer: duration, tone };
  }

  toggleSpeed() {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
    this.playSound("uiClick");
    return this.speedMultiplier;
  }

  isStartOrGoal(col, row) {
    return (
      (col === this.startCell.col && row === this.startCell.row) ||
      (col === this.goalCell.col && row === this.goalCell.row)
    );
  }

  hasEnemyNearCell(col, row) {
    const cx = col + 0.5;
    const cy = row + 0.5;
    for (const e of this.enemies) {
      if (Math.abs(e.x - cx) < 0.62 && Math.abs(e.y - cy) < 0.62) {
        return true;
      }
    }
    return false;
  }

  /**
   * Evaluate whether placing `type` ('wall' | 'tower') at (col, row) is legal,
   * and return preview A* path if valid.
   */
  evaluatePlacement(type, col, row) {
    if (!this.isPlaying) {
      return { valid: false, reason: "当前非建造状态", path: null };
    }
    if (!inBounds(col, row)) {
      return { valid: false, reason: "超出网格范围", path: null };
    }
    if (this.isStartOrGoal(col, row)) {
      return { valid: false, reason: "起点与城门不可占用", path: null };
    }

    const currentTile = this.grid[row][col];
    if (currentTile === TILE_ROCK) {
      return { valid: false, reason: "天然岩障不可建造", path: null };
    }

    const cost = COSTS[type];
    if (this.gold < cost) {
      return { valid: false, reason: `金币不足（需要 ${cost}）`, path: null };
    }

    if (type === "wall") {
      if (currentTile !== TILE_EMPTY) {
        return { valid: false, reason: "该格已有建筑", path: null };
      }
      if (this.hasEnemyNearCell(col, row)) {
        return { valid: false, reason: "敌人正在此格通过", path: null };
      }
      const nextPath = findPath(this.grid, this.startCell, this.goalCell, { col, row });
      if (!nextPath) {
        return { valid: false, reason: "不能完全封死进攻路线", path: null };
      }
      for (const e of this.enemies) {
        const ec = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(e.x)));
        const er = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(e.y)));
        const ep = findPath(this.grid, { col: ec, row: er }, this.goalCell, { col, row });
        if (!ep) {
          return { valid: false, reason: "不能困住行进中的敌人", path: null };
        }
      }
      return { valid: true, reason: "", path: nextPath };
    }

    if (type === "tower") {
      if (currentTile === TILE_TOWER) {
        return { valid: false, reason: "该格已有炮塔", path: null };
      }
      if (currentTile === TILE_WALL) {
        return { valid: true, reason: "", path: this.path };
      }
      if (this.hasEnemyNearCell(col, row)) {
        return { valid: false, reason: "敌人正在此格通过", path: null };
      }
      const nextPath = findPath(this.grid, this.startCell, this.goalCell, { col, row });
      if (!nextPath) {
        return { valid: false, reason: "不能完全封死进攻路线", path: null };
      }
      for (const e of this.enemies) {
        const ec = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(e.x)));
        const er = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(e.y)));
        const ep = findPath(this.grid, { col: ec, row: er }, this.goalCell, { col, row });
        if (!ep) {
          return { valid: false, reason: "不能困住行进中的敌人", path: null };
        }
      }
      return { valid: true, reason: "", path: nextPath };
    }

    return { valid: false, reason: "未知地块类型", path: null };
  }

  placeTile(type, col, row) {
    const check = this.evaluatePlacement(type, col, row);
    if (!check.valid) {
      this.playSound("invalid");
      this.setToast(check.reason, "warn", 2.0);
      return false;
    }

    const oldLen = this.path ? this.path.length : 0;
    const cost = COSTS[type];
    this.gold -= cost;
    this.gridVersion += 1;
    this.inspectedTowerId = null;
    this.tileAnims.set(`${col},${row}`, { age: 0, duration: 0.22 });

    if (type === "wall") {
      this.grid[row][col] = TILE_WALL;
      this.wallsPlaced += 1;
      this.lastPlacedWall = { col, row };
      this.path = check.path;
      this.rerouteActiveEnemies();
      const newLen = this.path.length;
      if (newLen > this.maxPathLen) this.maxPathLen = newLen;
      this.playSound("placeWall");
      if (newLen > oldLen) {
        this.spawnFloatingText(col + 0.5, row + 0.35, `路线+${newLen - oldLen}`, "#4ade80");
        this.setToast(`铺路成功！路线拉长：${oldLen} → ${newLen} 格`, "good", 2.0);
      } else {
        this.setToast(`已放置绕路块（当前路线 ${newLen} 格）`, "info", 1.6);
      }
    } else if (type === "tower") {
      const wasEmpty = this.grid[row][col] === TILE_EMPTY;
      this.grid[row][col] = TILE_TOWER;
      this.towers.push({
        id: nextEntityId++,
        col,
        row,
        x: col + 0.5,
        y: row + 0.5,
        angle: Math.PI / 2,
        cooldown: 0,
        range: TOWER_SPEC.range,
        damage: TOWER_SPEC.damage,
        fireInterval: TOWER_SPEC.fireInterval,
        recoil: 0,
      });
      if (wasEmpty) {
        this.path = check.path;
        this.rerouteActiveEnemies();
        if (this.path && this.path.length > this.maxPathLen) {
          this.maxPathLen = this.path.length;
        }
      }
      this.playSound("placeTower");
      this.spawnFloatingText(col + 0.5, row + 0.35, "哨戒塔就绪", "#38bdf8");
      this.setToast("炮塔部署完成！进入射程自动开火", "good", 1.8);
    }

    this.spawnBurst(col + 0.5, row + 0.5, type === "tower" ? "#38bdf8" : "#94a3b8", 8);
    return true;
  }

  rerouteActiveEnemies() {
    for (const e of this.enemies) {
      const ec = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(e.x)));
      const er = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(e.y)));
      const ep = findPath(this.grid, { col: ec, row: er }, this.goalCell);
      if (ep && ep.length > 0) {
        e.path = ep;
        e.pathIndex = ep.length > 1 ? 1 : 0;
      }
    }
  }

  startNextWave() {
    if (this.status !== "prep") return false;
    if (this.waveIndex >= this.waves.length) return false;

    if (!this.tutorialDone) {
      this.tutorialDone = true;
      this.guideCacheKey = "";
      this.guideCache = null;
      if (this.storage) {
        this.storage.markTutorialDone();
      }
    }

    this.inspectedTowerId = null;
    this.activeWave = this.waves[this.waveIndex];
    this.spawnQueue = flattenWaveQueue(this.activeWave);
    this.spawnTimer = 0.12;
    this.status = "wave";
    this.playSound("waveStart");
    const label = this.activeWave.label ? `「${this.activeWave.label}」` : "";
    this.setToast(
      `第 ${this.activeWave.id}/${this.waves.length} 波${label}来袭！`,
      "info",
      2.2
    );
    return true;
  }

  spawnEnemy(spec) {
    const path = this.path
      ? this.path.map((p) => ({ ...p }))
      : findPath(this.grid, this.startCell, this.goalCell);
    if (!path || path.length === 0) return;

    const visual = ENEMY_VISUALS[spec.type] || ENEMY_VISUALS.normal;
    this.enemies.push({
      id: nextEntityId++,
      type: spec.type || "normal",
      x: this.startCell.col + 0.5,
      y: this.startCell.row + 0.5,
      hp: spec.hp,
      maxHp: spec.hp,
      speed: spec.speed,
      goldReward: spec.goldReward,
      scoreReward: spec.scoreReward,
      color: visual.color,
      radiusScale: visual.radiusScale,
      shape: visual.shape,
      path,
      pathIndex: path.length > 1 ? 1 : 0,
      hitFlash: 0,
    });
  }

  spawnBurst(x, y, color, count = 6) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 1.2 + Math.random() * 2.2;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.32 + Math.random() * 0.2,
        maxLife: 0.52,
        color,
        radius: 2 + Math.random() * 2,
      });
    }
    if (this.particles.length > MAX_PARTICLES) {
      this.particles.splice(0, this.particles.length - MAX_PARTICLES);
    }
  }

  spawnFloatingText(x, y, text, color = "#f8fafc") {
    this.floatingTexts.push({
      x: Math.max(0.7, Math.min(GRID_COLS - 0.7, x)),
      y: Math.max(0.5, Math.min(GRID_ROWS - 0.4, y)),
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
    if (this.floatingTexts.length > MAX_FLOATING_TEXTS) {
      this.floatingTexts.shift();
    }
  }

  spawnMuzzleFlash(x, y) {
    this.muzzleFlashes.push({ x, y, life: 0.1, maxLife: 0.1 });
    if (this.muzzleFlashes.length > MAX_MUZZLE_FLASHES) {
      this.muzzleFlashes.shift();
    }
  }

  update(rawDt) {
    if (this.status === "paused") {
      return;
    }

    const dt = rawDt * (this.status === "wave" ? this.speedMultiplier : 1);
    this.elapsed += dt;

    if (this.toast.timer > 0) {
      this.toast.timer = Math.max(0, this.toast.timer - rawDt);
      if (this.toast.timer === 0 && this.status === "prep") {
        this.toast = {
          text: this.getDefaultPrepToast(),
          timer: 0,
          tone: "info",
        };
      }
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - rawDt);
    }

    if (this.gateFlash > 0) {
      this.gateFlash = Math.max(0, this.gateFlash - rawDt * 2.5);
    }

    // Update tile placement pop animations
    if (this.tileAnims.size > 0) {
      for (const [k, anim] of this.tileAnims.entries()) {
        anim.age += rawDt;
        if (anim.age >= anim.duration) {
          this.tileAnims.delete(k);
        }
      }
    }

    // Update muzzle flashes
    for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
      this.muzzleFlashes[i].life -= dt;
      if (this.muzzleFlashes[i].life <= 0) {
        this.muzzleFlashes.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // Update floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 0.75 * rawDt;
      ft.life -= rawDt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }

    if (this.status !== "wave") return;

    // 1. Spawn enemies
    if (this.spawnQueue.length > 0 && this.activeWave) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const nextSpec = this.spawnQueue.shift();
        if (nextSpec) {
          this.spawnEnemy(nextSpec);
          this.spawnTimer = nextSpec.interval || 0.7;
        }
      }
    }

    // 2. Move enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      let remaining = e.speed * dt;
      let leaked = false;

      while (remaining > 0) {
        const targetCell = e.path[e.pathIndex];
        if (!targetCell) {
          leaked = true;
          break;
        }
        const tx = targetCell.col + 0.5;
        const ty = targetCell.row + 0.5;
        const dx = tx - e.x;
        const dy = ty - e.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= remaining) {
          e.x = tx;
          e.y = ty;
          remaining -= dist;
          e.pathIndex += 1;
          if (e.pathIndex >= e.path.length) {
            leaked = true;
            break;
          }
        } else {
          e.x += (dx / dist) * remaining;
          e.y += (dy / dist) * remaining;
          remaining = 0;
        }
      }

      if (leaked) {
        const leakDamage = e.type === "boss" ? 2 : 1;
        this.enemies.splice(i, 1);
        this.hp = Math.max(0, this.hp - leakDamage);
        this.shakeTime = 0.22;
        this.gateFlash = 1;
        this.playSound("leak");
        this.spawnBurst(this.goalCell.col + 0.5, this.goalCell.row + 0.5, "#ef4444", 12);
        this.spawnFloatingText(
          this.goalCell.col + 0.5,
          this.goalCell.row + 0.3,
          `-${leakDamage} 血`,
          "#f87171"
        );
        this.setToast(`漏怪！城门受损 -${leakDamage}，剩余血量 ${this.hp}`, "danger", 2.0);
        if (this.hp <= 0) {
          this.status = "lost";
          this.enemies = [];
          this.projectiles = [];
          this.spawnQueue = [];
          if (this.storage) {
            this.storage.recordScore(this.score);
          }
          this.playSound("gameOver");
          this.setToast("城门失守！可重新挑战本关或返回主菜单", "danger", 0);
          return;
        }
      }
    }

    // 3. Towers aim and shoot
    for (const t of this.towers) {
      if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 5);

      let target = null;
      let bestProgress = -1;

      for (const e of this.enemies) {
        const d = Math.hypot(e.x - t.x, e.y - t.y);
        if (d <= t.range) {
          const progress = e.pathIndex / Math.max(1, e.path.length);
          if (progress > bestProgress) {
            bestProgress = progress;
            target = e;
          }
        }
      }

      if (target) {
        t.angle = Math.atan2(target.y - t.y, target.x - t.x);
        if (t.cooldown <= 0) {
          t.cooldown = t.fireInterval;
          t.recoil = 1;
          const mx = t.x + Math.cos(t.angle) * 0.28;
          const my = t.y + Math.sin(t.angle) * 0.28;
          this.playSound("shoot");
          this.spawnMuzzleFlash(mx, my);
          this.projectiles.push({
            x: mx,
            y: my,
            prevX: mx,
            prevY: my,
            targetId: target.id,
            lastTx: target.x,
            lastTy: target.y,
            damage: t.damage,
            speed: TOWER_SPEC.projectileSpeed,
          });
        }
      }
    }

    // 4. Update projectiles (with O(1) enemy lookup)
    let enemyMap = null;
    if (this.projectiles.length > 0 && this.enemies.length > 0) {
      enemyMap = new Map();
      for (const e of this.enemies) {
        enemyMap.set(e.id, e);
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.prevX = pr.x;
      pr.prevY = pr.y;
      const target = enemyMap ? enemyMap.get(pr.targetId) : null;
      const tx = target ? target.x : pr.lastTx;
      const ty = target ? target.y : pr.lastTy;
      if (target) {
        pr.lastTx = tx;
        pr.lastTy = ty;
      }

      const dx = tx - pr.x;
      const dy = ty - pr.y;
      const dist = Math.hypot(dx, dy);
      const step = pr.speed * dt;

      if (dist <= step + 0.12) {
        if (target && target.hp > 0) {
          target.hp -= pr.damage;
          target.hitFlash = 0.12;
          this.spawnBurst(target.x, target.y, "#fde047", 4);
          if (target.hp <= 0) {
            const idx = this.enemies.indexOf(target);
            if (idx !== -1) this.enemies.splice(idx, 1);
            if (enemyMap) enemyMap.delete(target.id);
            this.gold += target.goldReward;
            this.addScore(target.scoreReward);
            this.levelKills += 1;
            this.totalKills += 1;
            this.playSound("kill");
            this.spawnBurst(target.x, target.y, target.color, 9);
            this.spawnFloatingText(target.x, target.y - 0.15, `+${target.goldReward}金`, "#fde047");
          }
        }
        this.projectiles.splice(i, 1);
      } else {
        pr.x += (dx / dist) * step;
        pr.y += (dy / dist) * step;
      }
    }

    // 5. Check wave completion
    if (this.spawnQueue.length === 0 && this.enemies.length === 0) {
      const pathBonus = (this.path ? this.path.length : 0) * 4;
      if (this.activeWave) {
        this.gold += this.activeWave.clearGold;
        this.addScore(this.activeWave.clearScore + pathBonus);
      }
      this.waveIndex += 1;
      this.activeWave = null;
      this.projectiles = [];

      if (this.waveIndex >= this.waves.length) {
        const hpBonus = this.hp * 25;
        this.addScore(hpBonus);
        if (this.storage) {
          this.storage.recordLevelClear(this.level.id);
          this.storage.recordScore(this.score);
        }
        this.playSound("levelWin");
        if (this.levelIndex + 1 < LEVELS.length) {
          this.status = "level_won";
          this.setToast(
            `第 ${this.level.id} 关守城成功！血量奖励 +${hpBonus} 分`,
            "good",
            0
          );
        } else {
          this.status = "campaign_won";
          this.setToast(
            `全关卡通关！最终总分 ${this.score}`,
            "good",
            0
          );
        }
      } else {
        this.status = "prep";
        this.playSound("waveClear");
        this.setToast(
          `第 ${this.waveIndex} 波击退！路线加分 +${pathBonus}，备战第 ${this.waveIndex + 1} 波`,
          "good",
          3.2
        );
      }
    }
  }
}
