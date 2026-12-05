import { COSTS, WAVES } from "./config.js";
import { PathDefenderGame } from "./game.js";
import { InputController } from "./input.js";
import { BoardRenderer } from "./renderer.js";

const canvas = document.getElementById("board");
const boardStage = document.getElementById("boardStage");
const dragGhost = document.getElementById("dragGhost");

const elWave = document.getElementById("hudWave");
const elHp = document.getElementById("hudHp");
const elGold = document.getElementById("hudGold");
const elScore = document.getElementById("score");
const elPathLen = document.getElementById("hudPathLen");
const elToast = document.getElementById("toast");

const btnWave = document.getElementById("btnWave");
const btnSpeed = document.getElementById("btnSpeed");
const btnRestart = document.getElementById("btnRestart");
const trayButtons = Array.from(document.querySelectorAll(".tile-card"));

const overlay = document.getElementById("resultOverlay");
const overlayBadge = document.getElementById("resultBadge");
const overlayTitle = document.getElementById("resultTitle");
const overlaySummary = document.getElementById("resultSummary");
const btnOverlayRestart = document.getElementById("btnOverlayRestart");

const game = new PathDefenderGame();
const renderer = new BoardRenderer(canvas);

let lastHudKey = "";

function syncUI() {
  const interaction = input.getInteractionState();
  const pathLen = game.path ? game.path.length : 0;
  let pathText = `${pathLen}格`;
  if (interaction.preview && interaction.preview.valid && interaction.preview.path) {
    const pLen = interaction.preview.path.length;
    if (pLen !== pathLen) {
      pathText = `${pathLen}→${pLen}格`;
    }
  }

  const displayWave = Math.min(game.waveIndex + 1, WAVES.length);
  const hudKey = [
    displayWave,
    game.hp,
    game.gold,
    game.score,
    pathText,
    game.status,
    game.speedMultiplier,
    interaction.selectedTool,
    interaction.draggingTool || "",
    game.toast.text,
    game.toast.tone,
    game.enemies.length,
    game.spawnQueue,
  ].join("|");

  if (hudKey === lastHudKey) return;
  lastHudKey = hudKey;

  elWave.textContent = `${displayWave}/${WAVES.length}`;
  elHp.textContent = `${game.hp}`;
  elGold.textContent = `${game.gold}`;
  elScore.textContent = `${game.score}`;
  elPathLen.textContent = pathText;

  elToast.textContent = game.toast.text;
  elToast.dataset.tone = game.toast.tone;

  btnSpeed.textContent = `${game.speedMultiplier}×`;

  for (const btn of trayButtons) {
    const tool = btn.dataset.tool;
    const cost = COSTS[tool] || 0;
    btn.classList.toggle("is-selected", interaction.selectedTool === tool);
    btn.classList.toggle("is-dragging", interaction.draggingTool === tool);
    btn.classList.toggle("is-disabled", game.gold < cost || game.status === "won" || game.status === "lost");
  }

  if (game.status === "prep") {
    btnWave.disabled = false;
    btnWave.textContent = `开始第 ${displayWave} 波`;
  } else if (game.status === "wave") {
    btnWave.disabled = true;
    const left = game.spawnQueue + game.enemies.length;
    btnWave.textContent = `迎战中 (${left})`;
  } else if (game.status === "won") {
    btnWave.disabled = true;
    btnWave.textContent = "已守住";
  } else {
    btnWave.disabled = true;
    btnWave.textContent = "城门失守";
  }

  if (game.status === "won" || game.status === "lost") {
    overlay.hidden = false;
    overlay.dataset.outcome = game.status;
    overlayBadge.textContent = game.status === "won" ? "守城胜利" : "防线告破";
    overlayTitle.textContent = game.status === "won" ? "全部波次已击退！" : "城门失守";
    overlaySummary.textContent = `得分 ${game.score} · 击杀 ${game.kills} · 剩余血量 ${game.hp}/${game.maxHp}`;
  } else {
    overlay.hidden = true;
  }
}

const input = new InputController({
  canvas,
  trayButtons,
  dragGhost,
  game,
  renderer,
  onChange: () => syncUI(),
});

function handleResize() {
  const rect = boardStage.getBoundingClientRect();
  renderer.resize(rect.width - 8, rect.height - 8);
}

function handleRestart() {
  game.reset();
  input.hoverCell = null;
  input.preview = null;
  lastHudKey = "";
  syncUI();
}

btnWave.addEventListener("click", () => {
  if (game.startNextWave()) {
    syncUI();
  }
});

btnSpeed.addEventListener("click", () => {
  game.toggleSpeed();
  syncUI();
});

btnRestart.addEventListener("click", handleRestart);
btnOverlayRestart.addEventListener("click", handleRestart);

window.addEventListener("resize", handleResize);
handleResize();
syncUI();

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  game.update(dt);
  renderer.render(game, input.getInteractionState());
  syncUI();

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
