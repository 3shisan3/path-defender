import { SoundManager } from "./audio.js";
import { APP_VERSION, COSTS } from "./config.js";
import { PathDefenderGame } from "./game.js";
import { InputController } from "./input.js";
import { LEVELS } from "./levels.js";
import { BoardRenderer } from "./renderer.js";
import { ProgressStorage } from "./storage.js";

const canvas = document.getElementById("board");
const boardStage = document.getElementById("boardStage");
const dragGhost = document.getElementById("dragGhost");

const elLevelBadge = document.getElementById("levelBadge");
const elAppVersion = document.getElementById("appVersion");
const elStartVersion = document.getElementById("startVersion");
const elWave = document.getElementById("hudWave");
const elHp = document.getElementById("hudHp");
const elGold = document.getElementById("hudGold");
const elPathLen = document.getElementById("hudPathLen");
const elScore = document.getElementById("score");
const elBestScore = document.getElementById("bestScore");
const elToast = document.getElementById("toast");

const btnMute = document.getElementById("btnMute");
const btnPause = document.getElementById("btnPause");
const btnSpeed = document.getElementById("btnSpeed");
const btnRestart = document.getElementById("btnRestart");
const btnWave = document.getElementById("btnWave");
const trayButtons = Array.from(document.querySelectorAll(".tile-card"));

// Start overlay elements
const startOverlay = document.getElementById("startOverlay");
const startBestScore = document.getElementById("startBestScore");
const startClearedCount = document.getElementById("startClearedCount");
const levelSelector = document.getElementById("levelSelector");
const startLevelInfo = document.getElementById("startLevelInfo");
const btnStartGame = document.getElementById("btnStartGame");

// Pause overlay elements
const pauseOverlay = document.getElementById("pauseOverlay");
const pauseSummary = document.getElementById("pauseSummary");
const btnResume = document.getElementById("btnResume");
const btnPauseRestart = document.getElementById("btnPauseRestart");
const btnPauseTitle = document.getElementById("btnPauseTitle");

// Result overlay elements
const resultOverlay = document.getElementById("resultOverlay");
const resultBadge = document.getElementById("resultBadge");
const resultNewBest = document.getElementById("resultNewBest");
const resultTitle = document.getElementById("resultTitle");
const resultScore = document.getElementById("resultScore");
const resultBest = document.getElementById("resultBest");
const resultKills = document.getElementById("resultKills");
const resultPath = document.getElementById("resultPath");
const resultSummary = document.getElementById("resultSummary");
const btnNextLevel = document.getElementById("btnNextLevel");
const btnOverlayRestart = document.getElementById("btnOverlayRestart");
const btnResultTitle = document.getElementById("btnResultTitle");

const storage = new ProgressStorage(LEVELS.length);
const audio = new SoundManager(storage.isMuted());
const game = new PathDefenderGame({ storage, audio });
const renderer = new BoardRenderer(canvas);

const versionLabel = `v${APP_VERSION}`;
document.documentElement.dataset.version = APP_VERSION;
if (elAppVersion) elAppVersion.textContent = versionLabel;
if (elStartVersion) elStartVersion.textContent = versionLabel;

let lastHudKey = "";
let lastLevelGridKey = "";

function renderLevelSelector() {
  const maxUnlocked = storage.getMaxUnlockedLevel();
  const cleared = storage.getClearedLevels();
  const gridKey = `${game.levelIndex}|${maxUnlocked}|${cleared.join(",")}`;
  if (gridKey === lastLevelGridKey) return;
  lastLevelGridKey = gridKey;

  levelSelector.innerHTML = "";
  LEVELS.forEach((lvl, idx) => {
    const unlocked = storage.isLevelUnlocked(lvl.id);
    const isCleared = storage.isLevelCleared(lvl.id);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "level-btn";
    btn.dataset.levelIndex = String(idx);
    if (idx === game.levelIndex) btn.classList.add("is-selected");
    if (!unlocked) {
      btn.classList.add("is-locked");
      btn.disabled = true;
    }

    const statusText = isCleared ? "已通关" : unlocked ? "可挑战" : "未解锁";
    btn.innerHTML =
      `<span class="level-btn-top"><span>第 ${lvl.id} 关</span><span class="level-status-tag">${statusText}</span></span>` +
      `<span class="level-btn-sub">${lvl.name} · ${lvl.waves.length}波</span>`;

    btn.addEventListener("click", () => {
      if (game.selectLevel(idx)) {
        lastHudKey = "";
        syncUI();
      }
    });
    levelSelector.appendChild(btn);
  });
}

function toggleMute() {
  const muted = audio.toggleMute();
  storage.setMuted(muted);
  lastHudKey = "";
  syncUI();
}

function syncUI() {
  const interaction = input.getInteractionState();
  const guide = game.getGuideState();
  const guideStep = guide ? guide.step : "";
  const pathLen = game.path ? game.path.length : 0;
  let pathText = `${pathLen}格`;
  if (
    game.isPlaying &&
    interaction.preview &&
    interaction.preview.valid &&
    interaction.preview.path
  ) {
    const pLen = interaction.preview.path.length;
    if (pLen !== pathLen) {
      pathText = `${pathLen}→${pLen}格`;
    }
  }

  const totalWaves = game.waves.length;
  const displayWave = Math.min(game.waveIndex + 1, totalWaves);
  const hudKey = [
    game.level.id,
    displayWave,
    totalWaves,
    game.hp,
    game.gold,
    game.score,
    game.bestScore,
    pathText,
    game.status,
    game.speedMultiplier,
    audio.muted ? "m" : "s",
    interaction.selectedTool,
    interaction.draggingTool || "",
    guideStep,
    game.toast.text,
    game.toast.tone,
    game.enemies.length,
    game.spawnQueue.length,
    storage.getMaxUnlockedLevel(),
    storage.getClearedLevels().length,
  ].join("|");

  if (hudKey === lastHudKey) return;
  lastHudKey = hudKey;

  elLevelBadge.textContent = `第${game.level.id}关`;
  elWave.textContent = `${displayWave}/${totalWaves}`;
  elHp.textContent = `${game.hp}`;
  elGold.textContent = `${game.gold}`;
  elPathLen.textContent = pathText;
  elScore.textContent = `${game.score}`;
  elBestScore.textContent = `${game.bestScore}`;

  elToast.textContent = game.toast.text;
  elToast.dataset.tone = game.toast.tone;

  // Mute button
  btnMute.textContent = audio.muted ? "🔇" : "🔊";
  btnMute.setAttribute("aria-pressed", audio.muted ? "true" : "false");
  btnMute.classList.toggle("is-muted", audio.muted);

  // Pause & Speed & Restart buttons
  btnPause.disabled = !(game.isPlaying || game.status === "paused");
  btnPause.textContent = game.status === "paused" ? "继续" : "暂停";
  btnPause.classList.toggle("is-active", game.status === "paused");

  btnSpeed.textContent = `${game.speedMultiplier}×`;
  btnSpeed.classList.toggle("is-active", game.speedMultiplier > 1);
  btnRestart.disabled = game.status === "title";

  // Tray cards + non-blocking onboarding pulse
  for (const btn of trayButtons) {
    const tool = btn.dataset.tool;
    const cost = COSTS[tool] || 0;
    const affordable = game.isPlaying && game.gold >= cost;
    btn.classList.toggle("is-selected", interaction.selectedTool === tool);
    btn.classList.toggle("is-dragging", interaction.draggingTool === tool);
    btn.classList.toggle("is-disabled", !affordable);
    btn.classList.toggle("is-guide-pulse", affordable && guideStep === tool);
  }

  // Wave action button
  btnWave.classList.toggle("is-guide-pulse", guideStep === "wave" && game.status === "prep");
  if (game.status === "title") {
    btnWave.disabled = true;
    btnWave.textContent = "等待开局";
  } else if (game.status === "prep") {
    btnWave.disabled = false;
    btnWave.textContent = `开始第 ${displayWave} 波`;
  } else if (game.status === "wave") {
    btnWave.disabled = true;
    const left = game.spawnQueue.length + game.enemies.length;
    btnWave.textContent = `迎战中 (${left})`;
  } else if (game.status === "paused") {
    btnWave.disabled = false;
    btnWave.textContent = "继续战斗";
  } else if (game.status === "level_won" || game.status === "campaign_won") {
    btnWave.disabled = true;
    btnWave.textContent = "已守住";
  } else {
    btnWave.disabled = true;
    btnWave.textContent = "城门失守";
  }

  // Start overlay
  if (game.status === "title") {
    startOverlay.hidden = false;
    startBestScore.textContent = String(game.bestScore);
    startClearedCount.textContent = `${storage.getClearedLevels().length}/${LEVELS.length}`;
    startLevelInfo.textContent = `第 ${game.level.id} 关 · ${game.level.name}（${game.waves.length} 波 · ${game.level.subtitle}）`;
    btnStartGame.textContent = `开始第 ${game.level.id} 关`;
    renderLevelSelector();
  } else {
    startOverlay.hidden = true;
  }

  // Pause overlay
  if (game.status === "paused") {
    pauseOverlay.hidden = false;
    pauseSummary.textContent = `第 ${game.level.id} 关 · ${game.level.name} · 第 ${displayWave}/${totalWaves} 波`;
  } else {
    pauseOverlay.hidden = true;
  }

  // Result overlay
  if (game.isResultScreen) {
    resultOverlay.hidden = false;
    resultOverlay.dataset.outcome = game.status;
    resultScore.textContent = String(game.score);
    resultBest.textContent = String(game.bestScore);
    resultKills.textContent = String(game.levelKills);
    resultPath.textContent = `${game.maxPathLen}格`;
    resultNewBest.hidden = !(game.newBestAchieved && game.score > 0);

    if (game.status === "level_won") {
      const nextLvl = LEVELS[game.levelIndex + 1];
      resultBadge.textContent = `第 ${game.level.id} 关通过`;
      resultTitle.textContent = `守住「${game.level.name}」！`;
      resultSummary.textContent = `剩余血量 ${game.hp}/${game.maxHp} · 已解锁第 ${nextLvl.id} 关「${nextLvl.name}」`;
      btnNextLevel.hidden = false;
      btnNextLevel.textContent = `进入第 ${nextLvl.id} 关`;
      btnOverlayRestart.className = "btn-secondary btn-overlay";
      btnOverlayRestart.textContent = "重玩本关";
    } else if (game.status === "campaign_won") {
      resultBadge.textContent = "全关卡通关";
      resultTitle.textContent = "王城大捷！";
      resultSummary.textContent = `累计击杀 ${game.totalKills} 名敌军，剩余血量 ${game.hp}/${game.maxHp}`;
      btnNextLevel.hidden = true;
      btnOverlayRestart.className = "btn-primary btn-overlay";
      btnOverlayRestart.textContent = "从第 1 关再战";
    } else {
      resultBadge.textContent = "防线告破";
      resultTitle.textContent = "城门失守";
      resultSummary.textContent = `止步第 ${game.level.id} 关第 ${displayWave}/${totalWaves} 波 · 本关得分 ${game.levelScore}`;
      btnNextLevel.hidden = true;
      btnOverlayRestart.className = "btn-primary btn-overlay";
      btnOverlayRestart.textContent = "重新挑战本关";
    }
  } else {
    resultOverlay.hidden = true;
  }
}

const input = new InputController({
  canvas,
  trayButtons,
  dragGhost,
  game,
  renderer,
  audio,
  onChange: () => syncUI(),
  onToggleMute: toggleMute,
});

function handleResize() {
  const rect = boardStage.getBoundingClientRect();
  renderer.resize(rect.width - 8, rect.height - 8);
}

function handleRestart() {
  input.clearPreview();
  if (game.status === "campaign_won") {
    game.startGame(0);
  } else {
    game.restartLevel();
  }
  lastHudKey = "";
  syncUI();
}

function handleReturnTitle() {
  input.clearPreview();
  game.returnToTitle();
  lastHudKey = "";
  lastLevelGridKey = "";
  syncUI();
}

btnMute.addEventListener("click", () => {
  audio.unlock();
  toggleMute();
});

btnPause.addEventListener("click", () => {
  audio.unlock();
  input.clearPreview();
  game.togglePause();
  syncUI();
});

btnSpeed.addEventListener("click", () => {
  audio.unlock();
  game.toggleSpeed();
  syncUI();
});

btnRestart.addEventListener("click", () => {
  audio.unlock();
  handleRestart();
});

btnWave.addEventListener("click", () => {
  audio.unlock();
  if (game.status === "paused") {
    game.togglePause();
    syncUI();
    return;
  }
  if (game.startNextWave()) {
    syncUI();
  }
});

btnStartGame.addEventListener("click", () => {
  audio.unlock();
  input.clearPreview();
  game.startGame(game.levelIndex);
  lastHudKey = "";
  syncUI();
});

btnResume.addEventListener("click", () => {
  audio.unlock();
  game.togglePause();
  syncUI();
});

btnPauseRestart.addEventListener("click", () => {
  audio.unlock();
  handleRestart();
});

btnPauseTitle.addEventListener("click", () => {
  audio.unlock();
  handleReturnTitle();
});

btnNextLevel.addEventListener("click", () => {
  audio.unlock();
  input.clearPreview();
  game.advanceToNextLevel();
  lastHudKey = "";
  syncUI();
});

btnOverlayRestart.addEventListener("click", () => {
  audio.unlock();
  handleRestart();
});

btnResultTitle.addEventListener("click", () => {
  audio.unlock();
  handleReturnTitle();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && game.pauseIfActive()) {
    input.clearPreview();
    syncUI();
  }
});

window.addEventListener("resize", handleResize);
window.addEventListener("orientationchange", () => {
  setTimeout(handleResize, 60);
});
if (typeof ResizeObserver !== "undefined") {
  const stageObserver = new ResizeObserver(() => handleResize());
  stageObserver.observe(boardStage);
}

handleResize();
syncUI();

let lastTime = performance.now();

function frame(now) {
  const dt = Math.max(0, Math.min((now - lastTime) / 1000, 0.05));
  lastTime = now;

  game.update(dt);
  renderer.render(game, input.getInteractionState());
  syncUI();

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
