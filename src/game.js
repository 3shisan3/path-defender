import {
  COSTS,
  GOAL_CELL,
  GRID_COLS,
  GRID_ROWS,
  INITIAL_GOLD,
  INITIAL_HP,
  START_CELL,
  TILE_EMPTY,
  TILE_TOWER,
  TILE_WALL,
  TOWER_SPEC,
  WAVES,
} from "./config.js";
import { findPath, inBounds } from "./pathfinding.js";

let nextEntityId = 1;

export class PathDefenderGame {
  constructor() {
    this.speedMultiplier = 1;
    this.reset();
  }

  reset() {
    this.grid = Array.from({ length: GRID_ROWS }, () =>
      Array(GRID_COLS).fill(TILE_EMPTY)
    );
    this.gold = INITIAL_GOLD;
    this.hp = INITIAL_HP;
    this.maxHp = INITIAL_HP;
    this.score = 0;
    this.kills = 0;
    this.waveIndex = 0; // 0-based index into WAVES
    this.status = "prep"; // 'prep' | 'wave' | 'won' | 'lost'
    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.spawnQueue = 0;
    this.spawnTimer = 0;
    this.activeWave = null;
    this.path = findPath(this.grid, START_CELL, GOAL_CELL);
    this.toast = { text: "拖拽下方地块到网格拉长敌人路线，点击「开始波次」迎战", timer: 0, tone: "info" };
    this.elapsed = 0;
  }

  setToast(text, tone = "info", duration = 2.6) {
    this.toast = { text, timer: duration, tone };
  }

  toggleSpeed() {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
    return this.speedMultiplier;
  }

  isStartOrGoal(col, row) {
    return (
      (col === START_CELL.col && row === START_CELL.row) ||
      (col === GOAL_CELL.col && row === GOAL_CELL.row)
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
    if (this.status === "won" || this.status === "lost") {
      return { valid: false, reason: "本局已结束，请先重开", path: null };
    }
    if (!inBounds(col, row)) {
      return { valid: false, reason: "超出网格范围", path: null };
    }
    if (this.isStartOrGoal(col, row)) {
      return { valid: false, reason: "起点与城门不可占用", path: null };
    }

    const cost = COSTS[type];
    if (this.gold < cost) {
      return { valid: false, reason: `金币不足（需要 ${cost}）`, path: null };
    }

    const currentTile = this.grid[row][col];

    if (type === "wall") {
      if (currentTile !== TILE_EMPTY) {
        return { valid: false, reason: "该格已有建筑", path: null };
      }
      if (this.hasEnemyNearCell(col, row)) {
        return { valid: false, reason: "敌人正在此格通过", path: null };
      }
      const nextPath = findPath(this.grid, START_CELL, GOAL_CELL, { col, row });
      if (!nextPath) {
        return { valid: false, reason: "不能完全封死进攻路线", path: null };
      }
      // Also ensure every active enemy can still reach goal
      for (const e of this.enemies) {
        const ec = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(e.x)));
        const er = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(e.y)));
        const ep = findPath(this.grid, { col: ec, row: er }, GOAL_CELL, { col, row });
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
        // Placing a tower on an existing wall upgrades that wall into a turret platform without altering path
        return { valid: true, reason: "", path: this.path };
      }
      // Placing a tower on empty tile also blocks path like a wall
      if (this.hasEnemyNearCell(col, row)) {
        return { valid: false, reason: "敌人正在此格通过", path: null };
      }
      const nextPath = findPath(this.grid, START_CELL, GOAL_CELL, { col, row });
      if (!nextPath) {
        return { valid: false, reason: "不能完全封死进攻路线", path: null };
      }
      for (const e of this.enemies) {
        const ec = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(e.x)));
        const er = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(e.y)));
        const ep = findPath(this.grid, { col: ec, row: er }, GOAL_CELL, { col, row });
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
      this.setToast(check.reason, "warn", 2.0);
      return false;
    }

    const oldLen = this.path ? this.path.length : 0;
    const cost = COSTS[type];
    this.gold -= cost;

    if (type === "wall") {
      this.grid[row][col] = TILE_WALL;
      this.path = check.path;
      this.rerouteActiveEnemies();
      const newLen = this.path.length;
      if (newLen > oldLen) {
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
      }
      this.setToast("炮塔部署完成！进入射程自动开火", "good", 1.8);
    }

    this.spawnBurst(col + 0.5, row + 0.5, type === "tower" ? "#38bdf8" : "#94a3b8", 8);
    return true;
  }

  rerouteActiveEnemies() {
    for (const e of this.enemies) {
      const ec = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(e.x)));
      const er = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(e.y)));
      const ep = findPath(this.grid, { col: ec, row: er }, GOAL_CELL);
      if (ep && ep.length > 0) {
        e.path = ep;
        e.pathIndex = ep.length > 1 ? 1 : 0;
      }
    }
  }

  startNextWave() {
    if (this.status !== "prep") return false;
    if (this.waveIndex >= WAVES.length) return false;

    this.activeWave = WAVES[this.waveIndex];
    this.spawnQueue = this.activeWave.count;
    this.spawnTimer = 0.15;
    this.status = "wave";
    this.setToast(`第 ${this.activeWave.id}/${WAVES.length} 波来袭！`, "info", 2.0);
    return true;
  }

  spawnEnemy(wave) {
    const path = this.path ? this.path.map((p) => ({ ...p })) : findPath(this.grid, START_CELL, GOAL_CELL);
    if (!path || path.length === 0) return;

    this.enemies.push({
      id: nextEntityId++,
      x: START_CELL.col + 0.5,
      y: START_CELL.row + 0.5,
      hp: wave.hp,
      maxHp: wave.hp,
      speed: wave.speed,
      goldReward: wave.goldReward,
      scoreReward: wave.scoreReward,
      color: wave.color,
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
  }

  update(rawDt) {
    const dt = rawDt * this.speedMultiplier;
    this.elapsed += dt;

    if (this.toast.timer > 0) {
      this.toast.timer = Math.max(0, this.toast.timer - rawDt);
    }

    // Update particles even after win/lose for smooth visuals
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    if (this.status !== "wave") return;

    // 1. Spawn enemies
    if (this.spawnQueue > 0 && this.activeWave) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnEnemy(this.activeWave);
        this.spawnQueue -= 1;
        this.spawnTimer = this.activeWave.interval;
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
        this.enemies.splice(i, 1);
        this.hp = Math.max(0, this.hp - 1);
        this.spawnBurst(GOAL_CELL.col + 0.5, GOAL_CELL.row + 0.5, "#ef4444", 10);
        this.setToast(`漏怪！城门受损，剩余血量 ${this.hp}`, "danger", 2.0);
        if (this.hp <= 0) {
          this.status = "lost";
          this.enemies = [];
          this.projectiles = [];
          this.setToast("城门失守！点击「重开」再来一局", "danger", 0);
          return;
        }
      }
    }

    // 3. Towers aim and shoot
    for (const t of this.towers) {
      if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 5);

      // Pick enemy furthest along its path within range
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
          this.projectiles.push({
            x: t.x + Math.cos(t.angle) * 0.25,
            y: t.y + Math.sin(t.angle) * 0.25,
            targetId: target.id,
            lastTx: target.x,
            lastTy: target.y,
            damage: t.damage,
            speed: TOWER_SPEC.projectileSpeed,
          });
        }
      }
    }

    // 4. Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      const target = this.enemies.find((e) => e.id === pr.targetId);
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
        if (target) {
          target.hp -= pr.damage;
          target.hitFlash = 0.12;
          this.spawnBurst(target.x, target.y, "#fde047", 4);
          if (target.hp <= 0) {
            const idx = this.enemies.indexOf(target);
            if (idx !== -1) this.enemies.splice(idx, 1);
            this.gold += target.goldReward;
            this.score += target.scoreReward;
            this.kills += 1;
            this.spawnBurst(target.x, target.y, target.color, 9);
          }
        }
        this.projectiles.splice(i, 1);
      } else {
        pr.x += (dx / dist) * step;
        pr.y += (dy / dist) * step;
      }
    }

    // 5. Check wave completion
    if (this.spawnQueue === 0 && this.enemies.length === 0) {
      if (this.activeWave) {
        this.gold += this.activeWave.clearGold;
        this.score += this.activeWave.clearScore;
      }
      this.waveIndex += 1;
      this.activeWave = null;
      this.projectiles = [];

      if (this.waveIndex >= WAVES.length) {
        this.status = "won";
        this.setToast(`守城成功！总分 ${this.score}`, "good", 0);
      } else {
        this.status = "prep";
        this.setToast(
          `第 ${this.waveIndex} 波击退！可继续加长路线或建塔，备战第 ${this.waveIndex + 1} 波`,
          "good",
          3.2
        );
      }
    }
  }
}
