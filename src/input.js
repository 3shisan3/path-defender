import { COSTS } from "./config.js";

/**
 * Handles drag-and-drop from tile tray to board, tap-select + tap-board,
 * audio gesture unlock, and keyboard shortcuts (1: wall, 2: tower,
 * Space: start wave / start game, P/Esc: pause, M: mute, R: restart).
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
    this.dragMoved = false;
    this.dragStart = { x: 0, y: 0 };
    this.hoverCell = null;
    this.preview = null;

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
    this.dragMoved = false;
    this.hoverCell = null;
    this.preview = null;
    this.hideGhost();
  }

  selectTool(tool) {
    this.selectedTool = tool;
    this.updatePreviewAtCurrentHover();
    this.onChange();
  }

  updatePreviewAt(clientX, clientY) {
    if (!this.game.isPlaying) {
      this.hoverCell = null;
      this.preview = null;
      return;
    }
    const cell = this.renderer.clientToCell(clientX, clientY);
    this.hoverCell = cell;
    if (cell && this.activeTool) {
      this.preview = this.game.evaluatePlacement(this.activeTool, cell.col, cell.row);
    } else {
      this.preview = null;
    }
  }

  updatePreviewAtCurrentHover() {
    if (this.game.isPlaying && this.hoverCell && this.activeTool) {
      this.preview = this.game.evaluatePlacement(
        this.activeTool,
        this.hoverCell.col,
        this.hoverCell.row
      );
    } else {
      this.preview = null;
    }
  }

  showGhost(tool, x, y) {
    this.dragGhost.textContent =
      tool === "wall" ? `绕路块 · ${COSTS.wall}金` : `哨戒塔 · ${COSTS.tower}金`;
    this.dragGhost.dataset.tool = tool;
    this.dragGhost.style.left = `${x}px`;
    this.dragGhost.style.top = `${y}px`;
    this.dragGhost.hidden = false;
  }

  hideGhost() {
    this.dragGhost.hidden = true;
  }

  unlockAudio() {
    if (this.audio) {
      this.audio.unlock();
    }
  }

  bindEvents() {
    window.addEventListener("pointerdown", () => this.unlockAudio(), { passive: true });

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
        this.dragMoved = false;
        this.dragStart = { x: e.clientX, y: e.clientY };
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
          this.showGhost(this.draggingTool, e.clientX, e.clientY);
          this.updatePreviewAt(e.clientX, e.clientY);
          this.onChange();
        }
      }
    });

    const finishDrag = (e) => {
      if (!this.draggingTool || e.pointerId !== this.dragPointerId) return;
      const tool = this.draggingTool;
      const wasDragged = this.dragMoved;
      this.draggingTool = null;
      this.dragPointerId = null;
      this.dragMoved = false;
      this.hideGhost();

      if (wasDragged && this.game.isPlaying) {
        const cell = this.renderer.clientToCell(e.clientX, e.clientY);
        if (cell) {
          this.game.placeTile(tool, cell.col, cell.row);
        }
        this.hoverCell = null;
        this.preview = null;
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
      this.onChange();
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      this.unlockAudio();
      if (this.draggingTool || !this.game.isPlaying) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;
      e.preventDefault();
      const cell = this.renderer.clientToCell(e.clientX, e.clientY);
      if (!cell || !this.selectedTool) return;
      this.game.placeTile(this.selectedTool, cell.col, cell.row);
      this.updatePreviewAt(e.clientX, e.clientY);
      this.onChange();
    });

    // 4. Keyboard shortcuts
    window.addEventListener("keydown", (e) => {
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
