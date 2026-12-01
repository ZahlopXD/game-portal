
/* ========================================
   GAME HUB - MAIN JAVASCRIPT
======================================== */

"use strict";

// Configuration
const CONFIG = {
    gamesFile: "data/games.json",
    recentStorageKey: "gamehub_recent_games",
    maxRecentGames: 5
};

// Application state
let games = [];
let activeCategory = "all";
let searchQuery = "";

/* ========================================
   STORAGE
======================================== */

function getRecentGames() {
    try {
        const stored = localStorage.getItem(CONFIG.recentStorageKey);
        const parsed = stored ? JSON.parse(stored) : [];

        if (!Array.isArray(parsed)) {
            return [];
        }

        return parsed.filter(item =>
            item &&
            typeof item.id === "string" &&
            Number.isFinite(item.playedAt)
        );
    } catch (error) {
        console.error("Could not read recent games:", error);
        return [];
    }
}

function saveRecentGame(gameId) {
    try {
        const recentGames = getRecentGames();

        const updated = [
            {
                id: gameId,
                playedAt: Date.now()
            },
            ...recentGames.filter(game => game.id !== gameId)
        ].slice(0, 50);

        localStorage.setItem(
            CONFIG.recentStorageKey,
            JSON.stringify(updated)
        );
    } catch (error) {
        console.error("Could not save recent game:", error);
    }
}

/* ========================================
   GAME URL VALIDATION
======================================== */

function getSafeGameUrl(path) {
    if (typeof path !== "string" || !path.trim()) {
        return null;
    }

    try {
        const url = new URL(path, window.location.href);

        // Only allow games hosted on this website.
        if (url.origin !== window.location.origin) {
            return null;
        }

        if (!["http:", "https:"].includes(url.protocol)) {
            return null;
        }

        return url.href;
    } catch {
        return null;
    }
}

/* ========================================
   GAME CARD CREATION
======================================== */

function createGameCard(game) {
    const card = document.createElement("a");
    const safeUrl = getSafeGameUrl(game.url);

    card.className = "game-card";

    if (safeUrl) {
        card.href = safeUrl;
    } else {
        card.href = "#";
        card.setAttribute("aria-disabled", "true");
    }

    const image = document.createElement("img");
    image.className = "game-thumbnail";
    image.alt = game.name || "Game thumbnail";
    image.loading = "lazy";

    if (typeof game.thumbnail === "string") {
        image.src = game.thumbnail;
    }

    const info = document.createElement("div");
    info.className = "game-info";

    const title = document.createElement("h3");
    title.textContent = game.name || "Untitled Game";

    const category = document.createElement("p");
    category.textContent = game.category || "Other";

    info.append(title, category);
    card.append(image, info);

    if (safeUrl) {
        card.addEventListener("click", () => {
            saveRecentGame(game.id);
        });
    }

    return card;
}

/* ========================================
   RENDER GAMES
======================================== */

function renderGames() {
    const container = document.getElementById("all-games");
    const count = document.getElementById("game-count");

    if (!container || !count) return;

    const filteredGames = games.filter(game => {
        const matchesCategory =
            activeCategory === "all" ||
            String(game.category || "").toLowerCase() === activeCategory;

        const matchesSearch =
            String(game.name || "")
                .toLowerCase()
                .includes(searchQuery);

        return matchesCategory && matchesSearch;
    });

    container.replaceChildren();

    count.textContent = `${filteredGames.length} Games`;

    if (filteredGames.length === 0) {
        const message = document.createElement("p");
        message.className = "empty-message";
        message.textContent = "No games found.";
        container.appendChild(message);
        return;
    }

    filteredGames.forEach(game => {
        container.appendChild(createGameCard(game));
    });
}

/* ========================================
   RENDER RECENTLY PLAYED
======================================== */

function renderRecentGames() {
    const container = document.getElementById("recent-games");

    if (!container) return;

    container.replaceChildren();

    const recentGames = getRecentGames()
        .sort((a, b) => b.playedAt - a.playedAt)
        .slice(0, CONFIG.maxRecentGames);

    const recentGameList = recentGames
        .map(recent => games.find(game => game.id === recent.id))
        .filter(game => game !== undefined);

    if (recentGameList.length === 0) {
        const message = document.createElement("p");
        message.className = "empty-message";
        message.textContent = "You haven't played any games yet.";
        container.appendChild(message);
        return;
    }

    recentGameList.forEach(game => {
        container.appendChild(createGameCard(game));
    });
}

/* ========================================
   SEARCH
======================================== */

function setupSearch() {
    const input = document.getElementById("game-search");

    if (!input) return;

    input.addEventListener("input", event => {
        searchQuery = event.target.value.trim().toLowerCase();
        renderGames();
    });
}

/* ========================================
   CATEGORY FILTERS
======================================== */

function setupCategories() {
    const buttons = document.querySelectorAll(".category");

    buttons.forEach(button => {
        button.addEventListener("click", () => {
            buttons.forEach(item =>
                item.classList.remove("active")
            );

            button.classList.add("active");
            activeCategory = button.dataset.filter || "all";

            renderGames();
        });
    });
}

/* ========================================
   LOAD GAME DATABASE
======================================== */

async function loadGames() {
    const container = document.getElementById("all-games");

    try {
        const response = await fetch(
            CONFIG.gamesFile,
            { cache: "no-store" }
        );

        if (!response.ok) {
            throw new Error(`HTTP error: ${response.status}`);
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
            throw new Error("Invalid games database.");
        }

        games = data.filter(game =>
            game &&
            typeof game.id === "string" &&
            typeof game.name === "string" &&
            typeof game.url === "string"
        );

        renderGames();
        renderRecentGames();

    } catch (error) {
        console.error("Could not load games:", error);

        if (container) {
            container.replaceChildren();

            const message = document.createElement("p");
            message.className = "empty-message";
            message.textContent =
                "Could not load games. Please check the game database.";

            container.appendChild(message);
        }
    }
}

/* ========================================
   INITIALIZE APPLICATION
======================================== */

function initializeGameHub() {
    setupSearch();
    setupCategories();

    loadGames();
}

document.addEventListener("DOMContentLoaded", initializeGameHub);
