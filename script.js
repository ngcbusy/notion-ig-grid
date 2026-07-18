
// Matches every option in your real "Estado del contenido" status property.
// Add more here if the team adds new statuses. Anything not listed
// below falls back to a neutral gray pill, so nothing ever looks broken.
const STATUS_COLORS = {
  "idea": { bg: "#f5c99f", text: "#6b3f13" }, // To-do
  "no iniciado": { bg: "#d3d1c7", text: "#2c2c2a" }, // To-do
  "en planificación": { bg: "#f7e0a0", text: "#6b4e05" }, // In progress
  "en progreso": { bg: "#b5d4f4", text: "#0c447c" }, // In progress
  "en revisión": { bg: "#f4c0d1", text: "#72243e" }, // In progress
  "programado": { bg: "#f0997b", text: "#4a1b0c" }, // Complete
  "publicado": { bg: "#9fe1cb", text: "#04342c" }, // Complete
};
const DEFAULT_STATUS_COLOR = { bg: "#e6e7ee", text: "#2e3552" };

const gridEl = document.getElementById("grid");
const statusLine = document.getElementById("statusLine");
const postCountEl = document.getElementById("postCount");
const followerCountEl = document.getElementById("followerCount");
const followingCountEl = document.getElementById("followingCount");
const refreshBtn = document.getElementById("refreshBtn");

// ----- Editable stats (saved locally in this browser, not in Notion) -----
const STORAGE_KEYS = {
  followers: "ig_grid_followers",
  following: "ig_grid_following",
  posts: "ig_grid_posts_override",
};

function loadStat(el, key, fallback) {
  const saved = localStorage.getItem(key);
  el.textContent = saved !== null ? saved : fallback;
}

function wireEditableStat(el, key) {
  el.addEventListener("blur", () => {
    localStorage.setItem(key, el.textContent.trim());
  });
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      el.blur();
    }
  });
}

loadStat(followerCountEl, STORAGE_KEYS.followers, "--");
loadStat(followingCountEl, STORAGE_KEYS.following, "--");
wireEditableStat(followerCountEl, STORAGE_KEYS.followers);
wireEditableStat(followingCountEl, STORAGE_KEYS.following);
wireEditableStat(postCountEl, STORAGE_KEYS.posts);

// ----- Fetching the grid -----
let currentPosts = [];

async function loadGrid() {
  refreshBtn.classList.add("spinning");
  try {
    const res = await fetch("/api/notion");
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    const data = await res.json();
    currentPosts = data.posts || [];
    renderGrid(currentPosts);
  } catch (err) {
    console.error(err);
    statusLine.textContent =
      "Couldn't load your feed. Check that NOTION_TOKEN and NOTION_DATABASE_ID are set correctly.";
  } finally {
    refreshBtn.classList.remove("spinning");
  }
}

refreshBtn.addEventListener("click", loadGrid);

function renderGrid(posts) {
  gridEl.innerHTML = "";

  if (!posts.length) {
    gridEl.innerHTML = `<div class="empty-state">No posts with images yet. Add an image to a row in your Notion database and refresh.</div>`;
    // Only auto-set the posts count if you haven't manually overridden it.
    if (localStorage.getItem(STORAGE_KEYS.posts) === null) postCountEl.textContent = 0;
    statusLine.textContent = "";
    return;
  }

  if (localStorage.getItem(STORAGE_KEYS.posts) === null) {
    postCountEl.textContent = posts.length;
  }

  posts.forEach((post, index) => {
    const cell = document.createElement("div");
    cell.className = "post";
    cell.draggable = true;
    cell.dataset.id = post.id;
    cell.dataset.index = index;

    const img = document.createElement("img");
    img.src = post.image;
    img.alt = post.caption || "post";
    img.loading = "lazy";
    img.draggable = false;
    cell.appendChild(img);

    if (post.status) {
      const badge = document.createElement("span");
      const colors = STATUS_COLORS[post.status.toLowerCase()] || DEFAULT_STATUS_COLOR;
      badge.className = "badge";
      badge.style.background = colors.bg;
      badge.style.color = colors.text;
      badge.textContent = post.status;
      cell.appendChild(badge);
    }

    if (post.caption) {
      const overlay = document.createElement("div");
      overlay.className = "caption-overlay";
      overlay.textContent = post.caption;
      cell.appendChild(overlay);
    }

    addDragHandlers(cell);
    gridEl.appendChild(cell);
  });

  const now = new Date();
  statusLine.textContent = `Last refreshed ${now.toLocaleTimeString()} • drag posts to reorder`;
}

// ----- Drag and drop reordering -----
let dragSrcIndex = null;

function addDragHandlers(cell) {
  cell.addEventListener("dragstart", () => {
    dragSrcIndex = Number(cell.dataset.index);
    cell.classList.add("dragging");
  });

  cell.addEventListener("dragend", () => {
    cell.classList.remove("dragging");
    document.querySelectorAll(".post.drag-over").forEach((el) => el.classList.remove("drag-over"));
  });

  cell.addEventListener("dragover", (e) => {
    e.preventDefault();
    cell.classList.add("drag-over");
  });

  cell.addEventListener("dragleave", () => {
    cell.classList.remove("drag-over");
  });

  cell.addEventListener("drop", (e) => {
    e.preventDefault();
    cell.classList.remove("drag-over");
    const targetIndex = Number(cell.dataset.index);
    if (dragSrcIndex === null || targetIndex === dragSrcIndex) return;

    const reordered = [...currentPosts];
    const [moved] = reordered.splice(dragSrcIndex, 1);
    reordered.splice(targetIndex, 0, moved);
    currentPosts = reordered;
    renderGrid(currentPosts);
    saveOrder(currentPosts);
  });
}

async function saveOrder(posts) {
  statusLine.textContent = "Saving new order...";
  const updates = posts.map((p, i) => ({ id: p.id, position: i + 1 }));
  try {
    const res = await fetch("/api/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ updates }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      statusLine.textContent =
        data.error ||
        "Order changed here, but couldn't save to Notion. Add a 'Posición' number property and enable Update content on your integration.";
      return;
    }
    statusLine.textContent = "New order saved to Notion.";
  } catch {
    statusLine.textContent = "Order changed here, but couldn't reach Notion to save it.";
  }
}

loadGrid();
