/* ==========================================================================
   G0815: Crucible Abacus — Procedural Web Audio Synthesizer
   ========================================================================== */
(function (global) {
  'use strict';

  let ctx = null;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    }
    const AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
    } catch (_err) {
      ctx = null;
    }
    return ctx;
  }

  function isMuted() {
    const ns = global.CrucibleAbacus;
    return ns && ns.GameState ? ns.GameState.isMuted() : false;
  }

  function playTone(freq, duration, type, volume, endFreq) {
    if (isMuted()) return;
    const audio = ensureContext();
    if (!audio) return;

    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();

    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume || 0.12, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audio.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const SoundFX = {
    uiClick() {
      playTone(520, 0.06, 'sine', 0.07, 640);
    },

    beadSlide(isActive) {
      if (isActive) {
        playTone(340, 0.09, 'triangle', 0.12, 540);
      } else {
        playTone(440, 0.09, 'triangle', 0.1, 280);
      }
    },

    columnBalanced() {
      playTone(523.25, 0.11, 'sine', 0.11, 659.25);
    },

    gearClutch() {
      playTone(210, 0.08, 'square', 0.06, 310);
    },

    ringAligned() {
      playTone(660, 0.13, 'triangle', 0.1, 880);
    },

    crustShatter() {
      playTone(280, 0.11, 'sawtooth', 0.1, 120);
      setTimeout(function () {
        playTone(620, 0.08, 'triangle', 0.08, 760);
      }, 35);
    },

    crustBlocked() {
      playTone(145, 0.1, 'square', 0.08, 110);
    },

    damage() {
      playTone(160, 0.24, 'sawtooth', 0.15, 65);
    },

    waveSeal() {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach(function (n, idx) {
        setTimeout(function () {
          playTone(n, 0.16, 'triangle', 0.11);
        }, idx * 55);
      });
    },

    levelWin() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach(function (n, idx) {
        setTimeout(function () {
          playTone(n, 0.24, 'triangle', 0.13);
        }, idx * 80);
      });
    },

    gameOver() {
      const notes = [330, 277.18, 220, 164.81];
      notes.forEach(function (n, idx) {
        setTimeout(function () {
          playTone(n, 0.22, 'sawtooth', 0.11);
        }, idx * 95);
      });
    }
  };

  global.CrucibleAbacus = global.CrucibleAbacus || {};
  global.CrucibleAbacus.SoundFX = SoundFX;
})(typeof window !== 'undefined' ? window : globalThis);
