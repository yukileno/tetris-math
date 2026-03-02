// DOM Elements
const canvas = document.getElementById('tetris-board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-piece-board');
const nextCtx = nextCanvas.getContext('2d');

const scoreElement = document.getElementById('score');
const levelElement = document.getElementById('level');
const timerBar = document.getElementById('timer-bar');
const speedBar = document.getElementById('speed-bar');

const quizOverlay = document.getElementById('quiz-overlay');
const questionText = document.getElementById('question-text');
const answerInput = document.getElementById('answer-input');
const feedbackMessage = document.getElementById('feedback-message');
const comboCounter = document.getElementById('combo-counter');
const comboValue = document.getElementById('combo-value');

const overlay = document.getElementById('game-overlay');
const finalScore = document.getElementById('final-score');
const restartBtn = document.getElementById('restart-btn');

// Game Constants
const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30; // 300 / 10
const NEXT_BLOCK_SIZE = 25; // NEXT size smaller

// Colors
const COLORS = [
    null,
    'var(--color-i)', // I (1)
    'var(--color-j)', // J (2)
    'var(--color-l)', // L (3)
    'var(--color-o)', // O (4)
    'var(--color-s)', // S (5)
    'var(--color-t)', // T (6)
    'var(--color-z)'  // Z (7)
];

// Tetrominos matrix
const SHAPES = [
    [],
    [ // I
        [0, 0, 0, 0],
        [1, 1, 1, 1],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
    ],
    [ // J
        [2, 0, 0],
        [2, 2, 2],
        [0, 0, 0]
    ],
    [ // L
        [0, 0, 3],
        [3, 3, 3],
        [0, 0, 0]
    ],
    [ // O
        [4, 4],
        [4, 4]
    ],
    [ // S
        [0, 5, 5],
        [5, 5, 0],
        [0, 0, 0]
    ],
    [ // T
        [0, 6, 0],
        [6, 6, 6],
        [0, 0, 0]
    ],
    [ // Z
        [7, 7, 0],
        [0, 7, 7],
        [0, 0, 0]
    ]
];

// Game State
let board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
let score = 0;
let level = 1;
let linesCleared = 0;
let isGameOver = false;

// Piece State
let currentPiece = null;
let nextPiece = null;

// Time & Loop State
let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;
let reqId = null;

// Math / Game State Mechanics
let currentAnswer = 0;
let combo = 0;
let baseSpeed = 1000;
let speedMultiplier = 1.0;
let gameState = 'PLAYING'; // 'PLAYING', 'QUIZ', 'GAMEOVER'
let quizTimer = 0;
const QUIZ_INTERVAL = 20000; // 20 seconds
let quizStartTime = 0;

// Init Game
function init() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    score = 0;
    level = 1;
    linesCleared = 0;
    combo = 0;
    speedMultiplier = 1.0;
    gameState = 'PLAYING';
    quizTimer = 0;
    updateScoreUI();

    currentPiece = generatePiece();
    nextPiece = generatePiece();

    overlay.classList.add('hidden');
    quizOverlay.classList.add('hidden');
    comboCounter.classList.add('hidden');

    calculateSpeed();
    lastTime = Math.max(0, performance.now() - 16); // avoid huge jumps
    dropCounter = 0;

    cancelAnimationFrame(reqId);
    reqId = requestAnimationFrame(update);

    // Initial zero score push
    if (window.rankingSystem) {
        window.rankingSystem.submitScore(score, level);
    }
}

// Global start function for ranking.js to call
window.startAppGame = init;

// Create Matrix utility
function createMatrix(w, h) {
    const matrix = [];
    while (h--) {
        matrix.push(new Array(w).fill(0));
    }
    return matrix;
}

// Generate Piece
function generatePiece() {
    const typeId = Math.floor(Math.random() * 7) + 1;
    const shape = SHAPES[typeId];
    return {
        matrix: shape.map(row => [...row]),
        pos: { x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 },
        typeId: typeId
    };
}

// Math logic
function generateQuestion() {
    // 小学校6年生向けの問題生成
    // 例：分数の計算、小数の計算、少し複雑な四則混合、比例など
    // ※入力インターフェースが数字(0-9)とEnter/Backspaceのみ（かつマイナス非対応）であるため、
    //   答えは「1以上の整数」になるように調整します。

    const problemTypes = [
        'decimal_multiplication', // 小数のかけ算
        'decimal_division',       // 小数のわり算
        'fraction_addition',      // 分数のたし算（分母が違う）
        'fraction_multiplication',// 分数のかけ算
        'fraction_division',      // 分数のわり算
        'mixed_operations',       // 四則混合計算
        'proportion'              // 比例式
    ];

    // レベルが上がるにつれて出題ジャンルを増やす（最初は簡単なものから）
    let availableTypes = [];
    if (level <= 2) {
        availableTypes = ['decimal_multiplication', 'mixed_operations'];
    } else if (level <= 4) {
        availableTypes = ['decimal_multiplication', 'decimal_division', 'mixed_operations', 'proportion'];
    } else {
        availableTypes = problemTypes; // 全種類解禁
    }

    const type = availableTypes[Math.floor(Math.random() * availableTypes.length)];
    let questionStr = "";

    switch (type) {
        case 'decimal_multiplication':
            // 例: 1.2 × 5 = 6, 2.5 × 4 = 10
            const dec1Base = Math.floor(Math.random() * 9) + 1; // 1-9
            const dec1Tail = [2, 4, 5, 8][Math.floor(Math.random() * 4)];
            const dec1 = parseFloat(`${dec1Base}.${dec1Tail}`);
            let multiplier;
            if (dec1Tail === 5) multiplier = [2, 4, 6, 8][Math.floor(Math.random() * 4)];
            else if (dec1Tail === 2) multiplier = 5;
            else if (dec1Tail === 4) multiplier = 5;
            else if (dec1Tail === 8) multiplier = 5;

            currentAnswer = dec1 * multiplier;
            questionStr = `${dec1} × ${multiplier}`;
            break;

        case 'decimal_division':
            // 例: 7.2 ÷ 1.2 = 6
            const divisor = (Math.floor(Math.random() * 9) + 1) / 10 + Math.floor(Math.random() * 3) + 1; // 1.1 ~ 3.9
            const answerDecDiv = Math.floor(Math.random() * 8) + 2; // 2 ~ 9
            const dividend = Math.round((divisor * answerDecDiv) * 10) / 10;
            currentAnswer = answerDecDiv;
            questionStr = `${dividend} ÷ ${divisor}`;
            break;

        case 'fraction_addition':
            // 例: 1/2 + 1/3 = 5/6 (答えが整数にならないので不適)
            // 答えが整数になる分数の計算にする
            // 例: 3/4 + 5/4 = 2 -> (1/4 × 3) + (1/4 × 5)
            // 例: 1/2 + 3/2 = 2
            const denomList = [2, 3, 4, 5, 6, 8];
            const denom = denomList[Math.floor(Math.random() * denomList.length)];
            currentAnswer = Math.floor(Math.random() * 4) + 1; // 1 ~ 4
            const targetNom = denom * currentAnswer;
            const nom1 = Math.floor(Math.random() * (targetNom - 1)) + 1;
            const nom2 = targetNom - nom1;

            // 約分などは表示上行わない（あえてそのまま）
            questionStr = `${nom1}/${denom} + ${nom2}/${denom}`;
            break;

        case 'fraction_multiplication':
            // 例: 2/3 × 6 = 4
            const denomMulti = Math.floor(Math.random() * 5) + 2; // 2 ~ 6
            const nomMulti = Math.floor(Math.random() * (denomMulti - 1)) + 1; // 1 ~ denom-1
            currentAnswer = Math.floor(Math.random() * 5) + 1; // 1 ~ 5
            const integerMulti = (currentAnswer * denomMulti) / nomMulti;
            // 整数になるように調整
            if (Number.isInteger(integerMulti)) {
                questionStr = `${nomMulti}/${denomMulti} × ${integerMulti}`;
            } else {
                // 失敗した場合は簡単なものにフォールバック
                const baseAns = Math.floor(Math.random() * 5) + 2;
                currentAnswer = baseAns;
                questionStr = `1/2 × ${baseAns * 2}`;
            }
            break;

        case 'fraction_division':
            // 例: 3 ÷ 1/2 = 6
            const ansDiv = Math.floor(Math.random() * 8) + 2; // 2~9
            const denomDiv = Math.floor(Math.random() * 4) + 2; // 2~5
            const nomDiv = 1; // 単純化のため分子は1
            const intDiv = ansDiv / denomDiv; // 分数で割る = 逆数を掛ける

            if (Number.isInteger(intDiv)) {
                currentAnswer = ansDiv;
                questionStr = `${intDiv} ÷ ${nomDiv}/${denomDiv}`;
            } else {
                currentAnswer = 6;
                questionStr = `3 ÷ 1/2`;
            }
            break;

        case 'mixed_operations':
            // 四則混合計算 (かっこを含む)
            // 例: 5 × (3 + 2) = 25
            // 例: 10 - (2 × 3) = 4
            const typeMix = Math.floor(Math.random() * 2);
            if (typeMix === 0) {
                const a = Math.floor(Math.random() * 5) + 2;
                const b = Math.floor(Math.random() * 8) + 1;
                const c = Math.floor(Math.random() * 8) + 1;
                currentAnswer = a * (b + c);
                questionStr = `${a} × (${b} + ${c})`;
            } else {
                const a = Math.floor(Math.random() * 5) + 2;
                const b = Math.floor(Math.random() * 5) + 2;
                const product = a * b;
                const c = product + Math.floor(Math.random() * 15) + 1;
                currentAnswer = c - product;
                questionStr = `${c} - (${a} × ${b})`;
            }
            break;

        case 'proportion':
            // 比例式
            // 2 : 3 = 4 : x -> x = 6
            const ratio1 = Math.floor(Math.random() * 5) + 1;
            const ratio2 = Math.floor(Math.random() * 5) + 2;
            const multiplierP = Math.floor(Math.random() * 4) + 2;
            const val1 = ratio1 * multiplierP;
            currentAnswer = ratio2 * multiplierP;
            questionStr = `${ratio1} : ${ratio2} = ${val1} : ?`;
            break;
    }

    questionText.innerText = questionStr;
    answerInput.value = '';

    // Clear old feedback
    feedbackMessage.innerText = '';
    feedbackMessage.className = 'feedback-message';
}

function triggerQuiz() {
    gameState = 'QUIZ';
    quizStartTime = performance.now();
    generateQuestion();
    quizOverlay.classList.remove('hidden');
    answerInput.focus(); // Focus input for quick typing
}

function checkMathAnswer() {
    if (gameState !== 'QUIZ') return;

    const inputVal = parseInt(answerInput.value, 10);
    if (isNaN(inputVal)) return;

    if (inputVal === currentAnswer) {
        // Correct
        const answerTimeMs = performance.now() - quizStartTime;
        combo++;
        score += 10 * combo;
        updateScoreUI();

        // Sync to Firebasae
        if (window.rankingSystem) {
            window.rankingSystem.submitScore(score, level);
        }

        // Calculate Speed adjustment
        let speedFeedback = '';
        if (answerTimeMs <= 5000) {
            // Fast answer: Slow down drop speed (Bonus)
            speedMultiplier = 1.5;
            speedFeedback = 'FAST!! スピードが遅くなった！⬇️';
            feedbackMessage.className = 'feedback-message feedback-success';
        } else if (answerTimeMs >= 15000) {
            // Slow answer: Speed up drop speed (Penalty)
            speedMultiplier = 0.6;
            speedFeedback = 'SLOW... スピードが速くなった！⬆️';
            feedbackMessage.className = 'feedback-message feedback-error';
        } else {
            // Normal Answer
            speedMultiplier = 1.0;
            speedFeedback = 'GOOD! スピードはそのまま。';
            feedbackMessage.className = 'feedback-message feedback-success';
        }

        // Show combo
        if (combo > 1) {
            comboCounter.classList.remove('hidden');
            comboValue.innerText = combo;
            speedFeedback += ' (COMBO!)';
        }

        feedbackMessage.innerText = speedFeedback;

        // Resume game
        setTimeout(() => {
            quizOverlay.classList.add('hidden');
            gameState = 'PLAYING';
            quizTimer = 0; // Reset 20s timer
            lastTime = performance.now(); // reset time to avoid huge jump
        }, 1500); // 1.5 seconds delay to read feedback

    } else {
        // Incorrect
        combo = 0;
        comboCounter.classList.add('hidden');

        feedbackMessage.innerText = 'MISS! 違うよ！もう一度計算しよう！';
        feedbackMessage.className = 'feedback-message feedback-error';
        answerInput.value = '';
    }
}

// Game Loop processing
function update(time = 0) {
    if (gameState === 'GAMEOVER') {
        return;
    }

    if (gameState === 'QUIZ') {
        // Freeze game loop rendering, just keep requesting frame to resume later effortlessly
        reqId = requestAnimationFrame(update);
        return;
    }

    const deltaTime = time - lastTime;
    lastTime = time;

    // Handle 20s Quiz Timer
    quizTimer += deltaTime;

    // Update visual timer bar
    let timerPercent = (quizTimer / QUIZ_INTERVAL) * 100;
    if (timerPercent > 100) timerPercent = 100;
    timerBar.style.width = timerPercent + '%';

    // Closer to 20s, change color to warn user
    if (timerPercent > 80) {
        timerBar.style.background = 'linear-gradient(90deg, #ff9100, #ff1744)';
    } else {
        timerBar.style.background = 'linear-gradient(90deg, #00e676, #00b0ff)';
    }

    if (quizTimer >= QUIZ_INTERVAL) {
        triggerQuiz();
        reqId = requestAnimationFrame(update);
        return;
    }

    // Logic for Drop
    calculateSpeed();

    // Update visual speed bar
    let speedPercent = (1000 / dropInterval) * 10;
    if (speedPercent > 100) speedPercent = 100;

    // Color coding speed visually (relative to normal base speed at level 1)
    if (speedMultiplier > 1.0) {
        // Slower (bonus)
        speedBar.style.background = 'linear-gradient(90deg, #00e676, #00b0ff)';
    } else if (speedMultiplier < 1.0) {
        // Faster (penalty)
        speedBar.style.background = 'linear-gradient(90deg, #ff9100, #ff1744)';
    } else {
        // Normal
        speedBar.style.background = 'linear-gradient(90deg, #ffea00, #ff9100)';
    }
    speedBar.style.width = speedPercent + '%';

    dropCounter += deltaTime;
    if (dropCounter > dropInterval) {
        playerDrop();
    }

    draw();
    reqId = requestAnimationFrame(update);
}

function calculateSpeed() {
    // Basic speed based on level
    baseSpeed = Math.max(100, 1000 - (level - 1) * 100);
    dropInterval = baseSpeed * speedMultiplier;
}

// Draw Frame
function draw() {
    // Clear canvas
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw Board Background Grid optionally
    drawGrid(ctx, canvas.width, canvas.height, BLOCK_SIZE);

    // Draw board blocks
    drawMatrix(board, { x: 0, y: 0 }, ctx, BLOCK_SIZE);

    // Draw current moving piece
    if (currentPiece) {
        drawMatrix(currentPiece.matrix, currentPiece.pos, ctx, BLOCK_SIZE);
    }

    // Draw next piece
    nextCtx.fillStyle = '#2a2a2a'; // Match panel background
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    if (nextPiece) {
        // Center the preview
        const offsetX = (nextCanvas.width / NEXT_BLOCK_SIZE - nextPiece.matrix[0].length) / 2;
        const offsetY = (nextCanvas.height / NEXT_BLOCK_SIZE - nextPiece.matrix.length) / 2;
        drawMatrix(nextPiece.matrix, { x: offsetX, y: offsetY }, nextCtx, NEXT_BLOCK_SIZE);
    }
}

function drawGrid(context, w, h, size) {
    context.strokeStyle = '#222';
    context.lineWidth = 1;
    for (let x = 0; x <= w; x += size) {
        context.beginPath(); context.moveTo(x, 0); context.lineTo(x, h); context.stroke();
    }
    for (let y = 0; y <= h; y += size) {
        context.beginPath(); context.moveTo(0, y); context.lineTo(w, y); context.stroke();
    }
}

function drawMatrix(matrix, offset, context, size) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                // Determine color
                const colorVar = COLORS[value];

                // Read CSS variable color
                const el = document.documentElement;
                const cssColor = getComputedStyle(el).getPropertyValue(colorVar.substring(4, colorVar.length - 1)).trim();

                context.fillStyle = cssColor;
                context.fillRect((x + offset.x) * size, (y + offset.y) * size, size, size);

                // Highlight/Border effect
                context.strokeStyle = 'rgba(255,255,255,0.5)';
                context.lineWidth = 2;
                context.strokeRect((x + offset.x) * size, (y + offset.y) * size, size, size);

                context.fillStyle = 'rgba(0,0,0,0.2)';
                context.fillRect((x + offset.x) * size + size * 0.1, (y + offset.y) * size + size * 0.1, size * 0.8, size * 0.8);
            }
        });
    });
}

function playerDrop() {
    currentPiece.pos.y++;
    if (collide(board, currentPiece)) {
        currentPiece.pos.y--;
        merge(board, currentPiece);
        currentPiece = nextPiece;
        nextPiece = generatePiece();
        clearLines();

        // Game Over check
        if (collide(board, currentPiece)) {
            gameOver();
        }
    }
    dropCounter = 0;
}

function playerMove(offset) {
    currentPiece.pos.x += offset;
    if (collide(board, currentPiece)) {
        currentPiece.pos.x -= offset;
    }
}

function playerRotate() {
    const pos = currentPiece.pos.x;
    let offset = 1;
    rotate(currentPiece.matrix);
    // Wall kick
    while (collide(board, currentPiece)) {
        currentPiece.pos.x += offset;
        offset = -(offset + (offset > 0 ? 1 : -1));
        if (offset > currentPiece.matrix[0].length) {
            rotate(currentPiece.matrix, -1); // rotate back
            currentPiece.pos.x = pos; // reset pos
            return;
        }
    }
}

function rotate(matrix, dir = 1) {
    for (let y = 0; y < matrix.length; ++y) {
        for (let x = 0; x < y; ++x) {
            [matrix[x][y], matrix[y][x]] = [matrix[y][x], matrix[x][y]];
        }
    }
    if (dir > 0) {
        matrix.forEach(row => row.reverse());
    } else {
        matrix.reverse();
    }
}

function collide(board, piece) {
    const m = piece.matrix;
    const o = piece.pos;
    for (let y = 0; y < m.length; ++y) {
        for (let x = 0; x < m[y].length; ++x) {
            if (m[y][x] !== 0 &&
                (board[y + o.y] && board[y + o.y][x + o.x]) !== 0) {
                return true;
            }
        }
    }
    return false;
}

function merge(board, piece) {
    piece.matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                board[y + piece.pos.y][x + piece.pos.x] = value;
            }
        });
    });
}

function clearLines() {
    let lines = 0;
    outer: for (let y = ROWS - 1; y >= 0; --y) {
        for (let x = 0; x < COLS; ++x) {
            if (board[y][x] === 0) {
                continue outer;
            }
        }

        const row = board.splice(y, 1)[0].fill(0);
        board.unshift(row);
        ++y; // Check the exact row index again 
        lines++;
    }

    if (lines > 0) {
        const lineScores = [0, 100, 300, 500, 800];
        score += lineScores[lines] * level;
        linesCleared += lines;

        if (linesCleared >= level * 5) {
            level++;
            linesCleared = 0;
            // Next level speedup
            baseSpeed = Math.max(100, 1000 - (level - 1) * 100);
            dropInterval = baseSpeed * speedMultiplier;
        }
        updateScoreUI();

        // Sync to Firebase
        if (window.rankingSystem) {
            window.rankingSystem.submitScore(score, level);
        }
    }
}

function updateScoreUI() {
    scoreElement.innerText = score;
    levelElement.innerText = level;
}

function gameOver() {
    gameState = 'GAMEOVER';
    cancelAnimationFrame(reqId);
    finalScore.innerText = score;
    quizOverlay.classList.add('hidden'); // Ensure quiz overlay is hidden if it was open
    quizTimer = 0; // Reset quiz timer for next play
    timerBar.style.width = '0%'; // Visually reset timer bar
    overlay.classList.remove('hidden');
}

// Input Handlers
document.addEventListener('keydown', event => {
    // If game over, ignore inputs except restart maybe
    if (gameState === 'GAMEOVER') return;

    const key = event.key;

    // Inside Quiz Phase
    if (gameState === 'QUIZ') {
        // Only allow numbers, enter, backspace
        if (/[0-9]/.test(key)) {
            if (answerInput.value.length < 8) {
                answerInput.value += key;
                answerInput.classList.add('active');
                setTimeout(() => answerInput.classList.remove('active'), 200);
            }
        } else if (key === 'Enter') {
            checkMathAnswer();
        } else if (key === 'Backspace') {
            answerInput.value = answerInput.value.slice(0, -1);
        }
        return; // Prevent tetris controls during quiz
    }

    // Inside Playing Phase (Tetris Controls)
    if (gameState === 'PLAYING') {
        if (key === 'ArrowLeft') {
            playerMove(-1);
        } else if (key === 'ArrowRight') {
            playerMove(1);
        } else if (key === 'ArrowDown') {
            playerDrop();
        } else if (key === 'ArrowUp') {
            playerRotate();
        } else if (key === ' ') { // Space for Hard Drop
            while (!collide(board, currentPiece)) {
                currentPiece.pos.y++;
            }
            currentPiece.pos.y--; // Back up one step
            playerDrop(); // Trigger lock and new piece
        }

        // Prevent default scrolling for game keys
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) {
            event.preventDefault();
        }
    }
});

restartBtn.addEventListener('click', init);

// Remove direct init(), now initiated by ranking.js Start button
// init();
