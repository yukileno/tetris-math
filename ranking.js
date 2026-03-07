// ranking.js
// Firebase Realtime Database Logic for Mathris

// Hardcoded Firebase config provided by teacher
const firebaseConfig = {
    apiKey: "AIzaSyBPK9MQ7MOnE7SNa-j_p3B0nSRcN3oR5dU",
    authDomain: "tetris-math.firebaseapp.com",
    databaseURL: "https://tetris-math-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "tetris-math",
    storageBucket: "tetris-math.firebasestorage.app",
    messagingSenderId: "800842803764",
    appId: "1:800842803764:web:c8ac69f4c6e1ad1bc77861"
};

let isFirebaseInitialized = false;
let playerName = localStorage.getItem('mathris_player_name') || '';
let playerId = localStorage.getItem('mathris_player_id');

// Prevent getting same ID as someone else by using timestamp + random
if (!playerId) {
    playerId = 'player_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
    localStorage.setItem('mathris_player_id', playerId);
}

// Database Reference
let dbRefAllTime = null;
let dbRefDaily = null;
let currentTab = 'daily'; // 'daily' or 'alltime'

// DOM Elements inside setup overlay
const setupOverlay = document.getElementById('setup-overlay');
const playerNameInput = document.getElementById('player-name');
const startGameBtn = document.getElementById('start-game-btn');

const rankingListDaily = document.getElementById('ranking-list-daily');
const rankingListAllTime = document.getElementById('ranking-list-alltime');
const tabDaily = document.getElementById('tab-daily');
const tabAllTime = document.getElementById('tab-alltime');

// Initialize UI
function initRankingUI() {
    // Show setup overlay when page loads
    setupOverlay.classList.remove('hidden');

    if (playerName) {
        playerNameInput.value = playerName;
        startGameBtn.disabled = false;
    }

    // Initialize Firebase automatically with the hardcoded config
    initFirebase(firebaseConfig);

    // Input handlers
    playerNameInput.addEventListener('input', (e) => {
        playerName = e.target.value.trim();
        startGameBtn.disabled = playerName.length === 0;
    });

    startGameBtn.addEventListener('click', () => {
        if (playerName) {
            localStorage.setItem('mathris_player_name', playerName);
            setupOverlay.classList.add('hidden');
            // Trigger actual game start if handled via global function
            if (typeof window.startAppGame === 'function') {
                window.startAppGame();
            }
        }
    });

    // Tab Switching Logic
    if (tabDaily && tabAllTime) {
        tabDaily.addEventListener('click', () => {
            currentTab = 'daily';
            tabDaily.classList.add('active');
            tabAllTime.classList.remove('active');
            rankingListDaily.classList.remove('hidden');
            rankingListAllTime.classList.add('hidden');
        });

        tabAllTime.addEventListener('click', () => {
            currentTab = 'alltime';
            tabAllTime.classList.add('active');
            tabDaily.classList.remove('active');
            rankingListAllTime.classList.remove('hidden');
            rankingListDaily.classList.add('hidden');
        });
    }
}

// Initialize Firebase App
function initFirebase(config) {
    if (isFirebaseInitialized) return; // Prevent double init

    try {
        firebase.initializeApp(config);
        const database = firebase.database();

        dbRefAllTime = database.ref('scores');

        // Use YYYY-MM-DD for daily path
        const today = new Date();
        const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        dbRefDaily = database.ref(`daily_scores/${dateStr}`);

        isFirebaseInitialized = true;

        // Fetch ranking instead of continuous listening
        fetchRankings();

    } catch (error) {
        console.error("Firebase Initialization Error:", error);
        if (rankingListDaily) rankingListDaily.innerHTML = '<li class="ranking-item empty">Connection Error</li>';
        if (rankingListAllTime) rankingListAllTime.innerHTML = '<li class="ranking-item empty">Connection Error</li>';
    }
}

// Fetch Rankings once and immediately disconnect to save concurrent connections
function fetchRankings() {
    if (!dbRefAllTime || !dbRefDaily) return;

    firebase.database().goOnline();

    Promise.all([
        dbRefAllTime.once('value'),
        dbRefDaily.once('value')
    ]).then(([allTimeSnap, dailySnap]) => {
        updateRankingDisplay(allTimeSnap.val(), rankingListAllTime);
        updateRankingDisplay(dailySnap.val(), rankingListDaily);
        // 取得後、即座に切断して同時接続枠を空ける
        firebase.database().goOffline();
    }).catch(err => {
        console.error("Fetch Rankings Error:", err);
        firebase.database().goOffline();
    });
}

// Send score update to Database
function submitScore(score, level) {
    if (!isFirebaseInitialized || !dbRefAllTime || !dbRefDaily || !playerName) return;

    const payload = {
        name: playerName,
        score: score,
        level: level,
        timestamp: firebase.database.ServerValue.TIMESTAMP
    };

    // スコア送信のために一時的にオンラインにする
    firebase.database().goOnline();

    // Update All-Time (自己ベスト更新時のみ保存)
    const p1 = dbRefAllTime.child(playerId).transaction((currentData) => {
        // データが存在しない（初回）か、今回のスコアが過去のスコアより大きい場合のみ更新
        if (currentData === null || score > currentData.score) {
            return payload;
        }
        return; // 条件を満たさない場合は上書きをキャンセルして過去の記録を残す
    });

    // Update Daily (自己ベスト更新時のみ保存)
    const p2 = dbRefDaily.child(playerId).transaction((currentData) => {
        if (currentData === null || score > currentData.score) {
            return payload;
        }
        return;
    });

    // 送信完了後に最新のランキングを取得して再度オフラインにする
    Promise.all([p1, p2]).then(() => {
        fetchRankings();
    }).catch(err => {
        console.error("Submit Score Error:", err);
        firebase.database().goOffline();
    });
}

// Update DOM Ranking List
function updateRankingDisplay(data, listElement) {
    if (!listElement) return;

    if (!data) {
        listElement.innerHTML = '<li class="ranking-item empty">まだ記録がありません</li>';
        return;
    }

    // Convert object to array for sorting
    const scoresArray = [];
    for (const uid in data) {
        scoresArray.push({
            uid: uid,
            ...data[uid]
        });
    }

    // Sort by score descending, then timestamp ascending (earlier achiever wins tie)
    scoresArray.sort((a, b) => {
        if (b.score !== a.score) {
            return b.score - a.score;
        }
        return a.timestamp - b.timestamp;
    });

    // Generate HTML
    listElement.innerHTML = '';

    // Top 30ish or all
    const displayCount = Math.min(scoresArray.length, 33);

    for (let i = 0; i < displayCount; i++) {
        const player = scoresArray[i];
        const isMe = (player.uid === playerId);
        const rank = i + 1;

        let rankClass = '';
        if (rank === 1) rankClass = 'rank-1';
        else if (rank === 2) rankClass = 'rank-2';
        else if (rank === 3) rankClass = 'rank-3';

        const li = document.createElement('li');
        li.className = `ranking-item ${isMe ? 'rank-me' : ''}`;

        li.innerHTML = `
            <div class="ranking-item-left">
                <span class="ranking-rank ${rankClass}">${rank}.</span>
                <span class="ranking-name" style="font-weight: ${isMe ? 'bold' : 'normal'}">${escapeHTML(player.name)}</span>
            </div>
            <div class="ranking-item-right">
                <span class="ranking-level">Lv${player.level || 1}</span>
                <strong class="ranking-score">${player.score}</strong>
            </div>
        `;

        listElement.appendChild(li);
    }
}

// Utility: Prevent XSS
function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g,
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag])
    );
}

// Global expose
window.rankingSystem = {
    submitScore
};

// Start UI
initRankingUI();

