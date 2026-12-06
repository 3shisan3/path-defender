const STORAGE_KEY = "pd_path_defender_state_v1";

function createDefaultState() {
  return {
    bestScore: 0,
    maxUnlockedLevel: 1,
    clearedLevels: [],
    muted: false,
    tutorialDone: false,
  };
}

export class ProgressStorage {
  constructor(totalLevels = 4) {
    this.totalLevels = Math.max(1, totalLevels);
    this.state = this.load();
  }

  load() {
    const fallback = createDefaultState();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return fallback;

      const bestScore = Number.isFinite(parsed.bestScore) && parsed.bestScore >= 0
        ? Math.floor(parsed.bestScore)
        : 0;
      const maxUnlockedLevel = Number.isFinite(parsed.maxUnlockedLevel)
        ? Math.max(1, Math.min(this.totalLevels, Math.floor(parsed.maxUnlockedLevel)))
        : 1;
      const clearedLevels = Array.isArray(parsed.clearedLevels)
        ? Array.from(
            new Set(
              parsed.clearedLevels
                .map((n) => Math.floor(Number(n)))
                .filter((n) => Number.isFinite(n) && n >= 1 && n <= this.totalLevels)
            )
          ).sort((a, b) => a - b)
        : [];
      const muted = Boolean(parsed.muted);
      const tutorialDone = Boolean(parsed.tutorialDone) || clearedLevels.length > 0;

      return { bestScore, maxUnlockedLevel, clearedLevels, muted, tutorialDone };
    } catch {
      return fallback;
    }
  }

  save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      return true;
    } catch {
      return false;
    }
  }

  getBestScore() {
    return this.state.bestScore;
  }

  getMaxUnlockedLevel() {
    return this.state.maxUnlockedLevel;
  }

  getClearedLevels() {
    return this.state.clearedLevels;
  }

  isLevelUnlocked(levelId) {
    return levelId >= 1 && levelId <= this.state.maxUnlockedLevel;
  }

  isLevelCleared(levelId) {
    return this.state.clearedLevels.includes(levelId);
  }

  isMuted() {
    return this.state.muted;
  }

  setMuted(muted) {
    const next = Boolean(muted);
    if (this.state.muted !== next) {
      this.state.muted = next;
      this.save();
    }
    return this.state.muted;
  }

  isTutorialDone() {
    return Boolean(this.state.tutorialDone);
  }

  markTutorialDone() {
    if (!this.state.tutorialDone) {
      this.state.tutorialDone = true;
      this.save();
    }
  }

  recordScore(score) {
    const clean = Math.max(0, Math.floor(Number(score) || 0));
    if (clean > this.state.bestScore) {
      this.state.bestScore = clean;
      this.save();
      return true;
    }
    return false;
  }

  recordLevelClear(levelId) {
    const cleanId = Math.floor(Number(levelId) || 1);
    let changed = false;

    if (cleanId >= 1 && cleanId <= this.totalLevels && !this.state.clearedLevels.includes(cleanId)) {
      this.state.clearedLevels.push(cleanId);
      this.state.clearedLevels.sort((a, b) => a - b);
      changed = true;
    }

    const nextUnlock = Math.min(this.totalLevels, cleanId + 1);
    if (nextUnlock > this.state.maxUnlockedLevel) {
      this.state.maxUnlockedLevel = nextUnlock;
      changed = true;
    }

    if (!this.state.tutorialDone) {
      this.state.tutorialDone = true;
      changed = true;
    }

    if (changed) {
      this.save();
    }
    return changed;
  }
}
