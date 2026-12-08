let participants = [];

function initSnow() {
  const container = document.getElementById("snow");
  if (!container) return;
  const flakes = ["❄", "❅", "❆", "•"];
  for (let i = 0; i < 32; i++) {
    const el = document.createElement("div");
    const duration = 8 + Math.random() * 10;
    el.className = "snowflake";
    el.textContent = flakes[i % flakes.length];
    el.style.left = Math.random() * 100 + "vw";
    el.style.animationDuration = duration + "s";
    el.style.animationDelay = -(Math.random() * duration) + "s";
    el.style.fontSize = (0.65 + Math.random() * 0.85) + "rem";
    el.style.opacity = (0.35 + Math.random() * 0.45).toFixed(2);
    container.appendChild(el);
  }
}

function showToast(msg) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3000);
}

function switchTab(tabName) {
  document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));

  const targetPanel = document.getElementById("tab-" + tabName);
  if (targetPanel) targetPanel.classList.add("active");

  if (tabName === "draw") {
    const drawBtn = document.querySelectorAll(".tab-btn")[0];
    if (drawBtn) drawBtn.classList.add("active");
  } else if (tabName === "reveal") {
    const revealBtn = document.getElementById("revealTabBtn");
    if (revealBtn) revealBtn.classList.add("active");
  }
}

async function parseJsonResponse(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Unexpected response (${res.status}) from server.`);
  }
}

async function fetchParticipants() {
  try {
    const res = await fetch("/api/participants");
    const data = await parseJsonResponse(res);
    if (!res.ok) throw new Error(data.error || "Failed to load participants");
    participants = data.participants || [];
    renderParticipants();
  } catch (err) {
    showToast(err.message || "Could not load participants.");
  }
}

function renderParticipants() {
  const list = document.getElementById("participantList");
  if (!list) return;

  if (participants.length === 0) {
    list.innerHTML = `<p style="color:var(--muted); text-align:center;">No participants added yet. Add at least 3 people to draw names.</p>`;
    return;
  }

  list.innerHTML = participants
    .map((p) => {
      const statusText = p.hasWish
        ? "Secret wishlist saved (hidden until draw reveal)"
        : "No secret wishlist added yet";
      return `
        <div class="participant-item">
          <div class="participant-info">
            <strong>${escapeHtml(p.name)} ${p.budget ? `(${escapeHtml(p.budget)})` : ""}</strong>
            <span>${escapeHtml(statusText)}</span>
          </div>
          <button class="remove-btn" title="Remove" onclick="removeParticipant('${escapeHtml(p.id)}')">✕</button>
        </div>
      `;
    })
    .join("");
}

async function addParticipant() {
  try {
    const nameInput = document.getElementById("pName");
    const wishInput = document.getElementById("pWish");
    const budgetInput = document.getElementById("pBudget");
    const name = nameInput.value.trim();

    if (!name) {
      showToast("Please enter a participant name.");
      return;
    }

    const res = await fetch("/api/participants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        budget: budgetInput.value.trim(),
        wish: wishInput.value.trim()
      })
    });

    const data = await parseJsonResponse(res);
    if (!res.ok) throw new Error(data.error || "Could not add participant");

    nameInput.value = "";
    wishInput.value = "";
    await fetchParticipants();
    showToast("Added to shared list!");
  } catch (err) {
    showToast(err.message || "Error adding participant.");
  }
}

async function removeParticipant(id) {
  try {
    const res = await fetch(`/api/participants?id=${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
    const data = await parseJsonResponse(res);
    if (!res.ok) throw new Error(data.error || "Could not remove participant");
    await fetchParticipants();
    showToast("Participant removed.");
  } catch (err) {
    showToast(err.message || "Error removing participant.");
  }
}

async function generateDraw() {
  try {
    if (participants.length < 3) {
      showToast("Add at least 3 participants for a Secret Santa draw!");
      return;
    }

    const res = await fetch("/api/draw", { method: "POST" });
    const data = await parseJsonResponse(res);
    if (!res.ok) throw new Error(data.error || "Draw failed");

    const linksContainer = document.getElementById("linksContainer");
    linksContainer.innerHTML = (data.links || [])
      .map(
        (item) => `
          <div class="link-card">
            <div>
              <strong>Link for ${escapeHtml(item.giverName)}</strong>
              <div style="font-size:0.8rem; color:var(--muted);">Click copy and send privately to ${escapeHtml(item.giverName)}</div>
            </div>
            <button class="btn btn-green" onclick="copyText('${escapeHtml(item.url)}')">Copy Secret Link</button>
          </div>
        `
      )
      .join("");

    document.getElementById("linksOutput").style.display = "block";
    showToast("Secret Santa matches saved to database!");
  } catch (err) {
    showToast(err.message || "Error generating draw.");
  }
}

function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => showToast("Link copied to clipboard!"))
        .catch(() => prompt("Copy this link:", text));
    } else {
      prompt("Copy this link:", text);
    }
  } catch {
    prompt("Copy this link:", text);
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function checkRevealToken() {
  try {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) return;

    const revealTabBtn = document.getElementById("revealTabBtn");
    if (revealTabBtn) revealTabBtn.style.display = "inline-block";
    switchTab("reveal");

    const container = document.getElementById("revealContent");
    if (!container) return;
    container.innerHTML = `<p style="color:var(--muted);">Loading your secret match...</p>`;

    const res = await fetch(`/api/reveal?token=${encodeURIComponent(token)}`);
    const data = await parseJsonResponse(res);
    if (!res.ok) throw new Error(data.error || "Invalid link");

    container.innerHTML = `
      <h2>Hello, ${escapeHtml(data.giver)}!</h2>
      <p style="color:var(--muted);">Your Secret Santa assignment is ready. Tap the envelope below to reveal who you are gifting to.</p>
      <div class="gift-envelope hidden-state" id="envelope" onclick="revealMatch()">
        <div style="font-size:2.5rem; margin-bottom:0.5rem;">🎁</div>
        <strong>Tap to Open Your Secret Santa Match</strong>
      </div>
      <div id="revealedDetails" style="display:none;">
        <div class="gift-envelope">
          <div style="font-size:0.95rem; text-transform:uppercase; letter-spacing:0.08em;">You are Secret Santa for</div>
          <div class="recipient-name">${escapeHtml(data.receiver)}</div>
          ${data.budget ? `<div style="font-size:0.9rem; color:#fde68a;">Suggested Budget: ${escapeHtml(data.budget)}</div>` : ""}
          <div class="wishlist-box">
            <strong>Secret Wishlist &amp; Gift Hints:</strong><br/>
            ${escapeHtml(data.wish || "No specific wishlist provided — surprise them!")}
          </div>
        </div>
        <button class="btn btn-secondary" onclick="switchTab('draw')">Go to Draw Organizer</button>
      </div>
    `;
  } catch (err) {
    const container = document.getElementById("revealContent");
    if (container) {
      container.innerHTML = `<p style="color:#f87171;">${escapeHtml(err.message || "Could not load match.")}</p>`;
    }
  }
}

function revealMatch() {
  const envelope = document.getElementById("envelope");
  const details = document.getElementById("revealedDetails");
  if (envelope) envelope.style.display = "none";
  if (details) details.style.display = "block";
}

window.addEventListener("unhandledrejection", (event) => {
  event.preventDefault();
  showToast(event.reason?.message || "Something went wrong.");
});

initSnow();
fetchParticipants();
checkRevealToken();