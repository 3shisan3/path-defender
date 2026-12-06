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
    this.reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  resize(maxWidth, maxHeight) {
    if (!Number.isFinite(maxWidth) || !Number.isFinite(maxHeight)) return;
    if (maxWidth < 40 || maxHeight < 40) return;

    const safeW = Math.floor(maxWidth);
    const safeH = Math.floor(maxHeight);
    const cell = Math.max(
      20,
      Math.floor(Math.min(safeW / GRID_COLS, safeH / GRID_ROWS))
    );
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (cell === this.cellSize && dpr === this.dpr && this.canvas.width > 0) {
      return;
    }

    this.cellSize = cell;
    this.boardW = cell * GRID_COLS;
    this.boardH = cell * GRID_ROWS;
    this.dpr = dpr;

    this.canvas.width = Math.round(this.boardW * this.dpr);
    this.canvas.height = Math.round(this.boardH * this.dpr);
    this.canvas.style.width = `${this.boardW}px`;
    this.canvas.style.height = `${this.boardH}px`;
  }

  clientToCell(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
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

  getTileScale(game, col, row) {
    if (!game.tileAnims || game.tileAnims.size === 0) return 1;
    const anim = game.tileAnims.get(`${col},${row}`);
    if (!anim) return 1;
    const t = Math.min(1, anim.age / anim.duration);
    // Elastic pop-in: 0.45 -> 1.08 -> 1.0
    if (t < 0.65) {
      const k = t / 0.65;
      return 0.45 + 0.63 * (1 - (1 - k) * (1 - k));
    }
    const k = (t - 0.65) / 0.35;
    return 1.08 - 0.08 * k;
  }

  render(game, interaction) {
    const ctx = this.ctx;
    const cs = this.cellSize;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Subtle screen shake on gate hit (respects reduced motion)
    if (game.shakeTime > 0 && !this.reducedMotion) {
      const mag = Math.min(4, game.shakeTime * 18);
      const ox = (Math.random() - 0.5) * mag * 2;
      const oy = (Math.random() - 0.5) * mag * 2;
      ctx.translate(ox, oy);
    }

    // Clear background
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, this.boardW, this.boardH);

    // 1. Draw grid cells
    ctx.strokeStyle = COLORS.cellBorder;
    ctx.lineWidth = 1;
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? COLORS.cellA : COLORS.cellB;
        ctx.fillRect(c * cs, r * cs, cs, cs);
        ctx.strokeRect(c * cs + 0.5, r * cs + 0.5, cs - 1, cs - 1);
      }
    }

    // 2. Draw Start and Goal cells with gentle pulse beacon
    const pulse = this.reducedMotion ? 0.5 : (Math.sin(game.elapsed * 3.4) + 1) * 0.5;
    this.drawSpecialCell(
      ctx,
      game.startCell.col,
      game.startCell.row,
      COLORS.start,
      COLORS.startGlow,
      "刷怪",
      pulse
    );
    this.drawSpecialCell(
      ctx,
      game.goalCell.col,
      game.goalCell.row,
      COLORS.goal,
      COLORS.goalGlow,
      "城门",
      1 - pulse
    );

    // 3. Draw current enemy path + directional chevrons
    if (game.path && game.path.length > 1) {
      this.drawPath(ctx, game.path, COLORS.pathLine, Math.max(2.5, cs * 0.08), game.elapsed * 22);
      this.drawPathChevrons(ctx, game.path, game.elapsed);
    }

    // 4. Draw rocks, walls & towers
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const tile = game.grid[r][c];
        if (tile === TILE_ROCK) {
          this.drawRockTile(ctx, c, r);
        } else if (tile === TILE_WALL || tile === TILE_TOWER) {
          const scale = this.getTileScale(game, c, r);
          this.drawWallTile(ctx, c, r, tile === TILE_TOWER, scale);
        }
      }
    }

    // Inspected tower range ring
    const inspectedTower = game.getInspectedTower ? game.getInspectedTower() : null;
    if (inspectedTower && game.isPlaying) {
      this.drawRangeRing(ctx, inspectedTower.x * cs, inspectedTower.y * cs, inspectedTower.range * cs, true);
    }

    for (const tower of game.towers) {
      const scale = this.getTileScale(game, tower.col, tower.row);
      this.drawTower(ctx, tower, scale);
    }

    // 4b. Onboarding target cell highlight (non-blocking visual cue)
    const guide = game.getGuideState ? game.getGuideState() : null;
    if (guide && guide.targetCell && !interaction.draggingTool) {
      this.drawGuideTarget(ctx, guide.targetCell, guide.step, guide.label, game.elapsed);
    }

    // 5. Draw hover / drag preview (only during active play)
    if (game.isPlaying && interaction.preview && interaction.hoverCell) {
      const { col, row } = interaction.hoverCell;
      const { valid, path } = interaction.preview;
      const type = interaction.activeTool;

      if (valid && path && path.length > 1) {
        this.drawPath(ctx, path, COLORS.pathPreviewOk, Math.max(2.5, cs * 0.07), -game.elapsed * 30);
      }

      if (type === "tower") {
        this.drawRangeRing(
          ctx,
          (col + 0.5) * cs,
          (row + 0.5) * cs,
          TOWER_SPEC.range * cs,
          valid
        );
      }

      ctx.fillStyle = valid ? COLORS.validPreview : COLORS.invalidPreview;
      ctx.fillRect(col * cs + 2, row * cs + 2, cs - 4, cs - 4);
      ctx.strokeStyle = valid ? "#4ade80" : "#f87171";
      ctx.lineWidth = 2;
      ctx.strokeRect(col * cs + 2, row * cs + 2, cs - 4, cs - 4);

      // Path length delta pill on preview
      const baseLen = game.path ? game.path.length : 0;
      const nextLen = valid && path ? path.length : baseLen;
      const delta = nextLen - baseLen;
      if (valid && delta > 0) {
        this.drawCellBadge(ctx, col, row, `+${delta} 格`, "#15803d", "#dcfce7");
      } else if (!valid) {
        this.drawCellBadge(ctx, col, row, "不可建", "#991b1b", "#fee2e2");
      }
    }

    // 6. Draw enemies
    for (const enemy of game.enemies) {
      this.drawEnemy(ctx, enemy);
    }

    // 7. Draw muzzle flashes
    if (game.muzzleFlashes && game.muzzleFlashes.length > 0) {
      ctx.save();
      for (const mf of game.muzzleFlashes) {
        const a = Math.max(0, mf.life / mf.maxLife);
        ctx.globalAlpha = a * 0.9;
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(mf.x * cs, mf.y * cs, cs * (0.14 + (1 - a) * 0.08), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 8. Draw projectiles with subtle trails
    if (game.projectiles.length > 0) {
      ctx.save();
      const prRadius = Math.max(2.6, cs * 0.085);
      for (const pr of game.projectiles) {
        if (pr.prevX !== undefined) {
          ctx.strokeStyle = "rgba(253, 224, 71, 0.45)";
          ctx.lineWidth = Math.max(1.8, prRadius * 0.9);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(pr.prevX * cs, pr.prevY * cs);
          ctx.lineTo(pr.x * cs, pr.y * cs);
          ctx.stroke();
        }
        ctx.fillStyle = COLORS.projectile;
        ctx.beginPath();
        ctx.arc(pr.x * cs, pr.y * cs, prRadius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 9. Draw particles (single save/restore)
    if (game.particles.length > 0) {
      ctx.save();
      for (const p of game.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x * cs, p.y * cs, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 10. Draw floating feedback texts
    if (game.floatingTexts.length > 0) {
      ctx.save();
      ctx.font = `700 ${Math.max(11, Math.floor(cs * 0.25))}px -apple-system, "Microsoft YaHei", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.strokeStyle = "rgba(8, 15, 29, 0.85)";
      ctx.lineWidth = 3;
      for (const ft of game.floatingTexts) {
        ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
        ctx.strokeText(ft.text, ft.x * cs, ft.y * cs);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x * cs, ft.y * cs);
      }
      ctx.restore();
    }

    // 11. Gate hit vignette border pulse
    if (game.gateFlash > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(248, 113, 113, ${(game.gateFlash * 0.72).toFixed(2)})`;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, this.boardW - 6, this.boardH - 6);
      ctx.restore();
    }

    ctx.restore();
  }

  drawRangeRing(ctx, cx, cy, radius, valid) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = valid ? COLORS.rangeRing : "rgba(239, 68, 68, 0.14)";
    ctx.fill();
    ctx.strokeStyle = valid ? COLORS.rangeStroke : "rgba(239, 68, 68, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.restore();
  }

  drawSpecialCell(ctx, col, row, accent, glow, label, pulse) {
    const cs = this.cellSize;
    const x = col * cs;
    const y = row * cs;

    ctx.fillStyle = glow;
    ctx.fillRect(x + 2, y + 2, cs - 4, cs - 4);

    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, y + 3, cs - 6, cs - 6);

    ctx.globalAlpha = 0.25 + pulse * 0.4;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x + 6, y + 6, cs - 12, cs - 12);
    ctx.restore();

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

  drawPathChevrons(ctx, path, elapsed) {
    if (path.length < 3) return;
    const cs = this.cellSize;
    const step = Math.max(2, Math.floor(path.length / 4));
    const phase = this.reducedMotion ? 0.5 : (elapsed * 1.1) % 1;

    ctx.save();
    ctx.strokeStyle = "rgba(186, 230, 253, 0.72)";
    ctx.lineWidth = Math.max(1.4, cs * 0.045);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (let i = 0; i < path.length - 1; i += step) {
      const a = path[i];
      const b = path[i + 1];
      const x = (a.col + (b.col - a.col) * phase + 0.5) * cs;
      const y = (a.row + (b.row - a.row) * phase + 0.5) * cs;
      const angle = Math.atan2(b.row - a.row, b.col - a.col);
      const sz = Math.max(3.5, cs * 0.11);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(-sz * 0.6, -sz * 0.7);
      ctx.lineTo(sz * 0.5, 0);
      ctx.lineTo(-sz * 0.6, sz * 0.7);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  drawGuideTarget(ctx, cell, step, label, elapsed) {
    const cs = this.cellSize;
    const x = cell.col * cs;
    const y = cell.row * cs;
    const wave = this.reducedMotion ? 0.6 : (Math.sin(elapsed * 5.2) + 1) * 0.5;
    const color = step === "tower" ? "#38bdf8" : "#fbbf24";
    const fill = step === "tower"
      ? `rgba(56, 189, 248, ${(0.14 + wave * 0.16).toFixed(2)})`
      : `rgba(251, 191, 36, ${(0.14 + wave * 0.16).toFixed(2)})`;

    ctx.save();
    ctx.fillStyle = fill;
    ctx.fillRect(x + 2, y + 2, cs - 4, cs - 4);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 3]);
    ctx.lineDashOffset = this.reducedMotion ? 0 : -elapsed * 18;
    ctx.strokeRect(x + 3, y + 3, cs - 6, cs - 6);
    ctx.restore();

    if (label) {
      this.drawCellBadge(
        ctx,
        cell.col,
        cell.row,
        label,
        step === "tower" ? "#0369a1" : "#92400e",
        "#f8fafc"
      );
    }
  }

  drawCellBadge(ctx, col, row, text, bgColor, textColor) {
    const cs = this.cellSize;
    ctx.save();
    const fontSize = Math.max(10, Math.min(12, Math.floor(cs * 0.25)));
    ctx.font = `700 ${fontSize}px -apple-system, "Microsoft YaHei", sans-serif`;
    const metrics = ctx.measureText(text);
    const padX = 7;
    const bw = Math.ceil(metrics.width + padX * 2);
    const bh = fontSize + 8;

    let cx = (col + 0.5) * cs;
    cx = Math.max(bw / 2 + 4, Math.min(this.boardW - bw / 2 - 4, cx));
    let by = row * cs - bh - 4;
    if (by < 4) {
      by = (row + 1) * cs + 4;
    }

    const bx = cx - bw / 2;
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(bx, by, bw, bh, 6);
    } else {
      const r = 6;
      ctx.moveTo(bx + r, by);
      ctx.lineTo(bx + bw - r, by);
      ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
      ctx.lineTo(bx + bw, by + bh - r);
      ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
      ctx.lineTo(bx + r, by + bh);
      ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
      ctx.lineTo(bx, by + r);
      ctx.quadraticCurveTo(bx, by, bx + r, by);
      ctx.closePath();
    }
    ctx.fill();
    ctx.strokeStyle = "rgba(248, 250, 252, 0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, cx, by + bh / 2);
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

  drawWallTile(ctx, col, row, isTowerBase, scale = 1) {
    const cs = this.cellSize;
    const pad = Math.max(3, Math.floor(cs * 0.08));
    const cx = (col + 0.5) * cs;
    const cy = (row + 0.5) * cs;
    const w = cs - pad * 2;
    const h = cs - pad * 2;

    ctx.save();
    ctx.translate(cx, cy);
    if (scale !== 1) ctx.scale(scale, scale);

    const x = -w / 2;
    const y = -h / 2;

    ctx.fillStyle = isTowerBase ? COLORS.towerBase : COLORS.wallFill;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = isTowerBase ? "#274c77" : COLORS.wallTop;
    ctx.fillRect(x + 2, y + 2, w - 4, Math.max(4, h * 0.35));

    ctx.strokeStyle = isTowerBase ? COLORS.towerRing : COLORS.wallStroke;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.restore();
  }

  drawTower(ctx, tower, scale = 1) {
    const cs = this.cellSize;
    const cx = tower.x * cs;
    const cy = tower.y * cs;
    const radius = cs * 0.24;

    ctx.save();
    ctx.translate(cx, cy);
    if (scale !== 1) ctx.scale(scale, scale);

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
