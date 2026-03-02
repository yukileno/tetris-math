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
let dbRef = null;

// DOM Elements inside setup overlay
const setupOverlay = document.getElementById('setup-overlay');
const playerNameInput = document.getElementById('player-name');
const startGameBtn = document.getElementById('start-game-btn');

const rankingList = document.getElementById('ranking-list');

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
}

// Initialize Firebase App
function initFirebase(config) {
    if (isFirebaseInitialized) return; // Prevent double init

    try {
        firebase.initializeApp(config);
        const database = firebase.database();
        dbRef = database.ref('scores');
        isFirebaseInitialized = true;

        // Start listening to ranking changes
        listenToRankingChanges();

    } catch (error) {
        console.error("Firebase Initialization Error:", error);
        rankingList.innerHTML = '<li class="ranking-item empty">Connection Error</li>';
    }
}

// Listen for Database changes
function listenToRankingChanges() {
    if (!dbRef) return;

    dbRef.on('value', (snapshot) => {
        const data = snapshot.val();
        updateRankingDisplay(data);
    });
}

// Send score update to Database
function submitScore(score, level) {
    if (!isFirebaseInitialized || !dbRef || !playerName) return;

    dbRef.child(playerId).set({
        name: playerName,
        score: score,
        level: level,
        timestamp: firebase.database.ServerValue.TIMESTAMP
    });
}

// Update DOM Ranking List
function updateRankingDisplay(data) {
    if (!data) {
        rankingList.innerHTML = '<li class="ranking-item empty">No scores yet!</li>';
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
    rankingList.innerHTML = '';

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
            <div>
                <span class="${rankClass}" style="display:inline-block; width:20px;">${rank}.</span>
                <span style="font-weight: ${isMe ? 'bold' : 'normal'}">${escapeHTML(player.name)}</span>
            </div>
            <div style="text-align:right;">
                <span style="color:#aaa; font-size:0.8em; margin-right:5px;">Lv${player.level || 1}</span>
                <strong style="color:var(--color-i)">${player.score}</strong>
            </div>
        `;

        rankingList.appendChild(li);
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
