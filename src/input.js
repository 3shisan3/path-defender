import { COSTS, TILE_TOWER } from "./config.js";

const TOUCH_DRAG_OFFSET_Y = -44;

/**
 * Handles drag-and-drop from tile tray to board (with finger-lift offset on touch),
 * tap-select + tap-board, tower range inspection, audio gesture unlock, and
 * keyboard shortcuts (1: wall, 2: tower, Space: primary action, P/Esc: pause,
 * M: mute, R: restart).
 */
export class InputController {
  constructor({ canvas, trayButtons, dragGhost, game, renderer, audio, onChange, onToggleMute }) {
    this.canvas = canvas;
    this.trayButtons = trayButtons;
    this.dragGhost = dragGhost;
    this.game = game;
    this.renderer = renderer;
    this.audio = audio;
    this.onChange = onChange;
    this.onToggleMute = onToggleMute;

    this.selectedTool = "wall";
    this.draggingTool = null;
    this.dragPointerId = null;
    this.dragPointerType = "mouse";
    this.dragMoved = false;
    this.dragStart = { x: 0, y: 0 };
    this.hoverCell = null;
    this.preview = null;
    this.lastPreviewKey = "";

    this.bindEvents();
  }

  get activeTool() {
    return this.draggingTool || this.selectedTool;
  }

  getInteractionState() {
    return {
      selectedTool: this.selectedTool,
      draggingTool: this.draggingTool,
      activeTool: this.activeTool,
      hoverCell: this.hoverCell,
      preview: this.preview,
    };
  }

  clearPreview() {
    this.draggingTool = null;
    this.dragPointerId = null;
    this.dragPointerType = "mouse";
    this.dragMoved = false;
    this.hoverCell = null;
    this.preview = null;
    this.lastPreviewKey = "";
    this.hideGhost();
  }

  selectTool(tool) {
    this.selectedTool = tool;
    this.lastPreviewKey = "";
    this.updatePreviewAtCurrentHover();
    this.onChange();
  }

  getDragTargetPoint(clientX, clientY, pointerType) {
    const offsetY = pointerType === "touch" ? TOUCH_DRAG_OFFSET_Y : 0;
    return { x: clientX, y: clientY + offsetY };
  }

  updatePreviewAt(clientX, clientY) {
    if (!this.game.isPlaying) {
      this.hoverCell = null;
      this.preview = null;
      this.lastPreviewKey = "";
      return;
    }
    const cell = this.renderer.clientToCell(clientX, clientY);
    this.hoverCell = cell;
    if (cell && this.activeTool) {
      const key = `${cell.col},${cell.row}|${this.activeTool}|${this.game.gridVersion}|${this.game.gold}|${this.game.enemies.length}`;
      if (key !== this.lastPreviewKey) {
        this.lastPreviewKey = key;
        this.preview = this.game.evaluatePlacement(this.activeTool, cell.col, cell.row);
      }
    } else {
      this.preview = null;
      this.lastPreviewKey = "";
    }
  }

  updatePreviewAtCurrentHover() {
    if (this.game.isPlaying && this.hoverCell && this.activeTool) {
      const key = `${this.hoverCell.col},${this.hoverCell.row}|${this.activeTool}|${this.game.gridVersion}|${this.game.gold}|${this.game.enemies.length}`;
      if (key !== this.lastPreviewKey) {
        this.lastPreviewKey = key;
        this.preview = this.game.evaluatePlacement(
          this.activeTool,
          this.hoverCell.col,
          this.hoverCell.row
        );
      }
    } else {
      this.preview = null;
      this.lastPreviewKey = "";
    }
  }

  showGhost(tool, x, y) {
    const baseLabel =
      tool === "wall" ? `绕路块 · ${COSTS.wall}金` : `哨戒塔 · ${COSTS.tower}金`;
    let text = baseLabel;
    let state = "idle";

    if (this.hoverCell && this.preview) {
      if (this.preview.valid) {
        state = "valid";
        const curLen = this.game.path ? this.game.path.length : 0;
        const nextLen = this.preview.path ? this.preview.path.length : curLen;
        const delta = nextLen - curLen;
        if (delta > 0) {
          text = `${tool === "wall" ? "绕路块" : "哨戒塔"} · 路线 +${delta}`;
        } else {
          text = tool === "wall" ? "松手放置绕路块" : "松手部署哨戒塔";
        }
      } else {
        state = "invalid";
        text = this.preview.reason || "此处不可建造";
      }
    }

    this.dragGhost.textContent = text;
    this.dragGhost.dataset.tool = tool;
    this.dragGhost.dataset.state = state;
    const clampedX = Math.max(64, Math.min(window.innerWidth - 64, x));
    const clampedY = Math.max(46, Math.min(window.innerHeight - 24, y));
    this.dragGhost.style.left = `${clampedX}px`;
    this.dragGhost.style.top = `${clampedY}px`;
    this.dragGhost.hidden = false;
  }

  hideGhost() {
    this.dragGhost.hidden = true;
    this.dragGhost.dataset.state = "idle";
  }

  unlockAudio() {
    if (this.audio) {
      this.audio.unlock();
    }
  }

  bindEvents() {
    window.addEventListener("pointerdown", () => this.unlockAudio(), { passive: true });
    window.addEventListener("blur", () => {
      if (this.draggingTool || this.hoverCell) {
        this.clearPreview();
        this.onChange();
      }
    });

    // 1. Tray buttons: drag-to-canvas and tap-to-select
    for (const btn of this.trayButtons) {
      btn.addEventListener("pointerdown", (e) => {
        this.unlockAudio();
        if (!this.game.isPlaying) return;
        if (e.button !== 0 && e.pointerType === "mouse") return;
        const tool = btn.dataset.tool;
        if (!tool) return;
        e.preventDefault();
        this.selectedTool = tool;
        this.draggingTool = tool;
        this.dragPointerId = e.pointerId;
        this.dragPointerType = e.pointerType || "mouse";
        this.dragMoved = false;
        this.dragStart = { x: e.clientX, y: e.clientY };
        this.lastPreviewKey = "";
        this.onChange();
      });
    }

    // 2. Window pointermove / pointerup for active drag
    window.addEventListener("pointermove", (e) => {
      if (this.draggingTool && e.pointerId === this.dragPointerId) {
        if (!this.game.isPlaying) {
          this.clearPreview();
          this.onChange();
          return;
        }
        const dist = Math.hypot(
          e.clientX - this.dragStart.x,
          e.clientY - this.dragStart.y
        );
        if (dist > 8) {
          this.dragMoved = true;
        }
        if (this.dragMoved) {
          const target = this.getDragTargetPoint(
            e.clientX,
            e.clientY,
            this.dragPointerType
          );
          this.updatePreviewAt(target.x, target.y);
          this.showGhost(this.draggingTool, target.x, target.y);
          this.onChange();
        }
      }
    });

    const finishDrag = (e) => {
      if (!this.draggingTool || e.pointerId !== this.dragPointerId) return;
      const tool = this.draggingTool;
      const wasDragged = this.dragMoved;
      const pointerType = this.dragPointerType;
      this.draggingTool = null;
      this.dragPointerId = null;
      this.dragPointerType = "mouse";
      this.dragMoved = false;
      this.hideGhost();

      if (wasDragged && this.game.isPlaying && e.type !== "pointercancel") {
        const target = this.getDragTargetPoint(e.clientX, e.clientY, pointerType);
        const cell = this.renderer.clientToCell(target.x, target.y);
        if (cell) {
          this.game.placeTile(tool, cell.col, cell.row);
        }
        this.hoverCell = null;
        this.preview = null;
        this.lastPreviewKey = "";
      }
      this.onChange();
    };

    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);

    // 3. Direct hover & tap/click on canvas
    this.canvas.addEventListener("pointermove", (e) => {
      if (this.draggingTool || !this.game.isPlaying) return;
      if (e.pointerType === "mouse") {
        this.updatePreviewAt(e.clientX, e.clientY);
        this.onChange();
      }
    });

    this.canvas.addEventListener("pointerleave", () => {
      if (this.draggingTool) return;
      this.hoverCell = null;
      this.preview = null;
      this.lastPreviewKey = "";
      this.onChange();
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      this.unlockAudio();
      if (this.draggingTool || !this.game.isPlaying) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;
      e.preventDefault();
      const cell = this.renderer.clientToCell(e.clientX, e.clientY);
      if (!cell || !this.selectedTool) return;

      // Tap existing tower to inspect its firing range cleanly
      if (this.game.grid[cell.row][cell.col] === TILE_TOWER) {
        const inspected = this.game.inspectTowerAt(cell.col, cell.row);
        if (inspected) {
          this.game.playSound("uiClick");
          this.game.setToast(
            `哨戒塔 · 射程 ${inspected.range.toFixed(1)} 格 · 伤害 ${inspected.damage}`,
            "info",
            2.2
          );
        }
        this.onChange();
        return;
      }

      const placed = this.game.placeTile(this.selectedTool, cell.col, cell.row);
      this.lastPreviewKey = "";
      if (placed && this.game.getGuideState()?.step === "tower" && this.selectedTool === "wall") {
        // Gently auto-switch selection to tower during onboarding step 2 for 1-tap flow
        this.selectedTool = "tower";
      }
      if (e.pointerType === "mouse") {
        this.updatePreviewAt(e.clientX, e.clientY);
      } else {
        this.hoverCell = null;
        this.preview = null;
      }
      this.onChange();
    });

    // 4. Keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      if (e.repeat) return;
      this.unlockAudio();
      if (e.key === "1" && this.game.isPlaying) {
        this.selectTool("wall");
      } else if (e.key === "2" && this.game.isPlaying) {
        this.selectTool("tower");
      } else if (e.code === "Space") {
        e.preventDefault();
        if (this.game.status === "title") {
          this.game.startGame(this.game.levelIndex);
          this.clearPreview();
          this.onChange();
        } else if (this.game.status === "prep") {
          this.game.startNextWave();
          this.onChange();
        } else if (this.game.status === "paused") {
          this.game.togglePause();
          this.onChange();
        } else if (this.game.status === "level_won") {
          this.clearPreview();
          this.game.advanceToNextLevel();
          this.onChange();
        } else if (this.game.status === "campaign_won") {
          this.clearPreview();
          this.game.startGame(0);
          this.onChange();
        } else if (this.game.status === "lost") {
          this.clearPreview();
          this.game.restartLevel();
          this.onChange();
        }
      } else if (e.key === "p" || e.key === "P" || e.key === "Escape") {
        if (this.game.isPlaying || this.game.status === "paused") {
          e.preventDefault();
          this.clearPreview();
          this.game.togglePause();
          this.onChange();
        }
      } else if (e.key === "m" || e.key === "M") {
        if (this.onToggleMute) {
          this.onToggleMute();
        }
      } else if (e.key === "r" || e.key === "R") {
        if (this.game.status !== "title") {
          this.clearPreview();
          this.game.restartLevel();
          this.onChange();
        }
      }
    });
  }
}
