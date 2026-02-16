# Snake Game – Enhanced ASCII Edition

A feature‑packed Snake game with two versions: a **terminal version** written in Python (with optional `wcwidth` for perfect alignment) and a **web version** built with HTML, CSS, and JavaScript. Both versions share the same core enhancements: multiple game modes, rich ASCII themes, map patterns, particle effects, and a clean, animated interface.

![Screenshot](screenshot.png) *(You may add a screenshot later)*

---

## ✨ Features

- **4 Game Modes**  
  - **Classic** – walls and self‑collision end the game.  
  - **Wrap** – no walls; the snake reappears on the opposite side.  
  - **Multiplier** – self‑collision halves the score multiplier, but the game continues.  
  - **Time Trial** – race against the clock; eating food adds time.

- **10 ASCII Themes**  
  Choose from Classic, Retro, Modern, Neon, Matrix, Fantasy, Block, Pixel, Liquid, and Fire – each changes the look of the snake, food, and borders.

- **4 Map Patterns**  
  Solid, Checkerboard, Stripes, and Gradient add visual variety to the playfield.

- **Full Customization**  
  - Snake color (including rainbow and gradient)  
  - Head style (arrow, circle, square, diamond)  
  - Body style (o, x, •, █, ▓)  
  - Orb (food) style (choose from many Unicode symbols)  
  - Border style and color  
  - Background color  
  - Speed and board size

- **Smooth Animations**  
  - Screen shake on collisions  
  - Pulse effect on food  
  - Particle explosions when eating  
  - Trail effect for neon/matrix themes

- **Pause & Resume**  
  Press **ESC** at any time to freeze the action.

- **High Scores**  
  Separate leaderboards for each game mode, saved locally (web) or in a JSON file (Python).

- **Mobile Friendly** (Web version)  
  Responsive layout and on‑screen controls appear automatically on touch devices.

---

## 🎮 How to Play

1. Use the arrow keys or WASD to move the snake.
2. Eat the food (the orb) to grow and increase your score.
3. Avoid hitting the walls (except in Wrap mode) and yourself.
4. In Multiplier mode, your score multiplier grows with each food, but hitting yourself halves it.
5. In Time Trial mode, keep an eye on the timer – eating food adds precious seconds.

---

## ⌨️ Controls

| Key(s)               | Action                          |
|----------------------|---------------------------------|
| `↑` / `W`            | Move up                         |
| `↓` / `S`            | Move down                       |
| `←` / `A`            | Move left                       |
| `→` / `D`            | Move right                       |
| `ESC`                | Pause / Resume                   |
| `R`                  | Restart game                     |
| `1` – `4`            | Switch game mode                 |
| `T`                  | Cycle ASCII theme                |
| `M`                  | Cycle map pattern                |
| `+` / `-`            | Increase / decrease speed        |
| `Q` (Python only)    | Quit                             |

**Mobile web:** use the on‑screen direction buttons.

---

## 🛠️ Installation & Setup

### Web Version

1. Download `index.html` and `snake_game.js` into the same folder.
2. Open `index.html` in any modern browser (Chrome, Firefox, Edge, Safari).
3. No server required – it runs entirely in your browser.

### Python Version

1. Ensure you have Python 3.6+ installed.
2. (Optional but recommended) Install the `wcwidth` library for perfect alignment of Unicode characters:
   ```bash
   pip install wcwidth