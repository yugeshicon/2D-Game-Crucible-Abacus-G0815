/* ==========================================================================
   G0815: Crucible Abacus — 2D HTML5 Canvas Foundry Renderer
   ========================================================================== */
(function (global) {
  'use strict';

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawGear(ctx, gear, requiresAlign) {
    const teeth = 10;
    const outerR = gear.radius;
    const innerR = outerR - 6;

    ctx.save();
    ctx.translate(gear.x, gear.y);

    // Highlight halo if recently spun or active
    if (gear.highlightTimer > 0 || requiresAlign) {
      ctx.beginPath();
      ctx.arc(0, 0, outerR + 6, 0, Math.PI * 2);
      ctx.fillStyle =
        gear.highlightTimer > 0
          ? 'rgba(251, 191, 36, 0.22)'
          : 'rgba(245, 158, 11, 0.08)';
      ctx.fill();
    }

    ctx.rotate(gear.angle);
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i += 1) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    const grad = ctx.createRadialGradient(-4, -4, 3, 0, 0, outerR);
    grad.addColorStop(0, '#fbbf24');
    grad.addColorStop(0.7, '#b45309');
    grad.addColorStop(1, '#78350f');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#fde68a';
    ctx.stroke();

    // Inner hub
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#1a1e29';
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.stroke();

    ctx.restore();

    if (requiresAlign) {
      ctx.save();
      ctx.font = '700 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.fillText('CLUTCH', gear.x, gear.y + outerR + 15);
      ctx.restore();
    }
  }

  function drawPuzzleRing(ctx, col, requiresAlign) {
    const cx = col.x;
    const cy = 88;
    const r = 34;

    ctx.save();

    // Fixed outer socket at 12 o'clock
    ctx.beginPath();
    ctx.arc(cx, cy - r - 3, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = col.ringPhase === 0 ? '#34d399' : '#f59e0b';
    ctx.fill();

    // Ring track
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle =
      col.ringPhase === 0
        ? 'rgba(16, 185, 129, 0.55)'
        : 'rgba(245, 158, 11, 0.45)';
    ctx.stroke();

    // Rotating golden notch marker
    const notchAngle = -Math.PI / 2 + col.ringVisualAngle;
    const nx = cx + Math.cos(notchAngle) * r;
    const ny = cy + Math.sin(notchAngle) * r;

    ctx.beginPath();
    ctx.arc(nx, ny, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = col.ringPhase === 0 ? '#34d399' : '#fbbf24';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0c0e13';
    ctx.stroke();

    if (requiresAlign && col.ringPhase !== 0) {
      ctx.font = '700 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('ALIGN RING', cx, cy - r - 11);
    }

    ctx.restore();
  }

  function drawColumn(ctx, state, col, physics, isSelectedCol) {
    const x = col.x;
    const isBalanced = col.balanced;

    // Column highlight lane when player Tongs are aligned here
    if (isSelectedCol) {
      ctx.save();
      const laneGrad = ctx.createLinearGradient(0, physics.ROD_TOP - 20, 0, physics.TONGS_Y);
      laneGrad.addColorStop(0, 'rgba(251, 191, 36, 0.04)');
      laneGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.10)');
      laneGrad.addColorStop(1, 'rgba(251, 191, 36, 0.03)');
      ctx.fillStyle = laneGrad;
      ctx.fillRect(x - 36, physics.ROD_TOP - 15, 72, physics.TONGS_Y - physics.ROD_TOP + 5);
      ctx.restore();
    }

    // Puzzle Ring around Crest
    drawPuzzleRing(ctx, col, state.requiresRingAlign);

    // Ledger Crest Card (Target & Sum)
    ctx.save();
    drawRoundedRect(ctx, x - 34, 62, 68, 52, 10);
    ctx.fillStyle = isBalanced ? 'rgba(6, 78, 59, 0.9)' : 'rgba(22, 26, 36, 0.94)';
    ctx.fill();
    ctx.lineWidth = col.pulseTimer > 0 ? 3 : 2;
    ctx.strokeStyle = isBalanced ? '#34d399' : col.sum === col.target ? '#fbbf24' : '#475569';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '700 11px Inter, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('TGT ' + col.target, x, 80);

    ctx.font = '800 20px JetBrains Mono, monospace';
    ctx.fillStyle = col.sum === col.target ? '#34d399' : col.sum > col.target ? '#fb7185' : '#fbbf24';
    ctx.fillText(String(col.sum), x, 104);
    ctx.restore();

    // Vertical Brass Abacus Rod
    ctx.save();
    const rodGrad = ctx.createLinearGradient(x - 4, 0, x + 4, 0);
    rodGrad.addColorStop(0, '#475569');
    rodGrad.addColorStop(0.5, '#cbd5e1');
    rodGrad.addColorStop(1, '#334155');
    ctx.fillStyle = rodGrad;
    ctx.fillRect(x - 3.5, physics.ROD_TOP - 22, 7, physics.ROD_BOTTOM - physics.ROD_TOP + 34);
    ctx.restore();

    // Beads on Rod
    for (let b = 0; b < col.beads.length; b += 1) {
      const bead = col.beads[b];
      const isCursorBead = isSelectedCol && state.player.selectedBeadIdx === b;
      drawBead(ctx, x, bead, isCursorBead);
    }
  }

  function drawBead(ctx, x, bead, isCursor) {
    const r = bead.radius;
    const y = bead.y;

    ctx.save();

    // Keyboard / carriage cursor halo
    if (isCursor) {
      ctx.beginPath();
      ctx.arc(x, y, r + 6, 0, Math.PI * 2);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Active molten glow
    if (bead.active && !bead.crusted) {
      ctx.beginPath();
      ctx.arc(x, y, r + 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
      ctx.fill();
    }

    // Bead body
    ctx.beginPath();
    ctx.ellipse(x, y, r + 5, r - 2, 0, 0, Math.PI * 2);
    const grad = ctx.createRadialGradient(x - 5, y - 5, 2, x, y, r + 5);
    if (bead.crusted) {
      grad.addColorStop(0, '#64748b');
      grad.addColorStop(0.7, '#334155');
      grad.addColorStop(1, '#1e1b4b');
    } else if (bead.active) {
      grad.addColorStop(0, '#fef08a');
      grad.addColorStop(0.55, '#f59e0b');
      grad.addColorStop(1, '#b45309');
    } else {
      grad.addColorStop(0, '#94a3b8');
      grad.addColorStop(0.65, '#475569');
      grad.addColorStop(1, '#1e293b');
    }
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = bead.flashTimer > 0 ? 3 : 1.8;
    ctx.strokeStyle = bead.crusted ? '#a78bfa' : bead.active ? '#fde68a' : '#64748b';
    ctx.stroke();

    // Slag Crust overlay cracks
    if (bead.crusted) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.7, y - 4);
      ctx.lineTo(x - 3, y + 3);
      ctx.lineTo(x + r * 0.65, y - 6);
      ctx.moveTo(x - 5, y + 8);
      ctx.lineTo(x + 8, y + 4);
      ctx.strokeStyle = '#c4b5fd';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Numeric value label
    ctx.font = '800 14px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = bead.crusted ? '#e2e8f0' : bead.active ? '#111318' : '#f8fafc';
    ctx.fillText(String(bead.value), x, y + 1);

    ctx.restore();
  }

  function drawTongsCarriage(ctx, player) {
    ctx.save();
    if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 14) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }

    const x = player.x;
    const y = player.y;
    const w = player.width;
    const h = player.height;

    // Thruster / spark glow underneath
    ctx.beginPath();
    ctx.ellipse(x, y + 10, w * 0.42, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = player.hitFlash > 0 ? 'rgba(251, 113, 133, 0.5)' : 'rgba(251, 191, 36, 0.35)';
    ctx.fill();

    // Carriage body
    drawRoundedRect(ctx, x - w / 2, y - h / 2, w, h, 8);
    const bodyGrad = ctx.createLinearGradient(x - w / 2, y - h / 2, x + w / 2, y + h / 2);
    bodyGrad.addColorStop(0, player.hitFlash > 0 ? '#fb7185' : '#fbbf24');
    bodyGrad.addColorStop(1, player.hitFlash > 0 ? '#9f1239' : '#c2410c');
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fef3c7';
    ctx.stroke();

    // Tongs pincers pointing up toward active column
    ctx.beginPath();
    ctx.moveTo(x - 14, y - h / 2);
    ctx.lineTo(x - 8, y - h / 2 - 11);
    ctx.moveTo(x + 14, y - h / 2);
    ctx.lineTo(x + 8, y - h / 2 - 11);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.font = '800 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#111318';
    ctx.fillText('TONGS', x, y + 1);

    ctx.restore();
  }

  function drawHazards(ctx, state, physics) {
    // 1. Falling Slag Drops & Telegraphs
    for (let i = 0; i < state.drops.length; i += 1) {
      const drop = state.drops[i];
      if (drop.telegraph > 0) {
        const urgency = 1 - drop.telegraph / drop.maxTelegraph;
        ctx.save();
        ctx.fillStyle = 'rgba(239, 68, 68, ' + (0.08 + urgency * 0.18).toFixed(2) + ')';
        ctx.fillRect(drop.x - 16, physics.ROD_TOP - 22, 32, physics.TONGS_Y - physics.ROD_TOP + 34);

        ctx.beginPath();
        ctx.arc(drop.x, physics.ROD_TOP - 24, 10 + urgency * 5, 0, Math.PI * 2);
        ctx.fillStyle = '#fb7185';
        ctx.fill();
        ctx.font = '800 11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff1f2';
        ctx.fillText('!', drop.x, physics.ROD_TOP - 20);
        ctx.restore();
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.arc(drop.x, drop.y, drop.radius, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(drop.x - 4, drop.y - 4, 2, drop.x, drop.y, drop.radius);
        grad.addColorStop(0, '#c4b5fd');
        grad.addColorStop(0.55, '#7c3aed');
        grad.addColorStop(1, '#312e81');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#fb7185';
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. Horizontal Sweeper Crusts
    for (let i = 0; i < state.sweepers.length; i += 1) {
      const sw = state.sweepers[i];
      ctx.save();
      if (sw.telegraph > 0) {
        ctx.strokeStyle = 'rgba(167, 139, 250, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(physics.FRAME_LEFT - 40, sw.y);
        ctx.lineTo(physics.FRAME_RIGHT + 40, sw.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.translate(sw.x, sw.y);
      ctx.rotate(sw.angle);
      ctx.beginPath();
      const spikes = 8;
      for (let s = 0; s < spikes * 2; s += 1) {
        const r = s % 2 === 0 ? sw.radius : sw.radius * 0.58;
        const a = (s / (spikes * 2)) * Math.PI * 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#5b21b6';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ddd6fe';
      ctx.stroke();
      ctx.restore();
    }

    // 3. Rail Vents (Level 3)
    for (let i = 0; i < state.vents.length; i += 1) {
      const vent = state.vents[i];
      ctx.save();
      if (!vent.erupted) {
        const prog = 1 - vent.telegraph / vent.maxTelegraph;
        ctx.beginPath();
        ctx.ellipse(vent.x, physics.TONGS_Y + 8, 34, 12, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(239, 68, 68, ' + (0.25 + prog * 0.45).toFixed(2) + ')';
        ctx.fill();
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.font = '800 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fecdd3';
        ctx.fillText('VENT HEAT!', vent.x, physics.TONGS_Y - 24);
      } else {
        const plumeGrad = ctx.createLinearGradient(vent.x, physics.TONGS_Y + 14, vent.x, physics.TONGS_Y - 58);
        plumeGrad.addColorStop(0, '#fb7185');
        plumeGrad.addColorStop(1, 'rgba(251, 113, 133, 0)');
        ctx.fillStyle = plumeGrad;
        ctx.fillRect(vent.x - 24, physics.TONGS_Y - 58, 48, 72);
      }
      ctx.restore();
    }
  }

  function renderFrame(ctx, state, physics) {
    const W = physics.CANVAS_W;
    const H = physics.CANVAS_H;

    ctx.save();
    if (state.shakeTimer > 0) {
      const mag = state.shakeIntensity * (state.shakeTimer / 0.25);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 1. Foundry Background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#12151e');
    bgGrad.addColorStop(0.65, '#191c26');
    bgGrad.addColorStop(1, '#26140e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Molten crucible trough glow at bottom
    const troughGrad = ctx.createLinearGradient(0, H - 56, 0, H);
    troughGrad.addColorStop(0, 'rgba(234, 88, 12, 0)');
    troughGrad.addColorStop(1, 'rgba(245, 158, 11, 0.28)');
    ctx.fillStyle = troughGrad;
    ctx.fillRect(0, H - 56, W, 56);

    // 2. Cast-Iron Abacus Frame
    drawRoundedRect(
      ctx,
      physics.FRAME_LEFT - 34,
      30,
      physics.FRAME_RIGHT - physics.FRAME_LEFT + 68,
      physics.ROD_BOTTOM - 8,
      16
    );
    ctx.fillStyle = 'rgba(18, 22, 31, 0.72)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#334155';
    ctx.stroke();

    // Hydraulic Ledger Clamps closing inward with remaining time
    const timeRatio = state.timeLimit > 0 ? state.timeLeft / state.timeLimit : 0;
    const clampReach = (1 - timeRatio) * 44;
    ctx.fillStyle = timeRatio < 0.25 ? '#dc2626' : '#475569';
    drawRoundedRect(ctx, 18, 56, 32 + clampReach, 54, 6);
    ctx.fill();
    drawRoundedRect(ctx, W - 50 - clampReach, 56, 32 + clampReach, 54, 6);
    ctx.fill();

    // 3. Glowing Horizontal Smelting Beam
    const beamGrad = ctx.createLinearGradient(0, physics.BEAM_Y - 10, 0, physics.BEAM_Y + 10);
    beamGrad.addColorStop(0, '#92400e');
    beamGrad.addColorStop(0.5, '#fbbf24');
    beamGrad.addColorStop(1, '#92400e');
    ctx.fillStyle = beamGrad;
    drawRoundedRect(
      ctx,
      physics.FRAME_LEFT - 28,
      physics.BEAM_Y - 7,
      physics.FRAME_RIGHT - physics.FRAME_LEFT + 56,
      14,
      7
    );
    ctx.fill();

    // Beam labels
    ctx.font = '700 10px Inter, sans-serif';
    ctx.fillStyle = 'rgba(251, 191, 36, 0.75)';
    ctx.textAlign = 'left';
    ctx.fillText('ACTIVE (+)', physics.FRAME_LEFT - 24, physics.BEAM_Y - 14);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.fillText('REST (0)', physics.FRAME_LEFT - 24, physics.BEAM_Y + 22);

    // 4. Coupled Gears (between columns)
    for (let g = 0; g < state.gears.length; g += 1) {
      drawGear(ctx, state.gears[g], state.requiresRingAlign);
    }

    // 5. Columns, Rings, Rods, Beads
    for (let c = 0; c < state.columns.length; c += 1) {
      drawColumn(ctx, state, state.columns[c], physics, state.player.targetCol === c);
    }

    // 6. Lower Tongs Track Rail
    ctx.fillStyle = '#334155';
    drawRoundedRect(
      ctx,
      physics.FRAME_LEFT - 32,
      physics.TONGS_Y + 6,
      physics.FRAME_RIGHT - physics.FRAME_LEFT + 64,
      8,
      4
    );
    ctx.fill();

    // 7. Hazards & Player Tongs Carriage
    drawHazards(ctx, state, physics);
    drawTongsCarriage(ctx, state.player);

    // 8. Particles
    for (let i = 0; i < state.particles.length; i += 1) {
      const p = state.particles[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. Floating Feedback Texts
    for (let i = 0; i < state.floatingTexts.length; i += 1) {
      const ft = state.floatingTexts[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = '800 14px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // 10. Wave Sealed Stamp Overlay
    if (state.sealing) {
      ctx.save();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
      ctx.fillRect(0, 0, W, H);
      drawRoundedRect(ctx, W / 2 - 190, H / 2 - 48, 380, 96, 14);
      ctx.fillStyle = 'rgba(6, 78, 59, 0.94)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#34d399';
      ctx.stroke();

      ctx.font = '800 30px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ecfdf5';
      ctx.fillText('LEDGER SEALED!', W / 2, H / 2);
      ctx.restore();
    }

    ctx.restore();
  }

  global.CrucibleAbacus = global.CrucibleAbacus || {};
  global.CrucibleAbacus.Renderer = {
    renderFrame
  };
})(typeof window !== 'undefined' ? window : globalThis);
