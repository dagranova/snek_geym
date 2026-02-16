import os
import random
import time
import sys
import threading
import json
from enum import Enum

# Attempt to import wcwidth for accurate character width measurement
try:
    from wcwidth import wcwidth
    HAS_WCWIDTH = True
except ImportError:
    HAS_WCWIDTH = False
    # Fallback: assume all characters are width 1 (may cause shifting)
    def wcwidth(char):
        return 1

# Platform-specific input handling
try:
    import msvcrt
    HAS_MSVCRT = True
except ImportError:
    HAS_MSVCRT = False
    try:
        import termios
        import tty
        import select
        HAS_UNIX = True
    except ImportError:
        HAS_UNIX = False

# Game constants (will be updated with board size)
WIDTH = 20
HEIGHT = 20

# Direction vectors
UP = (0, -1)
DOWN = (0, 1)
LEFT = (-1, 0)
RIGHT = (1, 0)

class GameMode(Enum):
    CLASSIC = "classic"
    INFINITE = "infinite"
    SURVIVAL = "survival"
    TIME = "time"

class ASCIITheme(Enum):
    CLASSIC = "classic"
    RETRO = "retro"
    MODERN = "modern"
    NEON = "neon"
    MATRIX = "matrix"
    FANTASY = "fantasy"
    BLOCK = "block"
    PIXEL = "pixel"
    LIQUID = "liquid"
    FIRE = "fire"

class MapPattern(Enum):
    SOLID = "solid"
    CHECKERBOARD = "checkerboard"
    STRIPES = "stripes"
    GRADIENT = "gradient"

# ASCII style definitions
ASCII_STYLES = {
    "snake": {
        "classic": {"head": 'O', "body": 'o'},
        "retro": {"head": '@', "body": '•'},
        "modern": {"head": '◉', "body": '○'},
        "neon": {"head": '⬤', "body": '◯'},
        "matrix": {"head": 'Ͽ', "body": 'Ͼ'},
        "fantasy": {"head": '♛', "body": '♚'},
        "block": {"head": '█', "body": '▓'},
        "pixel": {"head": '▣', "body": '□'},
        "liquid": {"head": '~', "body": '≈'},
        "fire": {"head": '🔥', "body": '★'}
    },
    "food": {
        "classic": '*',
        "retro": '@',
        "modern": '♦',
        "neon": '⬟',
        "matrix": '⌬',
        "fantasy": '⚘',
        "block": '◈',
        "pixel": '⏣',
        "liquid": '💧',
        "fire": '⚡'
    },
    "border": {
        "classic": '#',
        "retro": '▒',
        "modern": '┼',
        "neon": '═',
        "matrix": '⧠',
        "fantasy": '◊',
        "block": '█',
        "pixel": '▀',
        "liquid": '≈',
        "fire": '░'
    }
}

class SnakeGame:
    def __init__(self):
        # Game state
        self.snake = [(WIDTH // 2, HEIGHT // 2)]
        self.direction = RIGHT
        self.direction_queue = []
        self.food = self.generate_food()
        self.score = 0
        self.game_over = False
        self.game_started = False
        self.paused = False

        # Settings
        self.game_mode = GameMode.CLASSIC
        self.ascii_theme = ASCIITheme.CLASSIC
        self.map_pattern = MapPattern.SOLID
        self.speed = 0.15  # seconds per move
        self.board_size = 20
        self.orb_style = '*'          # custom orb character

        # Animation effects
        self.particles = []
        self.snake_trail = []
        self.screen_shake = 0
        self.pulse_effect = 0
        self.time_remaining = 60
        self.survival_multiplier = 1.0

        # Colors (ANSI)
        self.colors = {
            'snake': '\033[92m',
            'snake_head': '\033[92;1m',
            'food': '\033[91m',
            'border': '\033[94m',
            'trail': '\033[90m',
            'reset': '\033[0m',
            'bg_black': '\033[40m',
            'yellow': '\033[93m'
        }

        # High scores
        self.high_scores = self.load_high_scores()

        # Control thread
        self.running = True
        self.input_thread = None

        # Warn about wcwidth once
        if not HAS_WCWIDTH:
            print("\033[93mWarning: 'wcwidth' library not installed. Double-width characters may cause grid shifting. Install with: pip install wcwidth\033[0m")
            time.sleep(2)

    def generate_food(self):
        while True:
            x = random.randint(1, WIDTH - 2)
            y = random.randint(1, HEIGHT - 2)
            if (x, y) not in self.snake:
                return (x, y)

    def get_ascii_char(self, category, key=None):
        # Override food with custom orb if set
        if category == 'food' and self.orb_style != '*':
            return self.orb_style
        theme_dict = ASCII_STYLES.get(category, {})
        theme = theme_dict.get(self.ascii_theme.value, {})
        if isinstance(theme, dict):
            return theme.get(key, '?')
        return theme

    def apply_map_pattern(self, x, y):
        if self.map_pattern == MapPattern.CHECKERBOARD:
            return '·' if (x + y) % 2 == 0 else ' '
        elif self.map_pattern == MapPattern.STRIPES:
            return '·' if y % 2 == 0 else ' '
        elif self.map_pattern == MapPattern.GRADIENT:
            shade = (x + y) % 3
            return [' ', '·', ':'][shade]
        return ' '

    def render_board(self, board_matrix):
        lines = []
        for row in board_matrix:
            line_chars = []
            for cell in row:
                width = wcwidth(cell)
                line_chars.append(cell)
                # If double-width, we don't add an extra space; the terminal handles it.
                # But to keep alignment, we rely on wcwidth when printing? Actually,
                # simply joining characters works if the terminal knows the width.
            lines.append(''.join(line_chars))
        return lines

    def draw_board(self):
        os.system('cls' if os.name == 'nt' else 'clear')

        # Build logical board matrix
        board = []
        for y in range(HEIGHT):
            row = []
            for x in range(WIDTH):
                if x == 0 or x == WIDTH-1 or y == 0 or y == HEIGHT-1:
                    row.append(self.get_ascii_char('border'))
                else:
                    row.append(self.apply_map_pattern(x, y))
            board.append(row)

        # Trail effect
        if self.ascii_theme in [ASCIITheme.NEON, ASCIITheme.MATRIX]:
            for i, (tx, ty) in enumerate(self.snake_trail):
                if i < 5 and (tx, ty) not in self.snake:
                    if 0 <= ty < HEIGHT and 0 <= tx < WIDTH:
                        board[ty][tx] = '·'

        # Draw snake
        for i, (sx, sy) in enumerate(self.snake):
            if 0 <= sy < HEIGHT and 0 <= sx < WIDTH:
                if i == 0:
                    # Head
                    if self.ascii_theme == ASCIITheme.CLASSIC:
                        if self.direction == UP:
                            head_char = '^'
                        elif self.direction == DOWN:
                            head_char = 'v'
                        elif self.direction == LEFT:
                            head_char = '<'
                        else:
                            head_char = '>'
                    else:
                        head_char = self.get_ascii_char('snake', 'head')
                    board[sy][sx] = head_char
                else:
                    board[sy][sx] = self.get_ascii_char('snake', 'body')

        # Draw food
        fx, fy = self.food
        food_char = self.get_ascii_char('food')
        if self.pulse_effect > 0 and int(time.time() * 5) % 2 == 0:
            food_char = '★' if self.ascii_theme == ASCIITheme.FANTASY else '⬟'
        board[fy][fx] = food_char

        # Draw particles
        for p in self.particles[:]:
            p['life'] -= 0.02
            if p['life'] <= 0:
                self.particles.remove(p)
                continue
            x, y = int(p['x']), int(p['y'])
            if 0 <= y < HEIGHT and 0 <= x < WIDTH:
                board[y][x] = p['char']

        # Pause overlay
        if self.paused:
            mid_y = HEIGHT // 2
            msg = "PAUSED"
            start_x = (WIDTH - len(msg)) // 2
            for i, ch in enumerate(msg):
                if 0 <= mid_y < HEIGHT and 0 <= start_x + i < WIDTH:
                    board[mid_y][start_x + i] = ch

        # Render board with proper width handling
        lines = self.render_board(board)

        # Print with simple top/bottom borders
        print('\n' + '=' * (WIDTH * 2))
        for line in lines:
            # Apply colors per cell? For simplicity, we color the whole line? Actually we can't easily.
            # We'll just print without colors for now to avoid complexity.
            print(line)
        print('=' * (WIDTH * 2))

        self.print_stats()

    def print_stats(self):
        mode_names = {
            GameMode.CLASSIC: "Classic",
            GameMode.INFINITE: "Wrap",
            GameMode.SURVIVAL: "Multiplier",
            GameMode.TIME: "Time Trial"
        }
        print(f"\n{'='*40}")
        print(f"Score: {self.score} | Mode: {mode_names[self.game_mode]}")
        if self.game_mode == GameMode.TIME:
            print(f"Time: {max(0, self.time_remaining):.1f}s")
        elif self.game_mode == GameMode.SURVIVAL:
            print(f"Multiplier: {self.survival_multiplier:.1f}x")
        print(f"Length: {len(self.snake)} | Speed: {int(1/self.speed)} moves/s")
        high = max(self.high_scores.get(self.game_mode.value, [0]))
        print(f"High Score: {high}")
        print(f"Theme: {self.ascii_theme.value.capitalize()} | Pattern: {self.map_pattern.value.capitalize()}")
        print('='*40)
        if not self.game_started:
            print("\nPress any key to start!")
        elif self.paused:
            print("\nPAUSED - Press ESC to resume")
        else:
            print("\nWASD/Arrows | ESC: pause | R: restart | 1-4: mode | T: theme | M: pattern | +/-: speed | Q: quit")

    def move_snake(self):
        if self.direction_queue:
            self.direction = self.direction_queue.pop(0)

        head_x, head_y = self.snake[0]
        dx, dy = self.direction
        new_head = (head_x + dx, head_y + dy)

        # Trail
        self.snake_trail.insert(0, new_head)
        if len(self.snake_trail) > 10:
            self.snake_trail.pop()

        # Mode-specific collision
        if self.game_mode == GameMode.INFINITE:
            # Wrap around
            if new_head[0] <= 0:
                new_head = (WIDTH - 2, new_head[1])
            elif new_head[0] >= WIDTH - 1:
                new_head = (1, new_head[1])
            if new_head[1] <= 0:
                new_head = (new_head[0], HEIGHT - 2)
            elif new_head[1] >= HEIGHT - 1:
                new_head = (new_head[0], 1)
        else:
            # Wall collision
            if new_head[0] <= 0 or new_head[0] >= WIDTH-1 or new_head[1] <= 0 or new_head[1] >= HEIGHT-1:
                self.game_over = True
                self.screen_shake = 10
                self.save_score()
                return

        # Self collision
        if new_head in self.snake:
            if self.game_mode == GameMode.SURVIVAL:
                self.survival_multiplier *= 0.5
                self.screen_shake = 5
                # Do not move into itself; remove tail to simulate shrink
                if len(self.snake) > 1:
                    self.snake.pop()
                return
            else:
                self.game_over = True
                self.screen_shake = 10
                self.save_score()
                return

        self.snake.insert(0, new_head)

        # Food check
        if new_head == self.food:
            points = 1
            if self.game_mode == GameMode.SURVIVAL:
                points *= self.survival_multiplier
                self.survival_multiplier += 0.1
            elif self.game_mode == GameMode.TIME:
                self.time_remaining += 5
            self.score += int(points)
            self.food = self.generate_food()
            self.add_particle_effect(new_head[0], new_head[1], points)
            self.pulse_effect = 10
            self.speed = max(0.05, self.speed - 0.002)
        else:
            self.snake.pop()

        # Time mode countdown
        if self.game_mode == GameMode.TIME and self.game_started:
            self.time_remaining -= self.speed
            if self.time_remaining <= 0:
                self.game_over = True
                self.save_score()

        # Decay effects
        if self.pulse_effect > 0:
            self.pulse_effect -= 1
        if self.screen_shake > 0:
            self.screen_shake *= 0.9

    def add_particle_effect(self, x, y, points):
        for _ in range(8):
            self.particles.append({
                'x': x + random.uniform(-0.5, 0.5),
                'y': y + random.uniform(-0.5, 0.5),
                'char': random.choice(['*', '+', '•', '☆']),
                'life': 1.0
            })
        if points > 1:
            self.particles.append({
                'x': x,
                'y': y - 0.5,
                'char': f'+{int(points)}',
                'life': 1.0
            })

    def save_score(self):
        if self.score > 0:
            if self.game_mode.value not in self.high_scores:
                self.high_scores[self.game_mode.value] = []
            self.high_scores[self.game_mode.value].append(self.score)
            self.high_scores[self.game_mode.value].sort(reverse=True)
            self.high_scores[self.game_mode.value] = self.high_scores[self.game_mode.value][:5]
            with open('snake_highscores.json', 'w') as f:
                json.dump(self.high_scores, f)

    def load_high_scores(self):
        try:
            with open('snake_highscores.json', 'r') as f:
                return json.load(f)
        except:
            return {mode.value: [] for mode in GameMode}

    def handle_key(self, key):
        if not self.game_started:
            self.game_started = True
            return

        # Pause toggle
        if key == 'escape':
            if not self.game_over:
                self.paused = not self.paused
            return

        if self.paused:
            return

        if self.game_over:
            if key == 'r':
                self.reset_game()
            return

        # Movement
        if key in ('w', 'up') and self.direction != DOWN:
            if not self.direction_queue or self.direction_queue[-1] != UP:
                self.direction_queue.append(UP)
        elif key in ('s', 'down') and self.direction != UP:
            if not self.direction_queue or self.direction_queue[-1] != DOWN:
                self.direction_queue.append(DOWN)
        elif key in ('a', 'left') and self.direction != RIGHT:
            if not self.direction_queue or self.direction_queue[-1] != LEFT:
                self.direction_queue.append(LEFT)
        elif key in ('d', 'right') and self.direction != LEFT:
            if not self.direction_queue or self.direction_queue[-1] != RIGHT:
                self.direction_queue.append(RIGHT)
        # Mode switching
        elif key == '1':
            self.game_mode = GameMode.CLASSIC
            self.reset_game()
        elif key == '2':
            self.game_mode = GameMode.INFINITE
            self.reset_game()
        elif key == '3':
            self.game_mode = GameMode.SURVIVAL
            self.reset_game()
        elif key == '4':
            self.game_mode = GameMode.TIME
            self.reset_game()
        # Theme
        elif key == 't':
            themes = list(ASCIITheme)
            idx = themes.index(self.ascii_theme)
            self.ascii_theme = themes[(idx+1) % len(themes)]
        # Pattern
        elif key == 'm':
            pats = list(MapPattern)
            idx = pats.index(self.map_pattern)
            self.map_pattern = pats[(idx+1) % len(pats)]
        # Speed
        elif key == '+':
            self.speed = max(0.05, self.speed - 0.02)
        elif key == '-':
            self.speed = min(0.3, self.speed + 0.02)
        # Restart
        elif key == 'r':
            self.reset_game()

    def reset_game(self):
        global WIDTH, HEIGHT
        WIDTH = self.board_size
        HEIGHT = self.board_size
        self.snake = [(WIDTH//2, HEIGHT//2)]
        self.direction = RIGHT
        self.direction_queue = []
        self.food = self.generate_food()
        self.score = 0
        self.game_over = False
        self.game_started = False
        self.paused = False
        self.particles = []
        self.snake_trail = []
        self.time_remaining = 60
        self.survival_multiplier = 1.0
        self.speed = 0.15

    def input_loop(self):
        while self.running:
            if HAS_MSVCRT:
                if msvcrt.kbhit():
                    ch = msvcrt.getch()
                    if ch == b'\xe0':  # arrow
                        ch = msvcrt.getch()
                        if ch == b'H':
                            self.handle_key('up')
                        elif ch == b'P':
                            self.handle_key('down')
                        elif ch == b'K':
                            self.handle_key('left')
                        elif ch == b'M':
                            self.handle_key('right')
                    else:
                        try:
                            key = ch.decode().lower()
                            if key == '\x1b':  # ESC in some terminals
                                self.handle_key('escape')
                            else:
                                self.handle_key(key)
                        except:
                            pass
            elif HAS_UNIX:
                import sys, select
                if select.select([sys.stdin], [], [], 0) == ([sys.stdin], [], []):
                    ch = sys.stdin.read(1)
                    if ch == '\x1b':  # ESC
                        self.handle_key('escape')
                    else:
                        self.handle_key(ch.lower())
            time.sleep(0.01)

    def run(self):
        if not HAS_MSVCRT and not HAS_UNIX:
            print("Real-time input not supported. Please use Windows or a Unix-like system.")
            return

        self.show_splash()
        self.input_thread = threading.Thread(target=self.input_loop)
        self.input_thread.daemon = True
        self.input_thread.start()

        last_move = time.time()
        try:
            while self.running:
                now = time.time()
                if self.game_started and not self.paused and not self.game_over:
                    if now - last_move >= self.speed:
                        self.move_snake()
                        last_move = now
                self.draw_board()
                time.sleep(0.03)
        except KeyboardInterrupt:
            pass
        finally:
            self.running = False
            print("\nGame ended. Thanks for playing!")

    def show_splash(self):
        os.system('cls' if os.name == 'nt' else 'clear')
        splash = f"""
{self.colors['snake']}
╔═══════════════════════════════════╗
║     ENHANCED ASCII SNAKE GAME     ║
╚═══════════════════════════════════╝{self.colors['reset']}

{self.colors['food']}Features:{self.colors['reset']}
• 4 Game Modes: Classic, Wrap, Multiplier, Time Trial
• 10 ASCII Themes
• 4 Map Patterns
• Particle effects & animations

{self.colors['border']}Controls:{self.colors['reset']}
• WASD or Arrow Keys - Move
• ESC - Pause
• R - Restart
• 1-4 - Switch mode
• T - Cycle theme
• M - Cycle pattern
• +/- - Adjust speed
• Q - Quit

{self.colors['snake']}Press any key to start...{self.colors['reset']}
"""
        print(splash)
        if HAS_MSVCRT:
            msvcrt.getch()
        else:
            input()

if __name__ == "__main__":
    game = SnakeGame()
    game.run()