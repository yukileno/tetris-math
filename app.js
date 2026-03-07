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
// Helper functions
// 整数ランダム生成
function r(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

// 分数約分
function s(n, d) {
    const g = (a, b) => b ? g(b, a % b) : a;
    const c = g(n, d);
    let sn = n / c, sd = d / c;
    return sd === 1 ? sn.toString() : `${sn}/${sd}`;
}

// 浮動小数点誤差を消す関数
function fixFloat(num) {
    return parseFloat(Number(num).toPrecision(12));
}

// Math logic
function generateQuestion() {
    const types = [
        'percentage_val',
        'percentage_rate',
        'fraction_add',
        'fraction_sub',
        'fraction_mul',
        'fraction_div',
        'decimal_add',
        'decimal_sub',
        'decimal_mul',
        'decimal_div',
        'ratio',
        'equation',
        'speed',
        'circle_area',
        'volume',
        'average',
        'combination'
    ];

    const type = types[Math.floor(Math.random() * types.length)];
    let q = { type: type };

    switch (type) {
        case 'percentage_val':
            {
                let base = r(1, 20) * 100;
                let rate = r(1, 19) * 5;
                q.text = `${base}円 の ${rate}％ は、いくらですか？`;
                q.answer = (base * rate) / 100;
            }
            break;
        case 'percentage_rate':
            {
                let base = r(1, 20) * 100;
                let rate = r(1, 19) * 5;
                let val = (base * rate) / 100;
                q.text = `${base}円 の 何％ が ${val}円 ですか？`;
                q.answer = rate;
            }
            break;
        case 'fraction_add':
            { let a = r(1, 9), b = r(2, 9), c = r(1, 9), d = r(2, 9); q.text = `次の計算をしなさい（答えは仮分数または整数で、約分して）。<br> \\(\\frac{${a}}{${b}} + \\frac{${c}}{${d}}\\)`; q.answer = s(a * d + c * b, b * d); } break;
        case 'fraction_sub':
            { let a = r(1, 9), b = r(2, 9), c = r(1, 9), d = r(2, 9); if (a / b < c / d) [a, b, c, d] = [c, d, a, b]; q.text = `次の計算をしなさい（答えは仮分数または整数で、約分して）。<br> \\(\\frac{${a}}{${b}} - \\frac{${c}}{${d}}\\)`; q.answer = s(a * d - c * b, b * d); } break;
        case 'fraction_mul':
            { let a = r(2, 9), b = r(2, 9), c = r(2, 9), d = r(2, 9); q.text = `次の計算をしなさい（答えは仮分数または整数で、約分して）。<br> \\(\\frac{${a}}{${b}} \\times \\frac{${c}}{${d}}\\)`; q.answer = s(a * c, b * d); } break;
        case 'fraction_div':
            { let a = r(2, 9), b = r(2, 9), c = r(2, 9), d = r(2, 9); q.text = `次の計算をしなさい（答えは仮分数または整数で、約分して）。<br> \\(\\frac{${a}}{${b}} \\div \\frac{${c}}{${d}}\\)`; q.answer = s(a * d, b * c); } break;
        case 'decimal_add':
            { let n1 = r(10, 999) / 100; let n2 = r(10, 999) / 100; q.text = `次の計算をしなさい。<br> ${fixFloat(n1)} + ${fixFloat(n2)}`; q.answer = fixFloat(n1 + n2); } break;
        case 'decimal_sub':
            { let n1 = r(10, 999) / 100; let n2 = r(10, 999) / 100; if (n1 < n2) [n1, n2] = [n2, n1]; q.text = `次の計算をしなさい。<br> ${fixFloat(n1)} - ${fixFloat(n2)}`; q.answer = fixFloat(n1 - n2); } break;
        case 'decimal_mul':
            { let n1 = r(10, 999) / 10, n2 = r(10, 999) / 100; if (Math.random() > 0.5) [n1, n2] = [n2, n1]; q.text = `次の計算をしなさい。<br> ${fixFloat(n1)} × ${fixFloat(n2)}`; q.answer = fixFloat(n1 * n2); } break;
        case 'decimal_div':
            // 割合等も考慮し、割る数を1桁または2桁の小数(例えば1.2等)、答え(商)を2桁程度にして、割られる数を最大3桁にする
            { let ans = r(10, 99) / 10; let div = r(2, 9); let dvd = (ans * 10 * div) / 10; q.text = `次の計算をしなさい（割り切れます）。<br> ${fixFloat(dvd)} ÷ ${fixFloat(div)}`; q.answer = fixFloat(ans); } break;
        case 'ratio':
            { let a = r(2, 9), b = r(2, 9), m = r(2, 6); if (Math.random() > 0.5) { q.text = `x にあてはまる数を答えなさい。<br> ${a} : ${b} = ${a * m} : x`; q.answer = b * m; } else { q.text = `x にあてはまる数を答えなさい。<br> ${a} : ${b} = x : ${b * m}`; q.answer = a * m; } } break;
        case 'equation':
            { let a = r(3, 15), x = r(2, 12); if (Math.random() > 0.5) { q.text = `x にあてはまる数を答えなさい。<br> x + ${a} = ${x + a}`; q.answer = x; } else { q.text = `x にあてはまる数を答えなさい。<br> x × ${a} = ${x * a}`; q.answer = x; } } break;
        case 'speed':
            { let m = r(1, 3), v = r(3, 12) * 5, t = r(2, 6), d = v * t; if (m === 1) { q.text = `時速 ${v}km で ${t}時間 走ると、何km進みますか？`; q.answer = d; } else if (m === 2) { q.text = `${d}km の道のりを ${t}時間 で進みました。時速は何kmですか？`; q.answer = v; } else { q.text = `時速 ${v}km で ${d}km 進むには、何時間かかりますか？`; q.answer = t; } } break;
        case 'circle_area':
            { let rv = r(1, 9); q.text = `半径 ${rv}cm の円の面積は何\\(cm^2\\)ですか？（円周率は3.14）`; q.answer = fixFloat((rv * rv * 314) / 100); } break;
        case 'volume':
            { if (Math.random() > 0.5) { let x = r(2, 9), y = r(2, 9), z = r(2, 9); q.text = `たて${x}cm、横${y}cm、高さ${z}cm の直方体の体積は何\\(cm^3\\)ですか？`; q.answer = x * y * z; } else { let b = r(10, 50), h = r(2, 10); q.text = `底面積が ${b}\\(cm^2\\)、高さが ${h}cm の角柱の体積は何\\(cm^3\\)ですか？`; q.answer = b * h; } } break;
        case 'average':
            { let c = r(3, 5), t = r(10, 90), nm = [], sm = 0; for (let i = 0; i < c - 1; i++) { let v = t + r(-5, 5); nm.push(v); sm += v; } nm.push((t * c) - sm); q.text = `次の数の平均を求めなさい。<br> 【 ${nm.join(', ')} 】`; q.answer = t; } break;
        case 'combination':
            { let n = r(3, 8); q.text = `${n}種類のアイスの中から、異なる2種類を選ぶ選び方は全部で何通りですか？`; q.answer = (n * (n - 1)) / 2; } break;
    }

    currentAnswer = q.answer;
    questionText.innerHTML = q.text;

    // Typeset MathJax if available
    if (window.MathJax) {
        window.MathJax.typesetPromise([questionText]).catch((err) => console.error(err.message));
    }

    const isFraction = q.type.startsWith('fraction');
    const normalInput = document.getElementById('answer-input');
    const fracContainer = document.getElementById('fraction-input-container');
    const numInput = document.getElementById('numerator-input');
    const denInput = document.getElementById('denominator-input');

    if (isFraction) {
        normalInput.classList.add('hidden');
        fracContainer.classList.remove('hidden');
        numInput.value = '';
        denInput.value = '';
    } else {
        fracContainer.classList.add('hidden');
        normalInput.classList.remove('hidden');
        normalInput.value = '';
    }

    // Clear old feedback
    feedbackMessage.innerText = '';
    feedbackMessage.className = 'feedback-message';
}

function triggerQuiz() {
    gameState = 'QUIZ';
    quizStartTime = performance.now();
    generateQuestion();
    quizOverlay.classList.remove('hidden');

    // Focus appropriate input
    const fracContainer = document.getElementById('fraction-input-container');
    if (!fracContainer.classList.contains('hidden')) {
        document.getElementById('numerator-input').focus();
    } else {
        document.getElementById('answer-input').focus();
    }
}

function quizTimeout() {
    combo = 0;
    comboCounter.classList.add('hidden');
    speedMultiplier = Math.max(0.3, speedMultiplier * 0.7); // Penalize! Speed up drop speed
    feedbackMessage.innerText = 'TIME OUT! スピードアップ！⬆️';
    feedbackMessage.className = 'feedback-message feedback-error';

    // Clear inputs
    document.getElementById('answer-input').value = '';
    document.getElementById('numerator-input').value = '';
    document.getElementById('denominator-input').value = '';

    gameState = 'PLAYING_TRANSITION';
    setTimeout(() => {
        quizOverlay.classList.add('hidden');
        gameState = 'PLAYING';
        quizTimer = 0;
        lastTime = performance.now();
    }, 1500);
}

function checkMathAnswer() {
    if (gameState !== 'QUIZ') return;

    let inputVal = "";
    const fracContainer = document.getElementById('fraction-input-container');
    if (!fracContainer.classList.contains('hidden')) {
        const num = document.getElementById('numerator-input').value.trim();
        const den = document.getElementById('denominator-input').value.trim();
        if (num === '' || den === '') return; // Both needed for fraction

        // 分母が1の場合は整数として扱う
        if (den === '1') {
            inputVal = num;
        } else {
            inputVal = `${num}/${den}`;
        }
    } else {
        inputVal = document.getElementById('answer-input').value.trim();
        if (inputVal === '') return;
    }

    let isCorrect = false;
    if (typeof currentAnswer === 'string') {
        // Handle string answers like fractions "1/2"
        isCorrect = (inputVal === currentAnswer);
    } else {
        // Handle numeric answers
        isCorrect = (parseFloat(inputVal) === currentAnswer);
    }

    if (isCorrect) {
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
        if (answerTimeMs <= 10000) {
            // Fast answer: Slow down drop speed (Bonus)
            speedMultiplier = Math.min(2.0, speedMultiplier * 1.3);
            speedFeedback = 'FAST!! スピードが遅くなった！⬇️';
            feedbackMessage.className = 'feedback-message feedback-success';
        } else {
            // Normal Answer
            speedMultiplier = Math.min(1.0, speedMultiplier * 1.1);
            speedFeedback = 'GOOD! スピードは少し回復した。';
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
        gameState = 'PLAYING_TRANSITION';
        setTimeout(() => {
            quizOverlay.classList.add('hidden');
            gameState = 'PLAYING';
            quizTimer = 0; // Reset 20s timer
            lastTime = performance.now(); // reset time to avoid huge jump
        }, 1500);

    } else {
        // Incorrect
        combo = 0;
        comboCounter.classList.add('hidden');

        feedbackMessage.innerText = 'MISS! 違うよ！もう一度計算しよう！';
        feedbackMessage.className = 'feedback-message feedback-error';

        // Clear inputs
        document.getElementById('answer-input').value = '';
        document.getElementById('numerator-input').value = '';
        document.getElementById('denominator-input').value = '';

        const fracContainer = document.getElementById('fraction-input-container');
        if (!fracContainer.classList.contains('hidden')) {
            document.getElementById('numerator-input').focus();
        }
    }
}

// Game Loop processing
function update(time = 0) {
    if (gameState === 'GAMEOVER') {
        return;
    }

    const deltaTime = time - lastTime;
    lastTime = time;

    if (gameState === 'QUIZ') {
        // Handle 30s timeout during quiz
        const timeElapsed = performance.now() - quizStartTime;
        let timerPercent = 100 - (timeElapsed / 30000) * 100;
        if (timerPercent < 0) timerPercent = 0;

        timerBar.style.width = timerPercent + '%';
        if (timerPercent < 20) {
            timerBar.style.background = 'linear-gradient(90deg, #ff1744, #ff9100)';
        } else {
            timerBar.style.background = 'linear-gradient(90deg, #00b0ff, #00e676)';
        }

        // ====== 追加 ======
        // 問題オーバーレイ上のタイマーバーにも反映させる
        const overlayTimerBar = document.getElementById('quiz-overlay-timer-bar');
        if (overlayTimerBar) {
            overlayTimerBar.style.width = timerPercent + '%';
            if (timerPercent < 20) {
                overlayTimerBar.style.background = 'linear-gradient(90deg, #ff1744, #ff9100)';
            } else {
                overlayTimerBar.style.background = 'linear-gradient(90deg, #00b0ff, #00e676)';
            }
        }
        // ==================

        if (timeElapsed > 30000) {
            quizTimeout();
        }

        reqId = requestAnimationFrame(update);
        return;
    } else if (gameState === 'PLAYING_TRANSITION') {
        // Just waiting for the timeout setTimeout to finish
        reqId = requestAnimationFrame(update);
        return;
    }

    // Handle 20s Quiz Timer ONLY during playing
    quizTimer += deltaTime;

    // Update visual timer bar (0 -> 100)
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
            if (m[y][x] !== 0) {
                // Check if target is out of vertical bounds (below bottom)
                if (y + o.y >= ROWS) return true;
                // Check if target is out of horizontal bounds
                if (x + o.x < 0 || x + o.x >= COLS) return true;
                // Check if target overlaps with an existing solid block
                if (y + o.y >= 0 && board[y + o.y][x + o.x] !== 0) return true;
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
        const fracContainer = document.getElementById('fraction-input-container');
        const isFractionMode = !fracContainer.classList.contains('hidden');

        let targetInput = document.getElementById('answer-input');
        if (isFractionMode) {
            // Check which part has focus naturally (or assume numerator first)
            const activeEl = document.activeElement;
            if (activeEl.id === 'denominator-input') {
                targetInput = document.getElementById('denominator-input');
            } else {
                targetInput = document.getElementById('numerator-input');
            }
        }

        // Allow numbers, slash (/), period (.), negative (-), and backspace, enter
        if (/^[0-9\/\.\-]$/.test(key)) {
            if (targetInput.value.length < 12) {
                targetInput.value += key;
                targetInput.classList.add('active');
                setTimeout(() => targetInput.classList.remove('active'), 200);
            }
        } else if (key === 'Enter') {
            if (isFractionMode && targetInput.id === 'numerator-input') {
                document.getElementById('denominator-input').focus();
            } else {
                checkMathAnswer();
            }
        } else if (key === 'Backspace') {
            targetInput.value = targetInput.value.slice(0, -1);

            // If deleting from denominator and it's empty, go back to numerator
            if (isFractionMode && targetInput.id === 'denominator-input' && targetInput.value === '') {
                document.getElementById('numerator-input').focus();
            }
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

