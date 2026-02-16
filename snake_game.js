// Game constants and state (same as before, unchanged)
let WIDTH = 20;
let HEIGHT = 20;
let SNAKE_BODY = 'o';
let FOOD = '*';
let WALL = '#';
const EMPTY = ' ';

// Direction vectors
const UP = [0, -1];
const DOWN = [0, 1];
const LEFT = [-1, 0];
const RIGHT = [1, 0];

// Game state
let snake = [[Math.floor(WIDTH / 2), Math.floor(HEIGHT / 2)]];
let direction = RIGHT;
let directionQueue = [];
let food = generateFood();
let score = 0;
let gameOver = false;
let gameStarted = false;
let paused = false;
let gameMode = 'classic'; // classic, infinite, survival, time
let lastTime = 0;
let speed = 200; // milliseconds per move
let highScores = JSON.parse(localStorage.getItem('snakeHighScores')) || { 
    classic: [], infinite: [], survival: [], time: [] 
};
let lastKeyTime = 0;

// Customization options
let snakeColor = 'green';
let headStyle = 'arrow';
let orbStyle = '*';
let bodyStyle = 'o';
let borderStyle = '#';
let mapColor = '#000000';
let borderColor = '#0000ff';
let asciiTheme = 'classic';
let mapPattern = 'solid';

// Animation effects
let particles = [];
let snakeTrail = [];
let screenShake = 0;
let pulseEffect = 0;
let timeRemaining = 60; // seconds for time mode
let survivalMultiplier = 1.0;

// ASCII style definitions (same as before)
const ASCII_STYLES = {
    snake: {
        classic: { head: 'O', body: 'o' },
        retro: { head: '@', body: '•' },
        modern: { head: '◉', body: '○' },
        neon: { head: '⬤', body: '◯' },
        matrix: { head: 'Ͽ', body: 'Ͼ' },
        fantasy: { head: '♛', body: '♚' },
        block: { head: '█', body: '▓' },
        pixel: { head: '▣', body: '□' },
        liquid: { head: '~', body: '≈' },
        fire: { head: '🔥', body: '★' }
    },
    food: {
        classic: '*',
        retro: '@',
        modern: '♦',
        neon: '⬟',
        matrix: '⌬',
        fantasy: '⚘',
        block: '◈',
        pixel: '⏣',
        liquid: '💧',
        fire: '⚡'
    },
    border: {
        classic: '#',
        retro: '▒',
        modern: '┼',
        neon: '═',
        matrix: '⧠',
        fantasy: '◊',
        block: '█',
        pixel: '▀',
        liquid: '≈',
        fire: '░'
    }
};

function generateFood() {
    let x, y;
    do {
        x = Math.floor(Math.random() * (WIDTH - 2)) + 1;
        y = Math.floor(Math.random() * (HEIGHT - 2)) + 1;
    } while (snake.some(segment => segment[0] === x && segment[1] === y));
    return [x, y];
}

function getAsciiChar(category, key) {
    // For food, if custom orb is selected (not default '*'), use it
    if (category === 'food' && orbStyle !== '*') {
        return orbStyle;
    }
    let themeObj = ASCII_STYLES[category];
    if (!themeObj) return '?';
    let theme = themeObj[asciiTheme];
    if (!theme) theme = themeObj.classic;
    if (key) return theme[key] || theme;
    return theme;
}

function getSnakeHeadChar() {
    if (headStyle === 'arrow') {
        if (direction === UP) return '^';
        if (direction === DOWN) return 'v';
        if (direction === LEFT) return '<';
        if (direction === RIGHT) return '>';
    }
    // Use theme head
    return getAsciiChar('snake', 'head');
}

function applyMapPattern(x, y) {
    if (mapPattern === 'checkerboard') {
        return (x + y) % 2 === 0 ? '·' : ' ';
    } else if (mapPattern === 'stripes') {
        return y % 2 === 0 ? '·' : ' ';
    } else if (mapPattern === 'gradient') {
        let shade = (x + y) % 3;
        return [' ', '·', ':'][shade];
    }
    return ' ';
}

function drawBoard() {
    // Build board matrix
    let board = Array.from({ length: HEIGHT }, () => Array(WIDTH).fill(EMPTY));

    // Fill background patterns
    for (let y = 1; y < HEIGHT - 1; y++) {
        for (let x = 1; x < WIDTH - 1; x++) {
            board[y][x] = applyMapPattern(x, y);
        }
    }

    // Draw walls
    for (let x = 0; x < WIDTH; x++) {
        board[0][x] = borderStyle;
        board[HEIGHT - 1][x] = borderStyle;
    }
    for (let y = 0; y < HEIGHT; y++) {
        board[y][0] = borderStyle;
        board[y][WIDTH - 1] = borderStyle;
    }

    // Trail effect for certain themes
    if (asciiTheme === 'neon' || asciiTheme === 'matrix') {
        snakeTrail.forEach((pos, idx) => {
            if (idx < 5 && !snake.some(s => s[0] === pos[0] && s[1] === pos[1])) {
                if (pos[1] >= 0 && pos[1] < HEIGHT && pos[0] >= 0 && pos[0] < WIDTH) {
                    board[pos[1]][pos[0]] = '·';
                }
            }
        });
    }

    // Draw snake
    snake.forEach((seg, idx) => {
        let [x, y] = seg;
        if (y < 0 || y >= HEIGHT || x < 0 || x >= WIDTH) return;
        if (idx === 0) {
            board[y][x] = getSnakeHeadChar();
        } else {
            board[y][x] = getAsciiChar('snake', 'body');
        }
    });

    // Draw food
    let [fx, fy] = food;
    let foodChar = getAsciiChar('food');
    if (pulseEffect > 0 && Math.floor(Date.now() / 100) % 2 === 0) {
        foodChar = asciiTheme === 'fantasy' ? '★' : '⬟';
    }
    board[fy][fx] = foodChar;

    // Draw particles
    particles = particles.filter(p => {
        p.life -= 0.02;
        if (p.life <= 0) return false;
        let [x, y] = [Math.round(p.x), Math.round(p.y)];
        if (y >= 0 && y < HEIGHT && x >= 0 && x < WIDTH) {
            board[y][x] = p.char;
        }
        return true;
    });

    // Pause overlay
    if (paused) {
        let midY = Math.floor(HEIGHT / 2);
        let msg = "PAUSED";
        let startX = Math.floor((WIDTH - msg.length) / 2);
        for (let i = 0; i < msg.length; i++) {
            if (midY >= 0 && midY < HEIGHT && startX + i >= 0 && startX + i < WIDTH) {
                board[midY][startX + i] = msg[i];
            }
        }
    }

    // Convert to HTML with styles
    let html = '';
    for (let y = 0; y < HEIGHT; y++) {
        for (let x = 0; x < WIDTH; x++) {
            let cell = board[y][x];
            let className = 'empty';
            let style = '';

            if (cell === getSnakeHeadChar() || cell === getAsciiChar('snake', 'body')) {
                className = cell === getSnakeHeadChar() ? 'snake-head' : 'snake-body';
                if (snakeColor === 'rainbow') {
                    style = `color: hsl(${(Date.now() * 0.1 + x * 10 + y * 10) % 360}, 100%, 50%);`;
                } else {
                    style = `color: ${snakeColor};`;
                }
            } else if (cell === foodChar) {
                className = 'food';
                style = 'color: #f00;';
            } else if (cell === borderStyle) {
                className = 'wall';
                style = `color: ${borderColor};`;
            } else if (cell === '·' || cell === ':' || cell === '•') {
                className = 'trail';
                style = 'color: #888;';
            }

            html += `<span class="${className}" style="${style}">${cell}</span>`;
        }
        html += '\n';
    }

    // Apply screen shake
    if (screenShake > 0) {
        let shakeX = (Math.random() * 2 - 1) * screenShake;
        let shakeY = (Math.random() * 2 - 1) * screenShake;
        document.getElementById('game').style.transform = `translate(${shakeX}px, ${shakeY}px)`;
        screenShake *= 0.9;
    } else {
        document.getElementById('game').style.transform = '';
    }

    document.getElementById('game').innerHTML = html;
    updateScoreDisplay();
}

function moveSnake() {
    if (directionQueue.length > 0) {
        direction = directionQueue.shift();
    }

    let head = snake[0];
    let newHead = [head[0] + direction[0], head[1] + direction[1]];

    // Trail
    snakeTrail.unshift([...newHead]);
    if (snakeTrail.length > 10) snakeTrail.pop();

    // Mode-specific collision
    if (gameMode === 'infinite') {
        // Wrap around
        if (newHead[0] <= 0) newHead[0] = WIDTH - 2;
        else if (newHead[0] >= WIDTH - 1) newHead[0] = 1;
        if (newHead[1] <= 0) newHead[1] = HEIGHT - 2;
        else if (newHead[1] >= HEIGHT - 1) newHead[1] = 1;
    } else {
        // Wall collision
        if (newHead[0] <= 0 || newHead[0] >= WIDTH - 1 || newHead[1] <= 0 || newHead[1] >= HEIGHT - 1) {
            gameOver = true;
            screenShake = 10;
            saveScore();
            return;
        }
    }

    // Self collision
    if (snake.some(seg => seg[0] === newHead[0] && seg[1] === newHead[1])) {
        if (gameMode === 'survival') {
            survivalMultiplier *= 0.5;
            screenShake = 5;
            // Do not move into itself; just remove tail to shrink
            if (snake.length > 1) snake.pop();
            return;
        } else {
            gameOver = true;
            screenShake = 10;
            saveScore();
            return;
        }
    }

    // Add new head
    snake.unshift(newHead);

    // Food check
    if (newHead[0] === food[0] && newHead[1] === food[1]) {
        let points = 1;
        if (gameMode === 'survival') {
            points *= survivalMultiplier;
            survivalMultiplier += 0.1;
        } else if (gameMode === 'time') {
            timeRemaining += 5;
        }
        score += points;
        food = generateFood();
        addParticleEffect(newHead[0], newHead[1], points);
        pulseEffect = 10;
        // Increase speed slightly
        speed = Math.max(50, speed - 2);
    } else {
        snake.pop();
    }

    // Time mode countdown
    if (gameMode === 'time' && gameStarted) {
        timeRemaining -= speed / 1000; // subtract seconds based on move interval
        if (timeRemaining <= 0) {
            gameOver = true;
            saveScore();
        }
    }

    // Decay effects
    if (pulseEffect > 0) pulseEffect--;
}

function addParticleEffect(x, y, points) {
    for (let i = 0; i < 8; i++) {
        particles.push({
            x: x + (Math.random() - 0.5),
            y: y + (Math.random() - 0.5),
            char: ['*', '+', '•', '☆'][Math.floor(Math.random() * 4)],
            life: 1.0
        });
    }
    if (points > 1) {
        particles.push({
            x: x,
            y: y - 0.5,
            char: `+${Math.floor(points)}`,
            life: 1.0
        });
    }
}

function saveScore() {
    if (score > 0) {
        if (!highScores[gameMode]) highScores[gameMode] = [];
        highScores[gameMode].push(score);
        highScores[gameMode].sort((a, b) => b - a);
        highScores[gameMode] = highScores[gameMode].slice(0, 5);
        localStorage.setItem('snakeHighScores', JSON.stringify(highScores));
    }
}

function updateScoreDisplay() {
    let high = Math.max(...(highScores[gameMode] || [0]), 0);
    let display = `Score: ${score} | High: ${high}`;
    if (gameMode === 'time') {
        display += ` | Time: ${Math.max(0, timeRemaining).toFixed(1)}s`;
    } else if (gameMode === 'survival') {
        display += ` | Mult: ${survivalMultiplier.toFixed(1)}x`;
    }
    document.getElementById('score').innerHTML = display + ' <span id="pauseIndicator" style="color: yellow; display: ' + (paused ? 'inline' : 'none') + ';"> (PAUSED)</span>';

    // Update sidebar stats
    document.getElementById('snakeLength').textContent = snake.length;
    let modeDisplay = { classic: 'Classic', infinite: 'Wrap', survival: 'Multiplier', time: 'Time Trial' }[gameMode] || gameMode;
    document.getElementById('currentMode').textContent = modeDisplay;

    // Update high scores list
    let scoresList = highScores[gameMode] || [];
    let html = '';
    scoresList.forEach((s, i) => {
        html += `<div>${i+1}. ${s}</div>`;
    });
    if (html === '') html = '<div>No scores yet</div>';
    document.getElementById('highScores').innerHTML = html;
}

function gameLoop(currentTime) {
    if (currentTime - lastTime >= speed) {
        if (!gameOver && gameStarted && !paused) {
            moveSnake();
        }
        lastTime = currentTime;
    }
    drawBoard();
    requestAnimationFrame(gameLoop);
}

function resetGame() {
    WIDTH = parseInt(document.getElementById('boardSize').value);
    HEIGHT = WIDTH;
    snake = [[Math.floor(WIDTH / 2), Math.floor(HEIGHT / 2)]];
    direction = RIGHT;
    directionQueue = [];
    food = generateFood();
    score = 0;
    gameOver = false;
    gameStarted = false;
    paused = false;
    particles = [];
    snakeTrail = [];
    timeRemaining = 60;
    survivalMultiplier = 1.0;
    speed = parseInt(document.getElementById('speed').value);
    drawBoard();
}

// Event listeners
document.addEventListener('keydown', (e) => {
    let now = Date.now();
    if (now - lastKeyTime < 50) return;
    lastKeyTime = now;

    let key = e.key.toLowerCase();

    // Pause toggle (ESC)
    if (key === 'escape') {
        if (gameStarted && !gameOver) {
            paused = !paused;
            updateScoreDisplay(); // update pause indicator
        }
        return;
    }

    if (!gameStarted && !gameOver) {
        gameStarted = true;
        requestAnimationFrame(gameLoop);
        return;
    }

    if (gameOver && key === 'r') {
        resetGame();
        return;
    }

    if (gameOver) return;

    // Don't process movement if paused
    if (paused) return;

    // Movement
    if ((key === 'arrowup' || key === 'w') && direction !== DOWN) {
        if (!directionQueue.length || directionQueue[directionQueue.length-1] !== UP)
            directionQueue.push(UP);
    } else if ((key === 'arrowdown' || key === 's') && direction !== UP) {
        if (!directionQueue.length || directionQueue[directionQueue.length-1] !== DOWN)
            directionQueue.push(DOWN);
    } else if ((key === 'arrowleft' || key === 'a') && direction !== RIGHT) {
        if (!directionQueue.length || directionQueue[directionQueue.length-1] !== LEFT)
            directionQueue.push(LEFT);
    } else if ((key === 'arrowright' || key === 'd') && direction !== LEFT) {
        if (!directionQueue.length || directionQueue[directionQueue.length-1] !== RIGHT)
            directionQueue.push(RIGHT);
    }

    // Mode switching
    if (key === '1') gameMode = 'classic';
    else if (key === '2') gameMode = 'infinite';
    else if (key === '3') gameMode = 'survival';
    else if (key === '4') gameMode = 'time';
    // Theme
    else if (key === 't') {
        let themes = ['classic','retro','modern','neon','matrix','fantasy','block','pixel','liquid','fire'];
        let idx = themes.indexOf(asciiTheme);
        asciiTheme = themes[(idx + 1) % themes.length];
        document.getElementById('asciiTheme').value = asciiTheme;
    }
    // Pattern
    else if (key === 'm') {
        let pats = ['solid','checkerboard','stripes','gradient'];
        let idx = pats.indexOf(mapPattern);
        mapPattern = pats[(idx + 1) % pats.length];
        document.getElementById('mapPattern').value = mapPattern;
    }
    // Restart
    else if (key === 'r') {
        resetGame();
    }
});

// UI Controls
document.getElementById('gameMode').addEventListener('change', (e) => {
    gameMode = e.target.value;
    resetGame();
});
document.getElementById('speed').addEventListener('input', (e) => {
    speed = parseInt(e.target.value);
});
document.getElementById('boardSize').addEventListener('input', (e) => {
    resetGame();
});
document.getElementById('asciiTheme').addEventListener('change', (e) => {
    asciiTheme = e.target.value;
    drawBoard();
});
document.getElementById('mapPattern').addEventListener('change', (e) => {
    mapPattern = e.target.value;
    drawBoard();
});
document.getElementById('snakeColor').addEventListener('change', (e) => {
    snakeColor = e.target.value;
    drawBoard();
});
document.getElementById('headStyle').addEventListener('change', (e) => {
    headStyle = e.target.value;
    drawBoard();
});
document.getElementById('bodyStyle').addEventListener('change', (e) => {
    bodyStyle = e.target.value;
    SNAKE_BODY = bodyStyle;
    drawBoard();
});
document.getElementById('orbStyle').addEventListener('change', (e) => {
    orbStyle = e.target.value;
    // No need to update FOOD constant; getAsciiChar handles it.
    drawBoard();
});
document.getElementById('borderStyle').addEventListener('change', (e) => {
    borderStyle = e.target.value;
    drawBoard();
});
document.getElementById('borderColor').addEventListener('input', (e) => {
    borderColor = e.target.value;
    drawBoard();
});
document.getElementById('mapColor').addEventListener('input', (e) => {
    mapColor = e.target.value;
    document.body.style.backgroundColor = mapColor;
});
document.getElementById('resetHighScores').addEventListener('click', () => {
    highScores = { classic: [], infinite: [], survival: [], time: [] };
    localStorage.removeItem('snakeHighScores');
    updateScoreDisplay();
});
document.getElementById('quickRestart').addEventListener('click', resetGame);

// Mobile controls: show if touch device (even on large screens)
if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    document.getElementById('mobileControls').style.display = 'block';
}

// Mobile button handlers
document.getElementById('upBtn').addEventListener('click', () => {
    if (direction !== DOWN && gameStarted && !gameOver && !paused) {
        directionQueue.push(UP);
    }
});
document.getElementById('downBtn').addEventListener('click', () => {
    if (direction !== UP && gameStarted && !gameOver && !paused) {
        directionQueue.push(DOWN);
    }
});
document.getElementById('leftBtn').addEventListener('click', () => {
    if (direction !== RIGHT && gameStarted && !gameOver && !paused) {
        directionQueue.push(LEFT);
    }
});
document.getElementById('rightBtn').addEventListener('click', () => {
    if (direction !== LEFT && gameStarted && !gameOver && !paused) {
        directionQueue.push(RIGHT);
    }
});
document.getElementById('restartBtn').addEventListener('click', resetGame);

// Initial draw
drawBoard();
updateScoreDisplay();
document.body.style.backgroundColor = mapColor;