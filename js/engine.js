/* ==========================================================================
   G0815: Crucible Abacus — Core Engine, Input Handling & Lifecycle Control
   ========================================================================== */
(function (global) {
  'use strict';

  const ns = (global.CrucibleAbacus = global.CrucibleAbacus || {});

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let lastTimestamp = 0;
  let listenersBound = false;

  const keysHeld = {};
  let dragTarget = null; // { colIdx, beadIdx, startY, moved }

  const session = {
    active: false,
    paused: false,
    ended: false,
    levelId: 1,
    levelConfig: null,
    waveIndex: 0,
    score: 0,
    integrity: 100,
    combo: 1.0,
    crustsCleared: 0,
    waveState: null,
    handlers: null
  };

  function getPhysics() { return ns.Physics; }
  function getRenderer() { return ns.Renderer; }
  function getSound() { return ns.SoundFX; }

  function canvasPointFromEvent(ev) {
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / (rect.width || 1);
    const scaleY = canvas.height / (rect.height || 1);
    return {
      x: (ev.clientX - rect.left) * scaleX,
      y: (ev.clientY - rect.top) * scaleY
    };
  }

  function findHitTarget(pt) {
    const state = session.waveState;
    if (!state) return null;

    // 1. Check active Sweeper Crusts (clickable to shatter!)
    for (let i = 0; i < state.sweepers.length; i += 1) {
      const sw = state.sweepers[i];
      if (sw.telegraph <= 0 && Math.hypot(pt.x - sw.x, pt.y - sw.y) <= sw.radius + 12) {
        return { type: 'sweeper', index: i };
      }
    }

    // 2. Check Beads
    for (let c = 0; c < state.columns.length; c += 1) {
      const col = state.columns[c];
      for (let b = 0; b < col.beads.length; b += 1) {
        const bead = col.beads[b];
        if (Math.hypot(pt.x - col.x, pt.y - bead.y) <= bead.radius + 10) {
          return { type: 'bead', colIdx: c, beadIdx: b };
        }
      }
    }

    // 3. Check Coupled Gears
    for (let g = 0; g < state.gears.length; g += 1) {
      const gear = state.gears[g];
      if (Math.hypot(pt.x - gear.x, pt.y - gear.y) <= gear.radius + 10) {
        return { type: 'gear', gearIdx: g };
      }
    }

    // 4. Check Puzzle Ring Crests (allows clutching any column 0..N-1 directly)
    for (let c = 0; c < state.columns.length; c += 1) {
      const col = state.columns[c];
      if (Math.hypot(pt.x - col.x, pt.y - 88) <= 38) {
        return { type: 'ring', colIdx: c };
      }
    }

    // 5. Check Tongs Rail Area (click rail to reposition Tongs Carriage)
    if (pt.y >= getPhysics().TONGS_Y - 38) {
      return { type: 'rail', x: pt.x };
    }

    return null;
  }

  function shatterBeadCrust(colIdx, beadIdx) {
    const state = session.waveState;
    if (!state || state.sealing) return false;
    const col = state.columns[colIdx];
    if (!col) return false;
    const bead = col.beads[beadIdx];
    if (!bead || !bead.crusted) return false;

    bead.crusted = false;
    bead.flashTimer = 0.35;
    session.crustsCleared += 1;
    session.score += 40;
    getSound().crustShatter();
    getPhysics().spawnParticles(state, col.x, bead.y, '#c4b5fd', 12);
    getPhysics().spawnFloatingText(state, col.x, bead.y - 20, '+40 SHATTERED', '#c4b5fd');
    emitHudUpdate();
    return true;
  }

  function toggleBead(colIdx, beadIdx, forcedActive) {
    const state = session.waveState;
    if (!state || state.sealing) return false;
    const col = state.columns[colIdx];
    if (!col) return false;
    const bead = col.beads[beadIdx];
    if (!bead) return false;

    if (bead.crusted) {
      return shatterBeadCrust(colIdx, beadIdx);
    }

    const nextActive = typeof forcedActive === 'boolean' ? forcedActive : !bead.active;
    if (nextActive === bead.active) {
      bead.dragging = false;
      return false;
    }

    bead.active = nextActive;
    bead.dragging = false;
    getSound().beadSlide(nextActive);

    const res = getPhysics().refreshColumnStatus(state, col);
    getPhysics().applyCoupledGearMomentum(state, colIdx, bead.value);

    if (res.becameBalanced) {
      getSound().columnBalanced();
      getPhysics().spawnParticles(state, col.x, 88, '#34d399', 10);
    }

    checkWaveSeal();
    emitHudUpdate();
    return true;
  }

  function pulseGearClutch(targetColIdx) {
    const state = session.waveState;
    if (!state || state.sealing) return false;

    if (!state.requiresRingAlign) {
      // Visual spin in Level 1
      const gear = state.gears[Math.min(targetColIdx, state.gears.length - 1)];
      if (gear) gear.angularVel = 8;
      getSound().gearClutch();
      return true;
    }

    const numCols = state.columns.length;
    const safeIdx = ((targetColIdx % numCols) + numCols) % numCols;
    const alignedNow = getPhysics().rotatePuzzleRing(state, safeIdx, 1);

    // Spin nearby gear
    const gIdx = Math.min(safeIdx, state.gears.length - 1);
    if (state.gears[gIdx]) {
      state.gears[gIdx].angularVel = 9.5;
      state.gears[gIdx].highlightTimer = 0.4;
    }

    getSound().gearClutch();
    if (alignedNow) {
      getSound().ringAligned();
      getPhysics().spawnParticles(state, state.columns[safeIdx].x, 88, '#fbbf24', 8);
    }

    checkWaveSeal();
    emitHudUpdate();
    return true;
  }

  function chipCurrentColumn() {
    const state = session.waveState;
    if (!state || state.sealing) return false;
    const colIdx = state.player.targetCol;

    // First check if a sweeper is hovering near this column
    const colX = state.columns[colIdx].x;
    for (let i = state.sweepers.length - 1; i >= 0; i -= 1) {
      const sw = state.sweepers[i];
      if (sw.telegraph <= 0 && Math.abs(sw.x - colX) < 58) {
        state.sweepers.splice(i, 1);
        session.crustsCleared += 1;
        session.score += 60;
        getSound().crustShatter();
        getPhysics().spawnParticles(state, sw.x, sw.y, '#ddd6fe', 14);
        getPhysics().spawnFloatingText(state, sw.x, sw.y - 20, '+60 INTERCEPT', '#ddd6fe');
        emitHudUpdate();
        return true;
      }
    }

    // Otherwise shatter first crusted bead on current column
    const col = state.columns[colIdx];
    for (let b = 0; b < col.beads.length; b += 1) {
      if (col.beads[b].crusted) {
        return shatterBeadCrust(colIdx, b);
      }
    }
    return false;
  }

  function checkWaveSeal() {
    const state = session.waveState;
    if (!state || state.sealing) return;
    if (!getPhysics().areAllColumnsBalanced(state)) return;

    state.sealing = true;
    state.sealTimer = 1.05;

    const timeBonus = Math.round(state.timeLeft * 25);
    const colBonus = state.columns.length * 150;
    const wavePoints = Math.round((colBonus + timeBonus) * session.combo);
    session.score += wavePoints;
    session.combo = Math.min(2.0, Math.round((session.combo + 0.25) * 100) / 100);

    getSound().waveSeal();
    getPhysics().spawnFloatingText(
      state,
      getPhysics().CANVAS_W / 2,
      getPhysics().CANVAS_H / 2 - 70,
      '+' + wavePoints + ' WAVE SEALED',
      '#34d399'
    );
    emitHudUpdate();
  }

  function completeWaveOrLevel() {
    const cfg = session.levelConfig;
    if (session.waveIndex + 1 < cfg.waves.length) {
      session.waveIndex += 1;
      session.waveState = getPhysics().createWaveState(cfg, session.waveIndex);
      emitHudUpdate();
    } else {
      finishLevelSuccess();
    }
  }

  function finishLevelSuccess() {
    session.active = false;
    session.ended = true;
    stopLoop();

    const integrityBonus = Math.round(session.integrity * 5);
    const levelBonus = session.levelConfig.baseBonus;
    const finalScore = session.score + integrityBonus + levelBonus;
    session.score = finalScore;

    let stars = 1;
    if (session.integrity >= 60) stars = 2;
    if (session.integrity >= 85 && session.combo >= 1.25) stars = 3;

    const unlockRes = ns.GameState.recordLevelCompletion(session.levelId, finalScore, stars);
    getSound().levelWin();

    if (session.handlers && session.handlers.onLevelComplete) {
      session.handlers.onLevelComplete({
        levelId: session.levelId,
        levelConfig: session.levelConfig,
        wavesCompleted: session.levelConfig.waves.length,
        integrity: session.integrity,
        score: finalScore,
        stars: stars,
        newlyUnlocked: unlockRes.newlyUnlocked,
        isFinalLevel: session.levelId === ns.GameState.TOTAL_LEVELS
      });
    }
  }

  function triggerGameOver(title, reason) {
    if (session.ended) return;
    session.active = false;
    session.ended = true;
    stopLoop();
    getSound().gameOver();

    if (session.handlers && session.handlers.onGameOver) {
      session.handlers.onGameOver({
        title: title,
        reason: reason,
        levelId: session.levelId,
        levelConfig: session.levelConfig,
        waveReached: session.waveIndex + 1,
        totalWaves: session.levelConfig.waves.length,
        score: session.score
      });
    }
  }

  function handlePlayerHit(damage) {
    session.integrity = Math.max(0, session.integrity - damage);
    session.combo = 1.0;
    getSound().damage();
    emitHudUpdate();
    if (session.integrity <= 0) {
      triggerGameOver('Crucible Shattered!', 'Cooling slag impacts depleted your Crucible Integrity.');
    }
  }

  function emitHudUpdate() {
    if (!session.handlers || !session.handlers.onHudUpdate || !session.waveState) return;
    const state = session.waveState;
    session.handlers.onHudUpdate({
      levelName: session.levelConfig.shortName,
      waveNumber: session.waveIndex + 1,
      totalWaves: session.levelConfig.waves.length,
      score: session.score,
      combo: session.combo,
      timeLeft: state.timeLeft,
      timeLimit: state.timeLimit,
      integrity: session.integrity,
      balancedCount: getPhysics().countBalancedColumns(state),
      totalColumns: state.columns.length,
      hint: state.hint
    });
  }

  function step(timestamp) {
    if (!session.active || session.paused) {
      rafId = null;
      return;
    }

    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = Math.min(0.05, Math.max(0.001, (timestamp - lastTimestamp) / 1000));
    lastTimestamp = timestamp;

    const state = session.waveState;
    const player = state.player;

    // Continuous Keyboard Horizontal Movement for Tongs Carriage
    let moveDir = 0;
    if (keysHeld['ArrowLeft'] || keysHeld['KeyA']) moveDir -= 1;
    if (keysHeld['ArrowRight'] || keysHeld['KeyD']) moveDir += 1;
    if (moveDir !== 0) {
      player.x += moveDir * player.speed * dt;
    }

    getPhysics().stepSimulation(state, dt, {
      onPlayerHit: handlePlayerHit
    });

    if (!session.active) return;

    if (state.sealing && state.sealTimer <= 0) {
      completeWaveOrLevel();
      if (!session.active) return;
    } else if (!state.sealing && state.timeLeft <= 0) {
      triggerGameOver('Ledger Locked!', 'Hydraulic clamps locked before all columns were balanced.');
      return;
    }

    getRenderer().renderFrame(ctx, session.waveState, getPhysics());
    emitHudUpdate();

    rafId = global.requestAnimationFrame(step);
  }

  function startLoop() {
    stopLoop();
    lastTimestamp = 0;
    rafId = global.requestAnimationFrame(step);
  }

  function stopLoop() {
    if (rafId !== null) {
      global.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function bindInputListeners() {
    if (listenersBound || !canvas) return;
    listenersBound = true;

    canvas.addEventListener('pointerdown', function (ev) {
      if (!session.active || session.paused || !session.waveState) return;
      if (canvas.focus) canvas.focus({ preventScroll: true });
      const pt = canvasPointFromEvent(ev);
      const hit = findHitTarget(pt);
      if (!hit) return;

      if (hit.type === 'sweeper') {
        const sw = session.waveState.sweepers[hit.index];
        if (sw) {
          session.waveState.sweepers.splice(hit.index, 1);
          session.crustsCleared += 1;
          session.score += 60;
          getSound().crustShatter();
          getPhysics().spawnParticles(session.waveState, sw.x, sw.y, '#ddd6fe', 14);
          getPhysics().spawnFloatingText(session.waveState, sw.x, sw.y - 20, '+60 SHATTERED', '#ddd6fe');
          emitHudUpdate();
        }
        return;
      }

      if (hit.type === 'gear') {
        pulseGearClutch(hit.gearIdx + 1);
        return;
      }

      if (hit.type === 'ring') {
        pulseGearClutch(hit.colIdx);
        return;
      }

      if (hit.type === 'rail') {
        session.waveState.player.x = hit.x;
        let nearestIdx = 0;
        let bestDist = Infinity;
        for (let c = 0; c < session.waveState.columns.length; c += 1) {
          const d = Math.abs(hit.x - session.waveState.columns[c].x);
          if (d < bestDist) { bestDist = d; nearestIdx = c; }
        }
        session.waveState.player.targetCol = nearestIdx;
        return;
      }

      if (hit.type === 'bead') {
        const col = session.waveState.columns[hit.colIdx];
        const bead = col.beads[hit.beadIdx];
        session.waveState.player.selectedBeadIdx = hit.beadIdx;
        if (bead.crusted) {
          shatterBeadCrust(hit.colIdx, hit.beadIdx);
          return;
        }
        bead.dragging = true;
        dragTarget = {
          colIdx: hit.colIdx,
          beadIdx: hit.beadIdx,
          startY: pt.y,
          moved: false
        };
        if (canvas.setPointerCapture) {
          try { canvas.setPointerCapture(ev.pointerId); } catch (_e) {}
        }
      }
    });

    canvas.addEventListener('pointermove', function (ev) {
      if (!dragTarget || !session.active || session.paused || !session.waveState) return;
      const pt = canvasPointFromEvent(ev);
      const col = session.waveState.columns[dragTarget.colIdx];
      const bead = col && col.beads[dragTarget.beadIdx];
      if (!bead) return;

      if (Math.abs(pt.y - dragTarget.startY) > 7) {
        dragTarget.moved = true;
      }
      bead.y = Math.max(getPhysics().ROD_TOP + 12, Math.min(getPhysics().ROD_BOTTOM - 12, pt.y));
    });

    function endDrag(ev) {
      if (!dragTarget || !session.waveState) return;
      const col = session.waveState.columns[dragTarget.colIdx];
      const bead = col && col.beads[dragTarget.beadIdx];
      if (bead) {
        if (dragTarget.moved) {
          const pt = canvasPointFromEvent(ev);
          const wantActive = pt.y < getPhysics().BEAM_Y;
          if (wantActive !== bead.active) {
            toggleBead(dragTarget.colIdx, dragTarget.beadIdx, wantActive);
          } else {
            bead.dragging = false;
          }
        } else {
          toggleBead(dragTarget.colIdx, dragTarget.beadIdx);
        }
      }
      dragTarget = null;
    }

    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    global.addEventListener('keydown', function (ev) {
      keysHeld[ev.code] = true;

      if (!session.active) return;

      if (ev.code === 'KeyP' || ev.code === 'Escape') {
        ev.preventDefault();
        if (session.handlers && session.handlers.onTogglePause) {
          session.handlers.onTogglePause();
        }
        return;
      }

      if (session.paused || !session.waveState) return;

      const targetTag = ev.target && ev.target.tagName;
      if (targetTag === 'BUTTON' && (ev.code === 'Space' || ev.code === 'Enter')) {
        return;
      }

      const state = session.waveState;
      const player = state.player;
      const numCols = state.columns.length;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(ev.code)) {
        ev.preventDefault();
      }

      if (ev.code === 'ArrowUp' || ev.code === 'KeyW') {
        player.selectedBeadIdx = (player.selectedBeadIdx + 3) % 4;
      } else if (ev.code === 'ArrowDown' || ev.code === 'KeyS') {
        player.selectedBeadIdx = (player.selectedBeadIdx + 1) % 4;
      } else if (ev.code === 'Space' || ev.code === 'Enter') {
        toggleBead(player.targetCol, player.selectedBeadIdx);
      } else if (ev.code === 'KeyF' || ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') {
        chipCurrentColumn();
      } else if (ev.code === 'KeyQ') {
        pulseGearClutch(player.targetCol);
      } else if (ev.code === 'KeyE') {
        pulseGearClutch((player.targetCol + 1) % numCols);
      } else if (ev.code.startsWith('Digit')) {
        const digit = Number(ev.code.replace('Digit', ''));
        if (digit >= 1 && digit <= numCols) {
          player.x = state.columns[digit - 1].x;
          player.targetCol = digit - 1;
        }
      }
    });

    global.addEventListener('keyup', function (ev) {
      keysHeld[ev.code] = false;
    });

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', function () {
        if (document.hidden && session.active && !session.paused) {
          if (session.handlers && session.handlers.onTogglePause) {
            session.handlers.onTogglePause();
          }
        }
      });
    }
  }

  const Engine = {
    init(canvasElement, handlers) {
      canvas = canvasElement;
      ctx = canvas ? canvas.getContext('2d') : null;
      session.handlers = handlers || {};
      bindInputListeners();
    },

    startLevel(levelId) {
      if (!ns.GameState.isLevelUnlocked(levelId)) {
        return { started: false, reason: 'locked' };
      }

      const cfg = ns.LevelRegistry.getById(levelId);
      if (!cfg) {
        return { started: false, reason: 'invalid_level' };
      }

      ns.GameState.setLastPlayedLevel(levelId);
      Object.keys(keysHeld).forEach(function (k) { keysHeld[k] = false; });
      dragTarget = null;

      session.active = true;
      session.paused = false;
      session.ended = false;
      session.levelId = levelId;
      session.levelConfig = cfg;
      session.waveIndex = 0;
      session.score = 0;
      session.integrity = 100;
      session.combo = 1.0;
      session.crustsCleared = 0;
      session.waveState = getPhysics().createWaveState(cfg, 0);

      emitHudUpdate();
      if (ctx) getRenderer().renderFrame(ctx, session.waveState, getPhysics());
      startLoop();

      return { started: true };
    },

    pause() {
      if (!session.active || session.paused) return false;
      session.paused = true;
      Object.keys(keysHeld).forEach(function (k) { keysHeld[k] = false; });
      stopLoop();
      return true;
    },

    resume() {
      if (!session.active || !session.paused) return false;
      session.paused = false;
      startLoop();
      return true;
    },

    stop() {
      session.active = false;
      session.paused = false;
      dragTarget = null;
      Object.keys(keysHeld).forEach(function (k) { keysHeld[k] = false; });
      stopLoop();
    },

    restartCurrentLevel() {
      if (!session.levelId) return false;
      return this.startLevel(session.levelId);
    },

    getSessionInfo() {
      return {
        active: session.active,
        paused: session.paused,
        levelId: session.levelId,
        waveNumber: session.waveIndex + 1,
        totalWaves: session.levelConfig ? session.levelConfig.waves.length : 0
      };
    },

    // Quick touch/control helpers exposed for HUD buttons
    actionMoveCol(delta) {
      if (!session.active || session.paused || !session.waveState) return;
      const state = session.waveState;
      const nextIdx = Math.max(0, Math.min(state.columns.length - 1, state.player.targetCol + delta));
      state.player.x = state.columns[nextIdx].x;
      state.player.targetCol = nextIdx;
    },

    actionSelectBead(delta) {
      if (!session.active || session.paused || !session.waveState) return;
      const player = session.waveState.player;
      player.selectedBeadIdx = (player.selectedBeadIdx + delta + 4) % 4;
    },

    actionSlideSelected() {
      if (!session.active || session.paused || !session.waveState) return;
      const player = session.waveState.player;
      toggleBead(player.targetCol, player.selectedBeadIdx);
    },

    actionChip() {
      chipCurrentColumn();
    },

    actionClutch() {
      if (!session.active || session.paused || !session.waveState) return;
      const state = session.waveState;
      pulseGearClutch((state.player.targetCol + 1) % state.columns.length);
    }
  };

  ns.Engine = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
