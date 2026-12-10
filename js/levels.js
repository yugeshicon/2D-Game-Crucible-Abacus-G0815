/* ==========================================================================
   G0815: Crucible Abacus — Three-Level Definitions & Wave Configurations
   ========================================================================== */
(function (global) {
  'use strict';

  /**
   * Level progression design:
   * - Level 1 (Introduction): 3 columns, 2 calm waves, visual gear feedback, slow telegraphed slag drops.
   * - Level 2 (Intermediate): 4 columns, 3 waves, active coupled gear momentum transferring to neighbor rings, sweeping + falling slag crusts.
   * - Level 3 (Advanced): 5 columns, 3 intense waves, bidirectional cascading gear momentum, pre-encrusted beads, fast dual slag hazards.
   */
  const LEVELS = [
    {
      id: 1,
      code: 'L1',
      title: 'Starter Smelting Hall',
      shortName: 'L1: Starter Hall',
      difficulty: 'Easy',
      description:
        'Learn the molten-slag abacus in a calm foundry wing. Slide beads above the beam to balance 3 ledger columns while dodging slow slag drips.',
      tags: ['3 Columns', '2 Waves', 'Guided Intro', 'Slow Slag Drips'],
      coupledMode: 'visual',
      requiresRingAlign: false,
      baseBonus: 300,
      waves: [
        {
          timeLimit: 65,
          hint: 'Slide beads ABOVE the glowing Smelting Beam to match each column Target Sum.',
          slag: {
            dropInterval: 5.2,
            maxActiveDrops: 1,
            telegraphTime: 2.35,
            dropSpeed: 105,
            sweeperInterval: 0,
            sweeperSpeed: 0
          },
          columns: [
            { beads: [1, 1, 2, 3], initialActive: [false, false, false, false], target: 4, initialRing: 0 },
            { beads: [1, 2, 2, 3], initialActive: [true, false, false, false], target: 5, initialRing: 0 },
            { beads: [1, 1, 2, 4], initialActive: [false, true, false, false], target: 6, initialRing: 0 }
          ]
        },
        {
          timeLimit: 60,
          hint: 'Watch for red warning beams! Move your Tongs Carriage out of slag lanes or chip encrusted beads.',
          slag: {
            dropInterval: 4.4,
            maxActiveDrops: 1,
            telegraphTime: 2.1,
            dropSpeed: 125,
            sweeperInterval: 0,
            sweeperSpeed: 0
          },
          columns: [
            { beads: [1, 2, 3, 4], initialActive: [false, false, true, false], target: 7, initialRing: 0 },
            { beads: [1, 1, 3, 4], initialActive: [false, false, false, false], target: 5, initialRing: 0 },
            { beads: [2, 2, 3, 5], initialActive: [true, false, false, false], target: 7, initialRing: 0 }
          ]
        }
      ]
    },
    {
      id: 2,
      code: 'L2',
      title: 'Coupled Gear Foundry',
      shortName: 'L2: Gear Foundry',
      difficulty: 'Intermediate',
      description:
        'Coupled gears now transfer momentum to neighboring Puzzle Rings! Align every ring to 12 o\'clock and balance 4 columns while dodging sweeping slag crusts.',
      tags: ['4 Columns', '3 Waves', 'Coupled Rings', 'Sweeping Crusts'],
      coupledMode: 'adjacent',
      requiresRingAlign: true,
      baseBonus: 550,
      waves: [
        {
          timeLimit: 55,
          hint: 'Sliding beads spins the right-neighbor Puzzle Ring. Align all rings to 12 o\'clock (click Gears or press E/Q to Clutch)!',
          slag: {
            dropInterval: 3.8,
            maxActiveDrops: 2,
            telegraphTime: 1.9,
            dropSpeed: 145,
            sweeperInterval: 8.5,
            sweeperSpeed: 135
          },
          columns: [
            { beads: [1, 1, 2, 3], initialActive: [false, false, false, false], target: 5, initialRing: 3 },
            { beads: [1, 2, 3, 4], initialActive: [true, false, false, false], target: 6, initialRing: 2 },
            { beads: [1, 2, 2, 4], initialActive: [false, true, false, false], target: 5, initialRing: 3 },
            { beads: [1, 1, 3, 4], initialActive: [false, false, false, false], target: 7, initialRing: 1 }
          ]
        },
        {
          timeLimit: 50,
          hint: 'Active cooling slag sweeps across the lower rail — reposition your Tongs Carriage between columns!',
          slag: {
            dropInterval: 3.4,
            maxActiveDrops: 2,
            telegraphTime: 1.75,
            dropSpeed: 160,
            sweeperInterval: 7.2,
            sweeperSpeed: 155
          },
          columns: [
            { beads: [1, 2, 3, 5], initialActive: [false, true, false, false], target: 8, initialRing: 2 },
            { beads: [1, 1, 2, 4], initialActive: [false, false, false, false], target: 6, initialRing: 3 },
            { beads: [2, 2, 3, 4], initialActive: [true, false, false, false], target: 7, initialRing: 1 },
            { beads: [1, 2, 3, 4], initialActive: [false, false, true, false], target: 9, initialRing: 2 }
          ]
        },
        {
          timeLimit: 48,
          hint: 'Shatter hardened slag crusts on beads first, then seal all 4 columns and rings!',
          slag: {
            dropInterval: 3.1,
            maxActiveDrops: 2,
            telegraphTime: 1.65,
            dropSpeed: 175,
            sweeperInterval: 6.5,
            sweeperSpeed: 170
          },
          columns: [
            { beads: [1, 2, 3, 4], initialActive: [false, false, false, false], target: 8, initialRing: 1 },
            { beads: [1, 2, 4, 5], initialActive: [false, false, false, false], target: 7, initialRing: 2, crustedIndex: 1 },
            { beads: [1, 1, 3, 5], initialActive: [true, false, false, false], target: 9, initialRing: 3 },
            { beads: [2, 2, 3, 5], initialActive: [false, true, false, false], target: 10, initialRing: 2 }
          ]
        }
      ]
    },
    {
      id: 3,
      code: 'L3',
      title: 'High-Furnace Crucible',
      shortName: 'L3: High Crucible',
      difficulty: 'Advanced',
      description:
        'Master the high-temperature furnace: 5 columns with bidirectional cascading gear momentum, pre-crusted beads, and relentless dual slag hazards.',
      tags: ['5 Columns', '3 Waves', 'Cascade Gears', 'High Intensity'],
      coupledMode: 'cascade',
      requiresRingAlign: true,
      baseBonus: 900,
      waves: [
        {
          timeLimit: 50,
          hint: 'Cascading Gears rotate BOTH neighboring rings (+2 steps for heavy beads 3+). Chip crusted beads to free them!',
          slag: {
            dropInterval: 2.75,
            maxActiveDrops: 3,
            telegraphTime: 1.5,
            dropSpeed: 190,
            sweeperInterval: 5.5,
            sweeperSpeed: 190
          },
          columns: [
            { beads: [1, 2, 3, 5], initialActive: [false, false, false, false], target: 8, initialRing: 2, crustedIndex: 2 },
            { beads: [1, 2, 2, 4], initialActive: [true, false, false, false], target: 7, initialRing: 3 },
            { beads: [1, 3, 4, 5], initialActive: [false, true, false, false], target: 9, initialRing: 1 },
            { beads: [2, 2, 3, 5], initialActive: [false, false, false, false], target: 10, initialRing: 2, crustedIndex: 1 },
            { beads: [1, 1, 3, 4], initialActive: [false, false, true, false], target: 6, initialRing: 3 }
          ]
        },
        {
          timeLimit: 46,
          hint: 'Heavy slag storms incoming! Keep moving your Tongs Carriage and use Gear Clutch (E/Q) strategically.',
          slag: {
            dropInterval: 2.4,
            maxActiveDrops: 3,
            telegraphTime: 1.4,
            dropSpeed: 210,
            sweeperInterval: 4.8,
            sweeperSpeed: 210
          },
          columns: [
            { beads: [1, 2, 4, 5], initialActive: [false, false, false, false], target: 11, initialRing: 1, crustedIndex: 1 },
            { beads: [2, 3, 3, 5], initialActive: [true, false, false, false], target: 8, initialRing: 2 },
            { beads: [1, 2, 3, 6], initialActive: [false, false, true, false], target: 9, initialRing: 3, crustedIndex: 2 },
            { beads: [1, 3, 4, 5], initialActive: [false, false, false, false], target: 10, initialRing: 1 },
            { beads: [2, 2, 4, 6], initialActive: [true, false, false, false], target: 12, initialRing: 2 }
          ]
        },
        {
          timeLimit: 44,
          hint: 'Final Furnace Shift — balance all 5 columns and lock all 5 Puzzle Rings before the clamps seal!',
          slag: {
            dropInterval: 2.15,
            maxActiveDrops: 3,
            telegraphTime: 1.32,
            dropSpeed: 230,
            sweeperInterval: 4.3,
            sweeperSpeed: 225
          },
          columns: [
            { beads: [1, 3, 4, 6], initialActive: [false, true, false, false], target: 10, initialRing: 3, crustedIndex: 2 },
            { beads: [2, 2, 5, 6], initialActive: [false, false, false, false], target: 13, initialRing: 2, crustedIndex: 1 },
            { beads: [1, 2, 4, 5], initialActive: [true, false, false, false], target: 11, initialRing: 1 },
            { beads: [2, 3, 4, 6], initialActive: [false, false, false, false], target: 12, initialRing: 3, crustedIndex: 2 },
            { beads: [1, 3, 5, 6], initialActive: [false, true, false, false], target: 14, initialRing: 2 }
          ]
        }
      ]
    }
  ];

  function getLevelConfig(levelId) {
    const id = Number(levelId);
    return LEVELS.find(function (lvl) {
      return lvl.id === id;
    }) || null;
  }

  function hasValidSubsetSum(beads, target) {
    const n = beads.length;
    for (let mask = 1; mask < 1 << n; mask += 1) {
      let sum = 0;
      for (let i = 0; i < n; i += 1) {
        if (mask & (1 << i)) sum += beads[i];
      }
      if (sum === target) return true;
    }
    return false;
  }

  const LevelRegistry = {
    getAll() {
      return LEVELS;
    },
    getById: getLevelConfig,
    hasValidSubsetSum
  };

  global.CrucibleAbacus = global.CrucibleAbacus || {};
  global.CrucibleAbacus.LevelRegistry = LevelRegistry;
})(typeof window !== 'undefined' ? window : globalThis);
