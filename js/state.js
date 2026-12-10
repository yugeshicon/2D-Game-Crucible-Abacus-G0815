/* ==========================================================================
   G0815: Crucible Abacus — Persistent & Session Game State Management
   ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'g0815_crucible_abacus_v1';
  const TOTAL_LEVELS = 3;

  function createDefaultData() {
    return {
      unlockedLevel: 1,
      completedLevels: { 1: false, 2: false, 3: false },
      bestScores: { 1: 0, 2: 0, 3: 0 },
      bestStars: { 1: 0, 2: 0, 3: 0 },
      muted: false,
      lastPlayedLevel: 1
    };
  }

  function safeReadStorage() {
    try {
      if (typeof global.localStorage === 'undefined') return null;
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (_err) {
      return null;
    }
  }

  function safeWriteStorage(data) {
    try {
      if (typeof global.localStorage === 'undefined') return;
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_err) {
      // Ignore storage quota or private mode failures gracefully
    }
  }

  function sanitizeData(raw) {
    const def = createDefaultData();
    if (!raw || typeof raw !== 'object') return def;

    const unlocked = Number(raw.unlockedLevel);
    def.unlockedLevel = Number.isInteger(unlocked)
      ? Math.max(1, Math.min(TOTAL_LEVELS, unlocked))
      : 1;

    for (let id = 1; id <= TOTAL_LEVELS; id += 1) {
      def.completedLevels[id] = Boolean(raw.completedLevels && raw.completedLevels[id]);
      const score = Number(raw.bestScores && raw.bestScores[id]);
      def.bestScores[id] = Number.isFinite(score) && score >= 0 ? Math.floor(score) : 0;
      const stars = Number(raw.bestStars && raw.bestStars[id]);
      def.bestStars[id] = Number.isInteger(stars) ? Math.max(0, Math.min(3, stars)) : 0;
    }

    // Ensure consistency: if level N is completed, N+1 must be unlocked
    for (let id = 1; id < TOTAL_LEVELS; id += 1) {
      if (def.completedLevels[id] && def.unlockedLevel < id + 1) {
        def.unlockedLevel = id + 1;
      }
    }

    def.muted = Boolean(raw.muted);
    const last = Number(raw.lastPlayedLevel);
    def.lastPlayedLevel =
      Number.isInteger(last) && last >= 1 && last <= def.unlockedLevel ? last : 1;

    return def;
  }

  let data = sanitizeData(safeReadStorage());

  const GameState = {
    TOTAL_LEVELS,

    getSnapshot() {
      return JSON.parse(JSON.stringify(data));
    },

    isLevelUnlocked(levelId) {
      const id = Number(levelId);
      return Number.isInteger(id) && id >= 1 && id <= TOTAL_LEVELS && id <= data.unlockedLevel;
    },

    isLevelCompleted(levelId) {
      return Boolean(data.completedLevels[levelId]);
    },

    getBestScore(levelId) {
      return data.bestScores[levelId] || 0;
    },

    getBestStars(levelId) {
      return data.bestStars[levelId] || 0;
    },

    getUnlockedLevel() {
      return data.unlockedLevel;
    },

    getRecommendedLevel() {
      for (let id = 1; id <= TOTAL_LEVELS; id += 1) {
        if (this.isLevelUnlocked(id) && !this.isLevelCompleted(id)) {
          return id;
        }
      }
      return data.unlockedLevel;
    },

    setLastPlayedLevel(levelId) {
      if (this.isLevelUnlocked(levelId)) {
        data.lastPlayedLevel = levelId;
        safeWriteStorage(data);
      }
    },

    isMuted() {
      return data.muted;
    },

    setMuted(muted) {
      data.muted = Boolean(muted);
      safeWriteStorage(data);
      return data.muted;
    },

    toggleMute() {
      return this.setMuted(!data.muted);
    },

    recordLevelCompletion(levelId, score, stars) {
      const id = Number(levelId);
      if (!this.isLevelUnlocked(id)) {
        return { newlyUnlocked: null };
      }

      const cleanScore = Math.max(0, Math.floor(Number(score) || 0));
      const cleanStars = Math.max(1, Math.min(3, Math.floor(Number(stars) || 1)));

      data.completedLevels[id] = true;
      if (cleanScore > data.bestScores[id]) {
        data.bestScores[id] = cleanScore;
      }
      if (cleanStars > data.bestStars[id]) {
        data.bestStars[id] = cleanStars;
      }

      let newlyUnlocked = null;
      if (id < TOTAL_LEVELS && data.unlockedLevel < id + 1) {
        data.unlockedLevel = id + 1;
        newlyUnlocked = id + 1;
      }

      data.lastPlayedLevel = newlyUnlocked || id;
      safeWriteStorage(data);
      return { newlyUnlocked };
    },

    getCampaignSummary() {
      let completedCount = 0;
      let totalStars = 0;
      let totalScore = 0;

      for (let id = 1; id <= TOTAL_LEVELS; id += 1) {
        if (data.completedLevels[id]) completedCount += 1;
        totalStars += data.bestStars[id] || 0;
        totalScore += data.bestScores[id] || 0;
      }

      return {
        unlockedLevel: data.unlockedLevel,
        completedCount,
        totalLevels: TOTAL_LEVELS,
        totalStars,
        maxStars: TOTAL_LEVELS * 3,
        totalScore,
        allCompleted: completedCount === TOTAL_LEVELS
      };
    },

    resetProgress() {
      const keepMuted = data.muted;
      data = createDefaultData();
      data.muted = keepMuted;
      safeWriteStorage(data);
      return this.getSnapshot();
    }
  };

  global.CrucibleAbacus = global.CrucibleAbacus || {};
  global.CrucibleAbacus.GameState = GameState;
})(typeof window !== 'undefined' ? window : globalThis);
