// ===== Edit this block per client/account =====
const PROFILE = {
  username: "@Onesmile.oe",
  bio: "Odontología Especializada", // swap in their real bio copy
  // Drop the real logo file (e.g. "avatar.png") into this same folder,
  // upload it alongside the other files in the GitHub step, then
  // reference it here as just "avatar.png"
  avatar: "avatar.png",
  following: "--",
  followers: "--",
};
// =============================================

document.getElementById("username").textContent = PROFILE.username;
document.getElementById("bioText").textContent = PROFILE.bio;
document.getElementById("avatar").src = PROFILE.avatar;
document.getElementById("followingCount").textContent = PROFILE.following;
document.getElementById("followerCount").textContent = PROFILE.followers;

const gridEl = document.getElementById("grid");
const statusLine = document.getElementById("statusLine");
const postCountEl = document.getElementById("postCount");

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

async function loadGrid() {
  try {
    const res = await fetch("/api/notion");
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    const data = await res.json();
    renderGrid(data.posts || []);
  } catch (err) {
    console.error(err);
    statusLine.textContent =
      "Couldn't load your feed. Check that NOTION_TOKEN and NOTION_DATABASE_ID are set correctly.";
  }
}

function renderGrid(posts) {
  gridEl.innerHTML = "";

  if (!posts.length) {
    gridEl.innerHTML = `<div class="empty-state">No posts with images yet. Add an image to a row in your Notion database and refresh.</div>`;
    postCountEl.textContent = 0;
    statusLine.textContent = "";
    return;
  }

  postCountEl.textContent = posts.length;

  posts.forEach((post) => {
    const cell = document.createElement("div");
    cell.className = "post";

    const img = document.createElement("img");
    img.src = post.image;
    img.alt = post.caption || "post";
    img.loading = "lazy";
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

    gridEl.appendChild(cell);
  });

  const now = new Date();
  statusLine.textContent = `Last refreshed ${now.toLocaleTimeString()} • refresh the page to update`;
}

loadGrid();
