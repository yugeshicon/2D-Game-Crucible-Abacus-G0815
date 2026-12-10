/* ==========================================================================
   G0815: Crucible Abacus — UI Router, HUD Updates & Modal Controllers
   ========================================================================== */
(function (global) {
  'use strict';

  const ns = (global.CrucibleAbacus = global.CrucibleAbacus || {});

  let currentScreen = 'menu';
  let instructionsReturnScreen = 'menu';
  let resetConfirmTimer = null;
  let resetPending = false;
  let pendingNextLevel = 2;

  function $(id) {
    return document.getElementById(id);
  }

  function showToast(message, variant) {
    const container = $('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast' + (variant ? ' toast--' + variant : '');
    el.textContent = message;
    container.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3000);
  }

  function renderStarsString(count) {
    let out = '';
    for (let i = 1; i <= 3; i += 1) {
      out += i <= count ? '\u2605' : '\u2606';
    }
    return out;
  }

  function hideAllModals() {
    const layer = $('overlay-layer');
    if (layer) layer.hidden = true;
    ['modal-pause', 'modal-complete', 'modal-gameover', 'modal-victory'].forEach(function (id) {
      const m = $(id);
      if (m) m.hidden = true;
    });
  }

  function openModal(modalId, focusTargetId) {
    hideAllModals();
    const layer = $('overlay-layer');
    const modal = $(modalId);
    if (!layer || !modal) return;
    layer.hidden = false;
    modal.hidden = false;
    if (focusTargetId && $(focusTargetId)) {
      $(focusTargetId).focus();
    }
  }

  function showScreen(screenKey) {
    const screens = {
      menu: $('screen-menu'),
      intro: $('screen-intro'),
      levels: $('screen-levels'),
      instructions: $('screen-instructions'),
      game: $('screen-game')
    };

    Object.keys(screens).forEach(function (key) {
      const el = screens[key];
      if (!el) return;
      const active = key === screenKey;
      el.hidden = !active;
      el.classList.toggle('screen--active', active);
    });

    currentScreen = screenKey;

    if (screenKey === 'menu') {
      refreshMenuState();
    } else if (screenKey === 'levels') {
      renderLevelSelect();
    }
  }

  function refreshMuteUI() {
    const muted = ns.GameState.isMuted();
    const menuBtn = $('btn-menu-mute');
    const menuLabel = $('menu-mute-label');
    const hudBtn = $('btn-hud-mute');

    if (menuBtn) menuBtn.setAttribute('aria-pressed', String(muted));
    if (menuLabel) menuLabel.textContent = muted ? 'Sound: Off' : 'Sound: On';
    if (hudBtn) {
      hudBtn.setAttribute('aria-pressed', String(muted));
      hudBtn.textContent = muted ? '\uD83D\uDD07' : '\uD83D\uDD0A';
      hudBtn.title = muted ? 'Unmute Sound' : 'Mute Sound';
    }
  }

  function refreshMenuState() {
    const summary = ns.GameState.getCampaignSummary();
    const recLevel = ns.GameState.getRecommendedLevel();
    const recCfg = ns.LevelRegistry.getById(recLevel);

    const playLabel = $('play-continue-label');
    if (playLabel) {
      if (summary.allCompleted) {
        playLabel.textContent = 'Replay Level ' + recLevel;
      } else if (summary.completedCount > 0) {
        playLabel.textContent = 'Continue: ' + (recCfg ? recCfg.code : 'L' + recLevel);
      } else {
        playLabel.textContent = 'Start Level 1';
      }
    }

    if ($('menu-unlocked-value')) {
      $('menu-unlocked-value').textContent = 'Level ' + summary.unlockedLevel + ' / ' + summary.totalLevels;
    }
    if ($('menu-completed-value')) {
      $('menu-completed-value').textContent = summary.completedCount + ' / ' + summary.totalLevels;
    }
    if ($('menu-stars-value')) {
      $('menu-stars-value').textContent = summary.totalStars + ' / ' + summary.maxStars + ' \u2605';
    }
    if ($('menu-total-score')) {
      $('menu-total-score').textContent = summary.totalScore.toLocaleString();
    }

    refreshMuteUI();
  }

  function renderLevelSelect() {
    const grid = $('levels-grid');
    if (!grid) return;

    const levels = ns.LevelRegistry.getAll();
    const summary = ns.GameState.getCampaignSummary();
    if ($('levels-summary-pill')) {
      $('levels-summary-pill').textContent = summary.completedCount + ' / ' + summary.totalLevels + ' Complete';
    }

    grid.innerHTML = '';

    levels.forEach(function (lvl) {
      const unlocked = ns.GameState.isLevelUnlocked(lvl.id);
      const completed = ns.GameState.isLevelCompleted(lvl.id);
      const bestScore = ns.GameState.getBestScore(lvl.id);
      const bestStars = ns.GameState.getBestStars(lvl.id);

      const card = document.createElement('article');
      card.className = 'card level-card' +
        (unlocked ? '' : ' level-card--locked') +
        (completed ? ' level-card--completed' : '');
      card.setAttribute('role', 'listitem');

      const statusClass = completed
        ? 'status-chip--completed'
        : unlocked
          ? 'status-chip--unlocked'
          : 'status-chip--locked';
      const statusText = completed ? 'Completed' : unlocked ? 'Unlocked' : 'Locked';

      const tagsHtml = lvl.tags
        .map(function (t) {
          return '<span class="level-tag">' + t + '</span>';
        })
        .join('');

      card.innerHTML =
        '<div>' +
          '<div class="level-card-top">' +
            '<span class="level-num">Level ' + lvl.id + ' \u2022 ' + lvl.difficulty + '</span>' +
            '<span class="status-chip ' + statusClass + '">' + statusText + '</span>' +
          '</div>' +
          '<h2 class="level-card-title">' + lvl.title + '</h2>' +
          '<p class="level-card-desc">' + lvl.description + '</p>' +
          '<div class="level-tags">' + tagsHtml + '</div>' +
        '</div>' +
        '<div>' +
          '<div class="level-card-stats">' +
            '<span>Best: <strong class="tabular">' + bestScore.toLocaleString() + '</strong></span>' +
            '<span class="level-stars" aria-label="Best Stars">' + renderStarsString(bestStars) + '</span>' +
          '</div>' +
          '<button type="button" class="btn ' +
            (unlocked ? (completed ? 'btn--secondary' : 'btn--primary') : 'btn--outline') +
            ' btn--full" style="margin-top:0.75rem" ' +
            (unlocked ? '' : 'aria-disabled="true"') +
            ' data-level-id="' + lvl.id + '">' +
            (unlocked ? (completed ? 'Replay Level ' + lvl.id : 'Play Level ' + lvl.id) : 'Complete Level ' + (lvl.id - 1) + ' to Unlock') +
          '</button>' +
        '</div>';

      const btn = card.querySelector('button[data-level-id]');
      btn.addEventListener('click', function () {
        ns.SoundFX.uiClick();
        if (!ns.GameState.isLevelUnlocked(lvl.id)) {
          showToast('Level ' + lvl.id + ' is locked! Complete Level ' + (lvl.id - 1) + ' first.', 'danger');
          return;
        }
        launchLevel(lvl.id);
      });

      grid.appendChild(card);
    });
  }

  function launchLevel(levelId) {
    if (!ns.GameState.isLevelUnlocked(levelId)) {
      showToast('Access denied: complete previous stage to unlock Level ' + levelId + '.', 'danger');
      return;
    }
    hideAllModals();
    showScreen('game');
    const result = ns.Engine.startLevel(levelId);
    if (!result.started) {
      showToast('Unable to start level (' + result.reason + ').', 'danger');
      showScreen('levels');
    }
  }

  function updateHud(hud) {
    if ($('hud-level-name')) $('hud-level-name').textContent = hud.levelName;
    if ($('hud-wave')) $('hud-wave').textContent = hud.waveNumber + ' / ' + hud.totalWaves;
    if ($('hud-score')) $('hud-score').textContent = hud.score.toLocaleString();

    const comboBadge = $('hud-combo-badge');
    if (comboBadge) {
      comboBadge.hidden = hud.combo <= 1.01;
      if ($('hud-combo')) $('hud-combo').textContent = 'x' + hud.combo.toFixed(2);
    }

    // Timer bar
    const timePct = hud.timeLimit > 0 ? Math.max(0, Math.min(100, (hud.timeLeft / hud.timeLimit) * 100)) : 0;
    if ($('hud-timer-text')) $('hud-timer-text').textContent = hud.timeLeft.toFixed(1) + 's';
    const timerFill = $('hud-timer-fill');
    if (timerFill) {
      timerFill.style.width = timePct.toFixed(1) + '%';
      timerFill.className = 'meter-fill ' + (timePct < 25 ? 'meter-fill--danger' : 'meter-fill--amber');
    }

    // Integrity bar
    const intPct = Math.max(0, Math.min(100, hud.integrity));
    if ($('hud-integrity-text')) $('hud-integrity-text').textContent = Math.round(intPct) + '%';
    const intFill = $('hud-integrity-fill');
    if (intFill) {
      intFill.style.width = intPct.toFixed(1) + '%';
      intFill.className = 'meter-fill ' + (intPct <= 35 ? 'meter-fill--danger' : 'meter-fill--emerald');
    }

    // Status strip
    if ($('hud-objective-text')) $('hud-objective-text').textContent = hud.hint;
    if ($('hud-balanced-count')) {
      $('hud-balanced-count').textContent = 'Balanced: ' + hud.balancedCount + ' / ' + hud.totalColumns;
    }

    const dot = $('hud-status-dot');
    if (dot) {
      dot.className = 'status-dot' +
        (hud.balancedCount === hud.totalColumns
          ? ' status-dot--ready'
          : timePct < 25 || intPct <= 35
            ? ' status-dot--danger'
            : '');
    }
  }

  function handlePauseToggle() {
    const info = ns.Engine.getSessionInfo();
    if (!info.active) return;

    if (currentScreen === 'instructions' && instructionsReturnScreen === 'game-paused') {
      showScreen('game');
      openModal('modal-pause', 'btn-pause-resume');
      return;
    }

    if (currentScreen !== 'game') return;

    if (info.paused) {
      hideAllModals();
      ns.Engine.resume();
    } else {
      ns.Engine.pause();
      if ($('pause-level-info')) {
        $('pause-level-info').textContent =
          'Level ' + info.levelId + ' \u2022 Wave ' + info.waveNumber + ' of ' + info.totalWaves;
      }
      openModal('modal-pause', 'btn-pause-resume');
    }
  }

  function handleLevelComplete(res) {
    if (res.isFinalLevel) {
      const summary = ns.GameState.getCampaignSummary();
      if ($('vic-stage-score')) $('vic-stage-score').textContent = res.score.toLocaleString();
      if ($('vic-total-stars')) {
        $('vic-total-stars').textContent = summary.totalStars + ' / ' + summary.maxStars + ' \u2605';
      }
      if ($('vic-total-score')) $('vic-total-score').textContent = summary.totalScore.toLocaleString();
      openModal('modal-victory', 'btn-victory-levels');
      return;
    }

    if ($('complete-title')) {
      $('complete-title').textContent = res.levelConfig.title + ' Sealed!';
    }
    if ($('complete-stars')) {
      $('complete-stars').textContent = renderStarsString(res.stars);
    }
    if ($('comp-waves')) {
      $('comp-waves').textContent = res.wavesCompleted + ' / ' + res.wavesCompleted;
    }
    if ($('comp-integrity')) {
      $('comp-integrity').textContent = Math.round(res.integrity) + '%';
    }
    if ($('comp-score')) {
      $('comp-score').textContent = res.score.toLocaleString();
    }

    const unlockBanner = $('complete-unlock-banner');
    if (unlockBanner) {
      if (res.newlyUnlocked) {
        unlockBanner.hidden = false;
        unlockBanner.textContent = 'Stage Unlocked: Level ' + res.newlyUnlocked + '!';
      } else {
        unlockBanner.hidden = true;
      }
    }

    pendingNextLevel = Math.min(ns.GameState.TOTAL_LEVELS, res.levelId + 1);
    const nextBtn = $('btn-complete-next');
    if (nextBtn) {
      nextBtn.textContent = 'Continue to Level ' + pendingNextLevel + ' \u2192';
    }

    openModal('modal-complete', 'btn-complete-next');
  }

  function handleGameOver(res) {
    if ($('gameover-title')) $('gameover-title').textContent = res.title;
    if ($('gameover-reason')) $('gameover-reason').textContent = res.reason;
    if ($('go-level')) $('go-level').textContent = res.levelConfig.shortName;
    if ($('go-wave')) $('go-wave').textContent = res.waveReached + ' / ' + res.totalWaves;
    if ($('go-score')) $('go-score').textContent = res.score.toLocaleString();
    openModal('modal-gameover', 'btn-gameover-retry');
  }

  function bindEvents() {
    // Generic data-nav buttons
    document.querySelectorAll('[data-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ns.SoundFX.uiClick();
        showScreen(btn.getAttribute('data-nav'));
      });
    });

    // Main Menu Actions
    $('btn-play-continue').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      launchLevel(ns.GameState.getRecommendedLevel());
    });

    $('btn-open-levels').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      showScreen('levels');
    });

    $('btn-open-intro').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      showScreen('intro');
    });

    $('btn-open-instructions').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      instructionsReturnScreen = 'menu';
      showScreen('instructions');
    });

    $('btn-intro-start').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      launchLevel(1);
    });

    $('btn-instructions-back').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      if (instructionsReturnScreen === 'game-paused') {
        showScreen('game');
        openModal('modal-pause', 'btn-pause-resume');
      } else {
        showScreen(instructionsReturnScreen);
      }
    });

    // Sound Mute Buttons
    function onToggleMute(ev) {
      ns.GameState.toggleMute();
      refreshMuteUI();
      ns.SoundFX.uiClick();
      if (ev && ev.currentTarget) ev.currentTarget.blur();
    }
    $('btn-menu-mute').addEventListener('click', onToggleMute);
    $('btn-hud-mute').addEventListener('click', onToggleMute);

    // Reset Progress (safe two-click confirmation)
    $('btn-menu-reset').addEventListener('click', function () {
      const btn = $('btn-menu-reset');
      if (!resetPending) {
        resetPending = true;
        btn.textContent = 'Confirm Reset?';
        showToast('Click "Confirm Reset?" again to erase saved progress.');
        clearTimeout(resetConfirmTimer);
        resetConfirmTimer = setTimeout(function () {
          resetPending = false;
          btn.textContent = 'Reset Progress';
        }, 4000);
        return;
      }
      clearTimeout(resetConfirmTimer);
      resetPending = false;
      btn.textContent = 'Reset Progress';
      ns.GameState.resetProgress();
      refreshMenuState();
      showToast('Progress reset to Level 1.', 'success');
    });

    // HUD Controls
    $('btn-hud-pause').addEventListener('click', function (ev) {
      ns.SoundFX.uiClick();
      ev.currentTarget.blur();
      handlePauseToggle();
    });

    $('btn-hud-restart').addEventListener('click', function (ev) {
      ns.SoundFX.uiClick();
      ev.currentTarget.blur();
      ns.Engine.restartCurrentLevel();
    });

    $('btn-hud-help').addEventListener('click', function (ev) {
      ns.SoundFX.uiClick();
      ev.currentTarget.blur();
      ns.Engine.pause();
      instructionsReturnScreen = 'game-paused';
      hideAllModals();
      showScreen('instructions');
    });

    // Touch / Quick-Action Controls
    function bindQuickControl(id, fn) {
      const el = $(id);
      if (!el) return;
      el.addEventListener('click', function (ev) {
        ev.currentTarget.blur();
        fn();
      });
    }
    bindQuickControl('ctrl-left', function () { ns.Engine.actionMoveCol(-1); });
    bindQuickControl('ctrl-right', function () { ns.Engine.actionMoveCol(1); });
    bindQuickControl('ctrl-up', function () { ns.Engine.actionSelectBead(-1); });
    bindQuickControl('ctrl-down', function () { ns.Engine.actionSelectBead(1); });
    bindQuickControl('ctrl-slide', function () { ns.Engine.actionSlideSelected(); });
    bindQuickControl('ctrl-chip', function () { ns.Engine.actionChip(); });
    bindQuickControl('ctrl-clutch', function () { ns.Engine.actionClutch(); });

    // Pause Modal
    $('btn-pause-resume').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      hideAllModals();
      ns.Engine.resume();
    });
    $('btn-pause-restart').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      hideAllModals();
      ns.Engine.restartCurrentLevel();
    });
    $('btn-pause-help').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      instructionsReturnScreen = 'game-paused';
      hideAllModals();
      showScreen('instructions');
    });
    $('btn-pause-levels').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      hideAllModals();
      ns.Engine.stop();
      showScreen('levels');
    });
    $('btn-pause-menu').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      hideAllModals();
      ns.Engine.stop();
      showScreen('menu');
    });

    // Level Complete Modal
    $('btn-complete-next').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      launchLevel(pendingNextLevel);
    });
    $('btn-complete-replay').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      hideAllModals();
      ns.Engine.restartCurrentLevel();
    });
    $('btn-complete-levels').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      hideAllModals();
      showScreen('levels');
    });
    $('btn-complete-menu').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      hideAllModals();
      showScreen('menu');
    });

    // Game Over Modal
    $('btn-gameover-retry').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      hideAllModals();
      ns.Engine.restartCurrentLevel();
    });
    $('btn-gameover-levels').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      hideAllModals();
      showScreen('levels');
    });
    $('btn-gameover-menu').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      hideAllModals();
      showScreen('menu');
    });

    // Final Victory Modal
    $('btn-victory-replay3').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      launchLevel(3);
    });
    $('btn-victory-levels').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      hideAllModals();
      showScreen('levels');
    });
    $('btn-victory-menu').addEventListener('click', function () {
      ns.SoundFX.uiClick();
      hideAllModals();
      showScreen('menu');
    });
  }

  const UI = {
    init() {
      ns.Engine.init($('game-canvas'), {
        onHudUpdate: updateHud,
        onTogglePause: handlePauseToggle,
        onLevelComplete: handleLevelComplete,
        onGameOver: handleGameOver
      });
      bindEvents();
      showScreen('menu');
    },
    showScreen,
    launchLevel,
    showToast
  };

  ns.UI = UI;
})(typeof window !== 'undefined' ? window : globalThis);
