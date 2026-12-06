import {
  COLORS,
  GRID_COLS,
  GRID_ROWS,
  TILE_ROCK,
  TILE_TOWER,
  TILE_WALL,
  TOWER_SPEC,
} from "./config.js";

export class BoardRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.cellSize = 48;
    this.boardW = GRID_COLS * this.cellSize;
    this.boardH = GRID_ROWS * this.cellSize;
    this.dpr = 1;
  }

  resize(maxWidth, maxHeight) {
    const safeW = Math.max(210, Math.floor(maxWidth));
    const safeH = Math.max(270, Math.floor(maxHeight));
    const cell = Math.max(
      28,
      Math.floor(Math.min(safeW / GRID_COLS, safeH / GRID_ROWS))
    );
    this.cellSize = cell;
    this.boardW = cell * GRID_COLS;
    this.boardH = cell * GRID_ROWS;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.boardW * this.dpr);
    this.canvas.height = Math.round(this.boardH * this.dpr);
    this.canvas.style.width = `${this.boardW}px`;
    this.canvas.style.height = `${this.boardH}px`;
  }

  clientToCell(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) {
      return null;
    }
    const col = Math.floor((x / rect.width) * GRID_COLS);
    const row = Math.floor((y / rect.height) * GRID_ROWS);
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) {
      return null;
    }
    return { col, row };
  }

  render(game, interaction) {
    const ctx = this.ctx;
    const cs = this.cellSize;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Subtle screen shake on gate hit
    if (game.shakeTime > 0) {
      const mag = Math.min(4, game.shakeTime * 18);
      const ox = (Math.random() - 0.5) * mag * 2;
      const oy = (Math.random() - 0.5) * mag * 2;
      ctx.translate(ox, oy);
    }

    // Clear background
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, this.boardW, this.boardH);

    // 1. Draw grid cells
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? COLORS.cellA : COLORS.cellB;
        ctx.fillRect(c * cs, r * cs, cs, cs);
        ctx.strokeStyle = COLORS.cellBorder;
        ctx.lineWidth = 1;
        ctx.strokeRect(c * cs + 0.5, r * cs + 0.5, cs - 1, cs - 1);
      }
    }

    // 2. Draw Start and Goal cells
    this.drawSpecialCell(
      ctx,
      game.startCell.col,
      game.startCell.row,
      COLORS.start,
      COLORS.startGlow,
      "刷怪"
    );
    this.drawSpecialCell(
      ctx,
      game.goalCell.col,
      game.goalCell.row,
      COLORS.goal,
      COLORS.goalGlow,
      "城门"
    );

    // 3. Draw current enemy path
    if (game.path && game.path.length > 1) {
      this.drawPath(ctx, game.path, COLORS.pathLine, 3.5, game.elapsed * 22);
    }

    // 4. Draw rocks, walls & towers
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const tile = game.grid[r][c];
        if (tile === TILE_ROCK) {
          this.drawRockTile(ctx, c, r);
        } else if (tile === TILE_WALL || tile === TILE_TOWER) {
          this.drawWallTile(ctx, c, r, tile === TILE_TOWER);
        }
      }
    }

    for (const tower of game.towers) {
      this.drawTower(ctx, tower);
    }

    // 5. Draw hover / drag preview (only during active play)
    if (game.isPlaying && interaction.preview && interaction.hoverCell) {
      const { col, row } = interaction.hoverCell;
      const { valid, path } = interaction.preview;
      const type = interaction.activeTool;

      if (valid && path && path.length > 1) {
        this.drawPath(ctx, path, COLORS.pathPreviewOk, 3, -game.elapsed * 30);
      }

      if (type === "tower") {
        const cx = (col + 0.5) * cs;
        const cy = (row + 0.5) * cs;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, TOWER_SPEC.range * cs, 0, Math.PI * 2);
        ctx.fillStyle = valid ? COLORS.rangeRing : "rgba(239, 68, 68, 0.14)";
        ctx.fill();
        ctx.strokeStyle = valid ? COLORS.rangeStroke : "rgba(239, 68, 68, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = valid ? COLORS.validPreview : COLORS.invalidPreview;
      ctx.fillRect(col * cs + 2, row * cs + 2, cs - 4, cs - 4);
      ctx.strokeStyle = valid ? "#4ade80" : "#f87171";
      ctx.lineWidth = 2;
      ctx.strokeRect(col * cs + 2, row * cs + 2, cs - 4, cs - 4);
    }

    // 6. Draw enemies
    for (const enemy of game.enemies) {
      this.drawEnemy(ctx, enemy);
    }

    // 7. Draw projectiles
    for (const pr of game.projectiles) {
      ctx.save();
      ctx.fillStyle = COLORS.projectile;
      ctx.beginPath();
      ctx.arc(pr.x * cs, pr.y * cs, Math.max(3, cs * 0.085), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Draw particles
    for (const p of game.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x * cs, p.y * cs, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. Draw floating feedback texts
    for (const ft of game.floatingTexts) {
      const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.max(11, Math.floor(cs * 0.25))}px -apple-system, "Microsoft YaHei", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.strokeStyle = "rgba(8, 15, 29, 0.85)";
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, ft.x * cs, ft.y * cs);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x * cs, ft.y * cs);
      ctx.restore();
    }

    ctx.restore();
  }

  drawSpecialCell(ctx, col, row, accent, glow, label) {
    const cs = this.cellSize;
    const x = col * cs;
    const y = row * cs;

    ctx.fillStyle = glow;
    ctx.fillRect(x + 2, y + 2, cs - 4, cs - 4);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, y + 3, cs - 6, cs - 6);

    ctx.fillStyle = "#f8fafc";
    ctx.font = `700 ${Math.max(10, Math.floor(cs * 0.26))}px -apple-system, "Microsoft YaHei", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + cs / 2, y + cs / 2);
  }

  drawPath(ctx, path, color, width, dashOffset) {
    const cs = this.cellSize;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -dashOffset;
    ctx.beginPath();
    for (let i = 0; i < path.length; i++) {
      const px = (path[i].col + 0.5) * cs;
      const py = (path[i].row + 0.5) * cs;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawRockTile(ctx, col, row) {
    const cs = this.cellSize;
    const pad = Math.max(3, Math.floor(cs * 0.08));
    const x = col * cs + pad;
    const y = row * cs + pad;
    const w = cs - pad * 2;
    const h = cs - pad * 2;

    ctx.save();
    ctx.fillStyle = COLORS.rockFill;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.2, y);
    ctx.lineTo(x + w * 0.85, y + h * 0.08);
    ctx.lineTo(x + w, y + h * 0.72);
    ctx.lineTo(x + w * 0.76, y + h);
    ctx.lineTo(x + w * 0.14, y + h * 0.92);
    ctx.lineTo(x, y + h * 0.32);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = COLORS.rockTop;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.24, y + h * 0.12);
    ctx.lineTo(x + w * 0.76, y + h * 0.18);
    ctx.lineTo(x + w * 0.65, y + h * 0.5);
    ctx.lineTo(x + w * 0.18, y + h * 0.45);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = COLORS.rockStroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  drawWallTile(ctx, col, row, isTowerBase) {
    const cs = this.cellSize;
    const pad = Math.max(3, Math.floor(cs * 0.08));
    const x = col * cs + pad;
    const y = row * cs + pad;
    const w = cs - pad * 2;
    const h = cs - pad * 2;

    ctx.fillStyle = isTowerBase ? COLORS.towerBase : COLORS.wallFill;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = isTowerBase ? "#274c77" : COLORS.wallTop;
    ctx.fillRect(x + 2, y + 2, w - 4, Math.max(4, h * 0.35));

    ctx.strokeStyle = isTowerBase ? COLORS.towerRing : COLORS.wallStroke;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  drawTower(ctx, tower) {
    const cs = this.cellSize;
    const cx = tower.x * cs;
    const cy = tower.y * cs;
    const radius = cs * 0.24;

    ctx.save();
    ctx.translate(cx, cy);

    ctx.fillStyle = "#0ea5e9";
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.rotate(tower.angle);
    const recoilOffset = tower.recoil * cs * 0.08;
    ctx.fillStyle = COLORS.towerBarrel;
    ctx.fillRect(-recoilOffset, -cs * 0.065, cs * 0.32, cs * 0.13);

    ctx.fillStyle = "#0369a1";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawEnemy(ctx, enemy) {
    const cs = this.cellSize;
    const cx = enemy.x * cs;
    const cy = enemy.y * cs;
    const r = cs * (enemy.radiusScale || 0.24);
    const fill = enemy.hitFlash > 0 ? "#ffffff" : enemy.color;

    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.6;

    if (enemy.shape === "diamond") {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.15);
      ctx.lineTo(cx + r * 1.05, cy);
      ctx.lineTo(cx, cy + r * 1.15);
      ctx.lineTo(cx - r * 1.05, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (enemy.shape === "hex" || enemy.shape === "boss") {
      const sides = enemy.shape === "boss" ? 8 : 6;
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = (Math.PI * 2 * i) / sides - Math.PI / 2;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner armor emblem
      ctx.strokeStyle = enemy.shape === "boss" ? "#fef08a" : "#e9d5ff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.48, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // HP bar
    const bw = cs * (enemy.shape === "boss" ? 0.78 : 0.58);
    const bh = enemy.shape === "boss" ? 5 : 4;
    const bx = cx - bw / 2;
    const by = cy - r - 8;
    const ratio = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));

    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = ratio > 0.45 ? "#4ade80" : "#f87171";
    ctx.fillRect(bx, by, bw * ratio, bh);

    ctx.restore();
  }
}
