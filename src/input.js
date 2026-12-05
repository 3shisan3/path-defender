import { COSTS } from "./config.js";

/**
 * Handles both drag-and-drop from tile tray to board AND tap-select + tap-board,
 * plus keyboard shortcuts (1: wall, 2: tower, Space: start wave, R: restart).
 */
export class InputController {
  constructor({ canvas, trayButtons, dragGhost, game, renderer, onChange }) {
    this.canvas = canvas;
    this.trayButtons = trayButtons;
    this.dragGhost = dragGhost;
    this.game = game;
    this.renderer = renderer;
    this.onChange = onChange;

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

  selectTool(tool) {
    this.selectedTool = tool;
    this.updatePreviewAtCurrentHover();
    this.onChange();
  }

  updatePreviewAt(clientX, clientY) {
    const cell = this.renderer.clientToCell(clientX, clientY);
    this.hoverCell = cell;
    if (cell && this.activeTool) {
      this.preview = this.game.evaluatePlacement(this.activeTool, cell.col, cell.row);
    } else {
      this.preview = null;
    }
  }

  updatePreviewAtCurrentHover() {
    if (this.hoverCell && this.activeTool) {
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
    this.dragGhost.textContent = tool === "wall" ? `绕路块 · ${COSTS.wall}金` : `哨戒塔 · ${COSTS.tower}金`;
    this.dragGhost.dataset.tool = tool;
    this.dragGhost.style.left = `${x}px`;
    this.dragGhost.style.top = `${y}px`;
    this.dragGhost.hidden = false;
  }

  hideGhost() {
    this.dragGhost.hidden = true;
  }

  bindEvents() {
    // 1. Tray buttons: support both drag-to-canvas and tap-to-select
    for (const btn of this.trayButtons) {
      btn.addEventListener("pointerdown", (e) => {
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

      if (wasDragged) {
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

    // 3. Direct hover & tap/click on canvas (for tap-to-place and desktop preview)
    this.canvas.addEventListener("pointermove", (e) => {
      if (this.draggingTool) return;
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
      if (this.draggingTool) return;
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
      if (e.key === "1") {
        this.selectTool("wall");
      } else if (e.key === "2") {
        this.selectTool("tower");
      } else if (e.code === "Space") {
        e.preventDefault();
        if (this.game.status === "prep") {
          this.game.startNextWave();
          this.onChange();
        }
      } else if (e.key === "r" || e.key === "R") {
        this.game.reset();
        this.hoverCell = null;
        this.preview = null;
        this.onChange();
      }
    });
  }
}
