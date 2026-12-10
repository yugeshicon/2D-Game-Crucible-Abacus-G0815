# G0815 : Crucible Abacus

## 1. Project Overview

Crucible Abacus is a 2D mechanical puzzle game set inside an industrial foundry. Players must move abacus beads to match target sums, align rotating puzzle rings, operate coupled gears, and avoid dangerous molten slag hazards. Complete all waves before time runs out while maintaining Crucible Integrity.

## 2. Game Levels

| Level | Name | Difficulty |
|---|---|---|
| 1 | Starter Smelting Hall | Easy |
| 2 | Coupled Gear Foundry | Intermediate |
| 3 | High-Furnace Crucible | Advanced |

## 3. Main Features

- Interactive abacus bead movement.
- Mathematical column balancing challenges.
- Three levels with increasing difficulty.
- Coupled gears and rotating puzzle rings.
- Gear Clutch mechanics.
- Falling and sweeping slag hazards.
- Encrusted beads and slag removal.
- Health, timer, and score tracking.
- Wave completion and star rewards.
- Level progression and automatic progress saving.
- Sound effects using Web Audio API.

## 4. Game Controls

| Key / Input | Action |
|---|---|
| A / D or ← / → | Move Tongs Carriage |
| W / S or ↑ / ↓ | Select Bead |
| SPACE / ENTER | Slide Selected Bead |
| F / SHIFT | Break Slag Crust |
| Q / E | Rotate Puzzle Ring |
| Mouse Click / Drag | Move Beads and interact |
| Touch | Tap or drag game objects |

**Mobile:** Use touch controls to move beads, operate gears, and interact with game objects.

## 5. Technologies Used

- HTML5
- CSS3
- JavaScript
- HTML5 Canvas
- Web Audio API
- Browser Local Storage

## 6. Project Structure

```text
G0815 - Crucible Abacus/
│
├── index.html
│
├── css/
│   ├── design-system.css
│   ├── layout.css
│   └── game.css
│
├── js/
│   ├── audio.js
│   ├── engine.js
│   ├── levels.js
│   ├── main.js
│   ├── physics.js
│   ├── renderer.js
│   ├── state.js
│   └── ui.js
│
├── assets/
│   └── favicon.svg
│
└── README.md
```

## 7. How to Run

1. Download or clone the project.
2. Extract the project folder.
3. Open the folder in Visual Studio Code.
4. Run `index.html` using the Live Server extension.
5. The game will open in your browser.

## 8. Progress Saving

Player progress is automatically saved using browser Local Storage, including unlocked levels, completed levels, best scores, star rewards, and audio preferences.

**Note:** Clearing browser site data may delete saved progress.

## 9. Project Information

| Category | Details |
|---|---|
| Project Name | Crucible Abacus |
| Project Code | G0815 |
| Game Type | 2D Mechanical Puzzle Game |
| Number of Levels | 3 |
| Platform | Web Browser |
| Technologies | HTML, CSS, JavaScript |

---

*Balance the columns. Master the gears. Survive the crucible.*