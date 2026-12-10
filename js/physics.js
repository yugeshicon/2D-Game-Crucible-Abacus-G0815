/* ==========================================================================
   G0815: Crucible Abacus — 2D Physics, Coupled Gears & Slag Hazard Logic
   ========================================================================== */
(function (global) {
  'use strict';

  const CANVAS_W = 960;
  const CANVAS_H = 580;
  const FRAME_LEFT = 84;
  const FRAME_RIGHT = 876;
  const BEAM_Y = 312;
  const ROD_TOP = 148;
  const ROD_BOTTOM = 474;
  const TONGS_Y = 520;

  const ACTIVE_SLOTS = [174, 208, 242, 276];
  const REST_SLOTS = [348, 382, 416, 450];

  function computeColumnX(numCols, colIdx) {
    const span = FRAME_RIGHT - FRAME_LEFT;
    const step = span / numCols;
    return FRAME_LEFT + step * (colIdx + 0.5);
  }

  function createWaveState(levelConfig, waveIndex) {
    const waveCfg = levelConfig.waves[waveIndex];
    const numCols = waveCfg.columns.length;

    const columns = waveCfg.columns.map(function (colCfg, cIdx) {
      const x = computeColumnX(numCols, cIdx);
      const beads = colCfg.beads.map(function (val, bIdx) {
        const active = Boolean(colCfg.initialActive && colCfg.initialActive[bIdx]);
        const targetY = active ? ACTIVE_SLOTS[bIdx] : REST_SLOTS[bIdx];
        return {
          id: cIdx + '-' + bIdx,
          colIdx: cIdx,
          beadIdx: bIdx,
          value: val,
          active: active,
          crusted: colCfg.crustedIndex === bIdx,
          y: targetY,
          targetY: targetY,
          radius: 17 + Math.min(4, val * 0.7),
          dragging: false,
          flashTimer: 0
        };
      });

      const currentSum = computeColSum(beads);
      const ringPhase = levelConfig.requiresRingAlign ? (colCfg.initialRing || 0) % 4 : 0;

      return {
        index: cIdx,
        x: x,
        target: colCfg.target,
        sum: currentSum,
        beads: beads,
        ringPhase: ringPhase,
        ringVisualAngle: ringPhase * (Math.PI / 2),
        balanced: currentSum === colCfg.target && (!levelConfig.requiresRingAlign || ringPhase === 0),
        pulseTimer: 0
      };
    });

    const gears = [];
    for (let i = 0; i < numCols - 1; i += 1) {
      gears.push({
        index: i,
        x: (columns[i].x + columns[i + 1].x) / 2,
        y: BEAM_Y,
        radius: numCols >= 5 ? 22 : 25,
        angle: 0,
        angularVel: 0,
        clutchCooldown: 0,
        highlightTimer: 0
      });
    }

    const startCol = Math.floor(numCols / 2);

    return {
      levelId: levelConfig.id,
      waveIndex: waveIndex,
      totalWaves: levelConfig.waves.length,
      coupledMode: levelConfig.coupledMode,
      requiresRingAlign: levelConfig.requiresRingAlign,
      hint: waveCfg.hint,
      timeLimit: waveCfg.timeLimit,
      timeLeft: waveCfg.timeLimit,
      slagConfig: Object.assign({}, waveCfg.slag),
      columns: columns,
      gears: gears,
      player: {
        x: columns[startCol].x,
        y: TONGS_Y,
        targetCol: startCol,
        selectedBeadIdx: 0,
        width: 58,
        height: 24,
        speed: 440,
        invulnTimer: 0,
        hitFlash: 0
      },
      drops: [],
      sweepers: [],
      vents: [],
      particles: [],
      floatingTexts: [],
      dropSpawnTimer: Math.max(1.8, waveCfg.slag.dropInterval * 0.65),
      sweeperSpawnTimer: waveCfg.slag.sweeperInterval > 0 ? waveCfg.slag.sweeperInterval * 0.75 : 999,
      ventSpawnTimer: levelConfig.id >= 3 ? 4.8 : 999,
      shakeTimer: 0,
      shakeIntensity: 0,
      sealTimer: 0,
      sealing: false
    };
  }

  function computeColSum(beads) {
    let total = 0;
    for (let i = 0; i < beads.length; i += 1) {
      if (beads[i].active) total += beads[i].value;
    }
    return total;
  }

  function refreshColumnStatus(state, col) {
    col.sum = computeColSum(col.beads);
    const wasBalanced = col.balanced;
    const sumOk = col.sum === col.target;
    const ringOk = !state.requiresRingAlign || col.ringPhase === 0;
    col.balanced = sumOk && ringOk;
    if (!wasBalanced && col.balanced) {
      col.pulseTimer = 0.55;
    }
    return { becameBalanced: !wasBalanced && col.balanced };
  }

  function rotatePuzzleRing(state, colIdx, steps) {
    const col = state.columns[colIdx];
    if (!col) return false;
    col.ringPhase = (((col.ringPhase + steps) % 4) + 4) % 4;
    const res = refreshColumnStatus(state, col);
    return res.becameBalanced || col.ringPhase === 0;
  }

  function applyCoupledGearMomentum(state, sourceColIdx, beadValue) {
    const numCols = state.columns.length;
    const stepSize = state.coupledMode === 'cascade' && beadValue >= 3 ? 2 : 1;

    // Spin adjacent gears visually
    if (sourceColIdx > 0 && state.gears[sourceColIdx - 1]) {
      state.gears[sourceColIdx - 1].angularVel = -7.5;
      state.gears[sourceColIdx - 1].highlightTimer = 0.45;
    }
    if (sourceColIdx < state.gears.length && state.gears[sourceColIdx]) {
      state.gears[sourceColIdx].angularVel = 7.5;
      state.gears[sourceColIdx].highlightTimer = 0.45;
    }

    if (state.coupledMode === 'visual') {
      return [];
    }

    const rotatedCols = [];
    if (state.coupledMode === 'adjacent') {
      const rightIdx = (sourceColIdx + 1) % numCols;
      rotatePuzzleRing(state, rightIdx, 1);
      rotatedCols.push(rightIdx);
    } else if (state.coupledMode === 'cascade') {
      const leftIdx = (sourceColIdx - 1 + numCols) % numCols;
      const rightIdx = (sourceColIdx + 1) % numCols;
      rotatePuzzleRing(state, leftIdx, stepSize);
      if (rightIdx !== leftIdx) {
        rotatePuzzleRing(state, rightIdx, stepSize);
      }
      rotatedCols.push(leftIdx, rightIdx);
    }

    return rotatedCols;
  }

  function spawnParticles(state, x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 45 + Math.random() * 145;
      state.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: 2.5 + Math.random() * 3.5,
        color: color
      });
    }
  }

  function spawnFloatingText(state, x, y, text, color) {
    state.floatingTexts.push({
      x: x,
      y: y,
      text: text,
      color: color || '#fbbf24',
      life: 0.95,
      maxLife: 0.95
    });
  }

  function areAllColumnsBalanced(state) {
    for (let i = 0; i < state.columns.length; i += 1) {
      if (!state.columns[i].balanced) return false;
    }
    return true;
  }

  function countBalancedColumns(state) {
    let count = 0;
    for (let i = 0; i < state.columns.length; i += 1) {
      if (state.columns[i].balanced) count += 1;
    }
    return count;
  }

  function spawnSlagDrop(state) {
    const cfg = state.slagConfig;
    if (state.drops.length >= cfg.maxActiveDrops) return;

    const numCols = state.columns.length;
    const occupied = new Set(state.drops.map(function (d) { return d.colIdx; }));
    const candidates = [];
    for (let i = 0; i < numCols; i += 1) {
      if (!occupied.has(i)) candidates.push(i);
    }
    if (candidates.length === 0) return;

    const colIdx = candidates[Math.floor(Math.random() * candidates.length)];
    const col = state.columns[colIdx];

    state.drops.push({
      colIdx: colIdx,
      x: col.x,
      y: ROD_TOP - 18,
      radius: 15,
      telegraph: cfg.telegraphTime,
      maxTelegraph: cfg.telegraphTime,
      speed: cfg.dropSpeed,
      hasCrusted: false
    });
  }

  function spawnSlagSweeper(state) {
    const cfg = state.slagConfig;
    if (!cfg.sweeperInterval || cfg.sweeperInterval <= 0) return;
    if (state.sweepers.length >= 2) return;

    const fromLeft = Math.random() < 0.5;
    const laneY = Math.random() < 0.5 ? 242 : 382;

    state.sweepers.push({
      x: fromLeft ? 28 : CANVAS_W - 28,
      y: laneY,
      dir: fromLeft ? 1 : -1,
      speed: cfg.sweeperSpeed,
      telegraph: 1.15,
      radius: 20,
      angle: 0,
      touchedCols: {}
    });
  }

  function spawnRailVent(state) {
    if (state.vents.length >= 1) return;
    const numCols = state.columns.length;
    const colIdx = Math.floor(Math.random() * numCols);
    state.vents.push({
      colIdx: colIdx,
      x: state.columns[colIdx].x,
      y: TONGS_Y,
      telegraph: 1.55,
      maxTelegraph: 1.55,
      eruptTimer: 0.45,
      erupted: false,
      hitPlayer: false
    });
  }

  function stepSimulation(state, dt, callbacks) {
    // 1. Update Countdown Timer (unless sealing)
    if (!state.sealing) {
      state.timeLeft = Math.max(0, state.timeLeft - dt);
    }

    // 2. Smooth Bead Interpolation & Flash Timers
    for (let c = 0; c < state.columns.length; c += 1) {
      const col = state.columns[c];
      if (col.pulseTimer > 0) col.pulseTimer = Math.max(0, col.pulseTimer - dt);

      // Shortest angular interpolation for Puzzle Ring
      const targetAngle = col.ringPhase * (Math.PI / 2);
      let diff = targetAngle - col.ringVisualAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      col.ringVisualAngle += diff * Math.min(1, dt * 14);

      for (let b = 0; b < col.beads.length; b += 1) {
        const bead = col.beads[b];
        if (bead.flashTimer > 0) bead.flashTimer = Math.max(0, bead.flashTimer - dt);
        if (!bead.dragging) {
          bead.targetY = bead.active ? ACTIVE_SLOTS[b] : REST_SLOTS[b];
          bead.y += (bead.targetY - bead.y) * Math.min(1, dt * 18);
        }
      }
    }

    // 3. Coupled Gears Spin Physics
    for (let g = 0; g < state.gears.length; g += 1) {
      const gear = state.gears[g];
      if (gear.clutchCooldown > 0) gear.clutchCooldown = Math.max(0, gear.clutchCooldown - dt);
      if (gear.highlightTimer > 0) gear.highlightTimer = Math.max(0, gear.highlightTimer - dt);
      gear.angle += gear.angularVel * dt;
      gear.angularVel *= Math.pow(0.08, dt);
      if (Math.abs(gear.angularVel) < 0.05) gear.angularVel = 0;
    }

    // 4. Player Tongs Carriage Movement
    const player = state.player;
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (player.hitFlash > 0) player.hitFlash = Math.max(0, player.hitFlash - dt);

    const minX = state.columns[0].x - 28;
    const maxX = state.columns[state.columns.length - 1].x + 28;
    player.x = Math.max(minX, Math.min(maxX, player.x));

    // Update closest column index
    let closestIdx = 0;
    let bestDist = Infinity;
    for (let c = 0; c < state.columns.length; c += 1) {
      const d = Math.abs(player.x - state.columns[c].x);
      if (d < bestDist) {
        bestDist = d;
        closestIdx = c;
      }
    }
    player.targetCol = closestIdx;

    if (state.sealing) {
      state.sealTimer -= dt;
      return;
    }

    // 5. Spawn Slag Hazards
    state.dropSpawnTimer -= dt;
    if (state.dropSpawnTimer <= 0) {
      spawnSlagDrop(state);
      state.dropSpawnTimer = state.slagConfig.dropInterval * (0.85 + Math.random() * 0.3);
    }

    if (state.slagConfig.sweeperInterval > 0) {
      state.sweeperSpawnTimer -= dt;
      if (state.sweeperSpawnTimer <= 0) {
        spawnSlagSweeper(state);
        state.sweeperSpawnTimer = state.slagConfig.sweeperInterval * (0.85 + Math.random() * 0.3);
      }
    }

    if (state.levelId >= 3) {
      state.ventSpawnTimer -= dt;
      if (state.ventSpawnTimer <= 0) {
        spawnRailVent(state);
        state.ventSpawnTimer = 4.6 + Math.random() * 1.4;
      }
    }

    // 6. Step Falling Slag Drops & Collisions
    for (let i = state.drops.length - 1; i >= 0; i -= 1) {
      const drop = state.drops[i];
      if (drop.telegraph > 0) {
        drop.telegraph = Math.max(0, drop.telegraph - dt);
        continue;
      }

      drop.y += drop.speed * dt;
      const col = state.columns[drop.colIdx];

      // Encrust one uncrusted bead if passing through it
      if (!drop.hasCrusted && col) {
        for (let b = 0; b < col.beads.length; b += 1) {
          const bead = col.beads[b];
          if (!bead.crusted && !bead.dragging && Math.abs(drop.y - bead.y) < bead.radius) {
            bead.crusted = true;
            bead.flashTimer = 0.4;
            drop.hasCrusted = true;
            spawnParticles(state, col.x, bead.y, '#a78bfa', 8);
            spawnFloatingText(state, col.x, bead.y - 20, 'CRUSTED!', '#c4b5fd');
            break;
          }
        }
      }

      // Collision with Tongs Carriage on bottom rail
      if (Math.abs(drop.y - player.y) < drop.radius + player.height * 0.5 &&
          Math.abs(drop.x - player.x) < drop.radius + player.width * 0.45) {
        if (player.invulnTimer <= 0) {
          player.invulnTimer = 0.95;
          player.hitFlash = 0.45;
          state.shakeTimer = 0.25;
          state.shakeIntensity = 7;
          spawnParticles(state, player.x, player.y, '#fb7185', 14);
          spawnFloatingText(state, player.x, player.y - 26, '-20% INTEGRITY', '#fb7185');
          if (callbacks && callbacks.onPlayerHit) {
            callbacks.onPlayerHit(20, 'Struck by falling slag!');
          }
        }
        state.drops.splice(i, 1);
        continue;
      }

      if (drop.y > CANVAS_H - 18) {
        spawnParticles(state, drop.x, CANVAS_H - 22, '#64748b', 5);
        state.drops.splice(i, 1);
      }
    }

    // 7. Step Horizontal Slag Sweepers
    for (let i = state.sweepers.length - 1; i >= 0; i -= 1) {
      const sw = state.sweepers[i];
      sw.angle += sw.dir * dt * 6;
      if (sw.telegraph > 0) {
        sw.telegraph = Math.max(0, sw.telegraph - dt);
        continue;
      }

      sw.x += sw.dir * sw.speed * dt;

      // Encrust beads on columns it sweeps across
      for (let c = 0; c < state.columns.length; c += 1) {
        const col = state.columns[c];
        if (!sw.touchedCols[c] && Math.abs(sw.x - col.x) < 16) {
          sw.touchedCols[c] = true;
          for (let b = 0; b < col.beads.length; b += 1) {
            const bead = col.beads[b];
            if (!bead.crusted && !bead.dragging && Math.abs(sw.y - bead.y) < 34) {
              bead.crusted = true;
              bead.flashTimer = 0.4;
              spawnParticles(state, col.x, bead.y, '#a78bfa', 8);
              break;
            }
          }
        }
      }

      if ((sw.dir > 0 && sw.x > CANVAS_W + 30) || (sw.dir < 0 && sw.x < -30)) {
        state.sweepers.splice(i, 1);
      }
    }

    // 8. Step Rail Vents (Level 3)
    for (let i = state.vents.length - 1; i >= 0; i -= 1) {
      const vent = state.vents[i];
      if (vent.telegraph > 0) {
        vent.telegraph = Math.max(0, vent.telegraph - dt);
        if (vent.telegraph <= 0) {
          vent.erupted = true;
          spawnParticles(state, vent.x, vent.y, '#fb7185', 14);
        }
        continue;
      }

      vent.eruptTimer -= dt;
      if (!vent.hitPlayer && Math.abs(player.x - vent.x) < player.width * 0.55) {
        vent.hitPlayer = true;
        if (player.invulnTimer <= 0) {
          player.invulnTimer = 0.95;
          player.hitFlash = 0.45;
          state.shakeTimer = 0.25;
          state.shakeIntensity = 7;
          spawnFloatingText(state, player.x, player.y - 26, '-20% VENT BLAST', '#fb7185');
          if (callbacks && callbacks.onPlayerHit) {
            callbacks.onPlayerHit(20, 'Scorched by furnace rail vent!');
          }
        }
      }

      if (vent.eruptTimer <= 0) {
        state.vents.splice(i, 1);
      }
    }

    // 9. Update Particles & Floating Texts
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 240 * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = state.floatingTexts[i];
      ft.y -= 36 * dt;
      ft.life -= dt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }

    if (state.shakeTimer > 0) {
      state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    }
  }

  global.CrucibleAbacus = global.CrucibleAbacus || {};
  global.CrucibleAbacus.Physics = {
    CANVAS_W,
    CANVAS_H,
    FRAME_LEFT,
    FRAME_RIGHT,
    BEAM_Y,
    ROD_TOP,
    ROD_BOTTOM,
    TONGS_Y,
    ACTIVE_SLOTS,
    REST_SLOTS,
    createWaveState,
    refreshColumnStatus,
    rotatePuzzleRing,
    applyCoupledGearMomentum,
    spawnParticles,
    spawnFloatingText,
    areAllColumnsBalanced,
    countBalancedColumns,
    stepSimulation
  };
})(typeof window !== 'undefined' ? window : globalThis);
