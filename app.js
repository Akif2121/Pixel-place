// ============================================================
//  BİZİM R/PLACE - Ana uygulama
//  Mobil + PC + Admin paneli destekli
// ============================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getDatabase, ref, onValue, onChildAdded, onChildRemoved,
  set, remove, push, query, limitToLast, get
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

import { firebaseConfig } from "./firebase-config.js";
import { ADMIN_CONFIG }   from "./admin-config.js";

// ---- AYARLAR ----
const CANVAS_SIZE = 64;
const COLORS = [
  "#FFFFFF", "#E4E4E4", "#888888", "#222222",
  "#FFA7D1", "#E50000", "#E59500", "#A06A42",
  "#E5D900", "#94E044", "#02BE01", "#00D3DD",
  "#0083C7", "#0000EA", "#CF6EE4", "#820080"
];

// ---- Firebase ----
const app = initializeApp(firebaseConfig);
const db  = getDatabase(app);
const pixelsRef   = ref(db, "pixels");
const messagesRef = ref(db, "messages");
const settingsRef = ref(db, "settings"); // { chatOpen: true/false }

// ---- HTML elementleri ----
const canvas       = document.getElementById("canvas");
const ctx          = canvas.getContext("2d");
const wrapper      = document.getElementById("canvas-wrapper");
const palette      = document.getElementById("palette");
const statusEl     = document.getElementById("status");
const coordsEl     = document.getElementById("coords");
const messagesEl   = document.getElementById("messages");
const chatForm     = document.getElementById("chat-form");
const nickInput    = document.getElementById("nickname");
const chatInput    = document.getElementById("chat-input");
const chatBanner   = document.getElementById("chat-closed-banner");
const chatSubmit   = chatForm.querySelector("button[type='submit']");

// ---- Durum ----
let selectedColor = COLORS[5];
let scale         = 10;
let offsetX       = 0;
let offsetY       = 0;
let isPanning     = false;
let panStart      = { x: 0, y: 0 };
let didPan        = false;
let pointerStartXY = null;
const TAP_THRESHOLD = 8;

let activePointers = new Map();
let pinchStartDist = 0;
let pinchStartScale = 1;
let pinchStartCenter = { x: 0, y: 0 };
let pinchStartOffset = { x: 0, y: 0 };

let isAdmin    = false;
let chatIsOpen = true;       // Chat açık mı? (admin kapatabiliyor)
let messageCache = {};       // {key: {nick, text, t}} — admin için

// Admin butonun adını dinamik olarak ayarla
const adminBtn = document.getElementById("admin-btn");
adminBtn.textContent = ADMIN_CONFIG.buttonLabel;

// Tuvali başta beyaz yap
ctx.fillStyle = "#FFFFFF";
ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

// ---- Renk paleti ----
COLORS.forEach((color) => {
  const btn = document.createElement("button");
  btn.className = "color-btn";
  btn.style.background = color;
  if (color === selectedColor) btn.classList.add("selected");
  btn.addEventListener("click", () => {
    document.querySelectorAll(".color-btn").forEach(b => b.classList.remove("selected"));
    btn.classList.add("selected");
    selectedColor = color;
  });
  palette.appendChild(btn);
});

// ---- Tuval transform ----
function applyTransform() {
  canvas.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
}
function centerCanvas() {
  const rect = wrapper.getBoundingClientRect();
  scale   = Math.min(rect.width, rect.height) / CANVAS_SIZE * 0.9;
  offsetX = (rect.width  - CANVAS_SIZE * scale) / 2;
  offsetY = (rect.height - CANVAS_SIZE * scale) / 2;
  applyTransform();
}
window.addEventListener("resize", centerCanvas);
setTimeout(centerCanvas, 50);

// Zoom butonları
function zoomAtCenter(factor) {
  const rect = wrapper.getBoundingClientRect();
  const cx = rect.width / 2;
  const cy = rect.height / 2;
  offsetX = cx - (cx - offsetX) * factor;
  offsetY = cy - (cy - offsetY) * factor;
  scale *= factor;
  applyTransform();
}
document.getElementById("zoom-in").onclick    = () => zoomAtCenter(1.25);
document.getElementById("zoom-out").onclick   = () => zoomAtCenter(1 / 1.25);
document.getElementById("reset-view").onclick = centerCanvas;

// Mouse tekerleği
wrapper.addEventListener("wheel", (e) => {
  e.preventDefault();
  const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
  const rect = wrapper.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  offsetX = mx - (mx - offsetX) * factor;
  offsetY = my - (my - offsetY) * factor;
  scale *= factor;
  applyTransform();
}, { passive: false });

// ---- Pointer Events ----
wrapper.addEventListener("pointerdown", (e) => {
  wrapper.setPointerCapture(e.pointerId);
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (activePointers.size === 1) {
    pointerStartXY = { x: e.clientX, y: e.clientY };
    didPan = false;
    if (e.pointerType === "mouse" && (e.button === 2 || e.button === 1)) {
      isPanning = true;
      panStart = { x: e.clientX - offsetX, y: e.clientY - offsetY };
    }
  } else if (activePointers.size === 2) {
    const pts = [...activePointers.values()];
    pinchStartDist  = distance(pts[0], pts[1]);
    pinchStartScale = scale;
    pinchStartCenter = midpoint(pts[0], pts[1]);
    pinchStartOffset = { x: offsetX, y: offsetY };
    isPanning = false;
    didPan = true;
  }
});

wrapper.addEventListener("pointermove", (e) => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  const { x, y } = screenToPixel(e.clientX, e.clientY);
  if (x >= 0 && x < CANVAS_SIZE && y >= 0 && y < CANVAS_SIZE) {
    coordsEl.textContent = `x: ${x}, y: ${y}`;
  }

  if (activePointers.size === 2) {
    const pts = [...activePointers.values()];
    const newDist = distance(pts[0], pts[1]);
    const newCenter = midpoint(pts[0], pts[1]);
    const factor = newDist / pinchStartDist;
    const rect = wrapper.getBoundingClientRect();
    const cx = pinchStartCenter.x - rect.left;
    const cy = pinchStartCenter.y - rect.top;
    scale = pinchStartScale * factor;
    offsetX = cx - (cx - pinchStartOffset.x) * factor + (newCenter.x - pinchStartCenter.x);
    offsetY = cy - (cy - pinchStartOffset.y) * factor + (newCenter.y - pinchStartCenter.y);
    applyTransform();
    didPan = true;
  } else if (activePointers.size === 1 && pointerStartXY) {
    const dx = e.clientX - pointerStartXY.x;
    const dy = e.clientY - pointerStartXY.y;
    const dist = Math.hypot(dx, dy);
    if (!isPanning && dist > TAP_THRESHOLD) {
      isPanning = true;
      panStart = { x: pointerStartXY.x - offsetX, y: pointerStartXY.y - offsetY };
    }
    if (isPanning) {
      offsetX = e.clientX - panStart.x;
      offsetY = e.clientY - panStart.y;
      didPan = true;
      applyTransform();
    }
  }
});

function endPointer(e) {
  const wasOnePointer = activePointers.size === 1;
  activePointers.delete(e.pointerId);
  if (wasOnePointer && !didPan) {
    const { x, y } = screenToPixel(e.clientX, e.clientY);
    if (x >= 0 && y >= 0 && x < CANVAS_SIZE && y < CANVAS_SIZE) {
      paintPixel(x, y, selectedColor);
    }
  }
  if (activePointers.size === 0) {
    isPanning = false;
    pointerStartXY = null;
  }
}
wrapper.addEventListener("pointerup", endPointer);
wrapper.addEventListener("pointercancel", endPointer);
wrapper.addEventListener("contextmenu", (e) => e.preventDefault());

function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function midpoint(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

function screenToPixel(clientX, clientY) {
  const rect = wrapper.getBoundingClientRect();
  const x = Math.floor((clientX - rect.left - offsetX) / scale);
  const y = Math.floor((clientY - rect.top  - offsetY) / scale);
  return { x, y };
}

function paintPixel(x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
  set(ref(db, `pixels/${x}_${y}`), { color, t: Date.now() });
}

// ---- Firebase: pikseller ----
onValue(pixelsRef, (snapshot) => {
  const data = snapshot.val() || {};
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  for (const key in data) {
    const [x, y] = key.split("_").map(Number);
    ctx.fillStyle = data[key].color;
    ctx.fillRect(x, y, 1, 1);
  }
  statusEl.textContent = "🟢 Bağlı";
  statusEl.className = "online";
  // İstatistikleri güncelle
  document.getElementById("stat-pixels").textContent = Object.keys(data).length;
});

window.addEventListener("offline", () => {
  statusEl.textContent = "🔴 Bağlantı yok";
  statusEl.className = "offline";
});

// ---- Settings (chat açık/kapalı) ----
onValue(settingsRef, (snapshot) => {
  const data = snapshot.val() || {};
  chatIsOpen = data.chatOpen !== false; // default true
  updateChatUI();
});

function updateChatUI() {
  // Admin değilse ve chat kapalıysa input'ları kilitle
  if (!chatIsOpen && !isAdmin) {
    chatBanner.hidden = false;
    chatInput.disabled = true;
    chatSubmit.disabled = true;
    chatInput.placeholder = "Sohbet kapalı";
  } else {
    chatBanner.hidden = chatIsOpen;
    if (!chatIsOpen && isAdmin) {
      chatBanner.hidden = false;
      chatBanner.textContent = "🔒 Sohbet kapalı (admin olarak yazabilirsin)";
    } else {
      chatBanner.textContent = "🔒 Sohbet şu anda kapalı";
    }
    chatInput.disabled = false;
    chatSubmit.disabled = false;
    chatInput.placeholder = "Mesaj yaz...";
  }
}

// ---- Chat ----
chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!chatIsOpen && !isAdmin) return;
  const nick = nickInput.value.trim() || "Anonim";
  const text = chatInput.value.trim();
  if (!text) return;
  push(messagesRef, { nick, text, t: Date.now() });
  chatInput.value = "";
  localStorage.setItem("nick", nick);
});
nickInput.value = localStorage.getItem("nick") || "";

// Mesajları DOM'da göstermek
const messageElements = {}; // key -> div

const recentMessages = query(messagesRef, limitToLast(50));
onChildAdded(recentMessages, (snapshot) => {
  const key = snapshot.key;
  const msg = snapshot.val();
  messageCache[key] = msg;

  const div = document.createElement("div");
  div.className = "message";
  div.dataset.key = key;
  const nickSpan = document.createElement("span");
  nickSpan.className = "nick";
  nickSpan.textContent = msg.nick + ": ";
  div.appendChild(nickSpan);
  div.append(msg.text);
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  messageElements[key] = div;

  // Admin paneli açıksa onu da güncelle
  if (isAdmin) refreshAdminMessages();
  updateMessageStat();
});

// Mesaj silindiğinde DOM'dan da sil
onChildRemoved(messagesRef, (snapshot) => {
  const key = snapshot.key;
  delete messageCache[key];
  if (messageElements[key]) {
    messageElements[key].remove();
    delete messageElements[key];
  }
  if (isAdmin) refreshAdminMessages();
  updateMessageStat();
});

function updateMessageStat() {
  document.getElementById("stat-messages").textContent = Object.keys(messageCache).length;
}

// ---- Mobil chat toggle ----
const chatToggle = document.getElementById("chat-toggle");
const chatArea   = document.getElementById("chat-area");
chatToggle.addEventListener("click", () => {
  chatArea.classList.toggle("open");
  chatToggle.textContent = chatArea.classList.contains("open") ? "✖ Kapat" : "💬 Sohbet";
});

// ============================================================
//  ADMIN PANELİ
// ============================================================

const adminModal    = document.getElementById("admin-modal");
const adminPanel    = document.getElementById("admin-panel");
const adminPassword = document.getElementById("admin-password");
const adminError    = document.getElementById("admin-error");

// Admin butonuna tıkla
adminBtn.addEventListener("click", () => {
  if (isAdmin) {
    // Zaten girişli, direkt paneli aç
    openAdminPanel();
  } else {
    // Şifre sor
    adminModal.hidden = false;
    adminError.hidden = true;
    adminPassword.value = "";
    setTimeout(() => adminPassword.focus(), 100);
  }
});

document.getElementById("admin-cancel").addEventListener("click", () => {
  adminModal.hidden = true;
});

function tryLogin() {
  if (adminPassword.value === ADMIN_CONFIG.password) {
    isAdmin = true;
    adminBtn.classList.add("is-admin");
    adminBtn.textContent = "⚙️ " + ADMIN_CONFIG.buttonLabel;
    adminModal.hidden = true;
    openAdminPanel();
    updateChatUI();
  } else {
    adminError.hidden = false;
    adminPassword.value = "";
  }
}

document.getElementById("admin-login").addEventListener("click", tryLogin);
adminPassword.addEventListener("keydown", (e) => {
  if (e.key === "Enter") tryLogin();
});

// Admin panel aç
function openAdminPanel() {
  adminPanel.hidden = false;
  refreshAdminMessages();
  refreshStats();
}
document.getElementById("admin-close").addEventListener("click", () => {
  adminPanel.hidden = true;
});

// Modal dışına tıklayınca kapat
[adminModal, adminPanel].forEach(modal => {
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.hidden = true;
  });
});

// ---- Admin: İstatistikler ----
async function refreshStats() {
  // Pikseller
  const pixSnap = await get(pixelsRef);
  const pixCount = pixSnap.exists() ? Object.keys(pixSnap.val()).length : 0;
  document.getElementById("stat-pixels").textContent = pixCount;

  // Mesajlar
  document.getElementById("stat-messages").textContent = Object.keys(messageCache).length;

  // Aktif kullanıcılar (mesaj atan unique nick sayısı)
  const nicks = new Set();
  Object.values(messageCache).forEach(m => nicks.add(m.nick));
  document.getElementById("stat-users").textContent = nicks.size;
}

// ---- Admin: Mesaj listesi ----
function refreshAdminMessages() {
  const container = document.getElementById("admin-messages");
  container.innerHTML = "";
  const entries = Object.entries(messageCache).sort((a, b) => b[1].t - a[1].t);

  if (entries.length === 0) {
    container.innerHTML = "<p class='hint'>Henüz mesaj yok.</p>";
    return;
  }

  entries.forEach(([key, msg]) => {
    const div = document.createElement("div");
    div.className = "admin-msg";
    const text = document.createElement("div");
    text.className = "text";
    const nick = document.createElement("span");
    nick.className = "nick";
    nick.textContent = msg.nick + ": ";
    text.appendChild(nick);
    text.append(msg.text);
    const delBtn = document.createElement("button");
    delBtn.textContent = "🗑️";
    delBtn.title = "Bu mesajı sil";
    delBtn.addEventListener("click", () => {
      remove(ref(db, `messages/${key}`));
    });
    div.appendChild(text);
    div.appendChild(delBtn);
    container.appendChild(div);
  });

  refreshStats();
}

// ---- Admin: Tüm sohbeti sil ----
document.getElementById("clear-chat").addEventListener("click", () => {
  if (confirm("TÜM sohbet mesajları silinecek. Emin misin?")) {
    remove(messagesRef);
  }
});

// ---- Admin: Tuvali temizle ----
document.getElementById("clear-canvas").addEventListener("click", () => {
  if (confirm("Tuval tamamen beyaza dönecek. Emin misin?")) {
    remove(pixelsRef);
  }
});

// ---- Admin: Her şeyi sil ----
document.getElementById("clear-all").addEventListener("click", () => {
  if (confirm("⚠️ HER ŞEY silinecek (tuval + chat). Bu işlem geri alınamaz! Emin misin?")) {
    if (confirm("Gerçekten emin misin? Son şans.")) {
      remove(pixelsRef);
      remove(messagesRef);
    }
  }
});

// ---- Admin: Chat aç/kapa ----
document.getElementById("toggle-chat").addEventListener("click", async () => {
  const newValue = !chatIsOpen;
  await set(ref(db, "settings/chatOpen"), newValue);
  alert(newValue ? "Sohbet AÇILDI ✅" : "Sohbet KAPATILDI 🔒");
});

// ---- Admin: Kullanıcının mesajlarını sil ----
document.getElementById("ban-user").addEventListener("click", async () => {
  const nick = document.getElementById("ban-nick").value.trim();
  if (!nick) {
    alert("Nick gir!");
    return;
  }
  if (!confirm(`"${nick}" adlı kullanıcının TÜM mesajları silinecek. Emin misin?`)) return;

  // Tüm mesajları çek, eşleşenleri sil
  const snap = await get(messagesRef);
  if (!snap.exists()) return;
  let count = 0;
  const promises = [];
  snap.forEach(child => {
    if (child.val().nick === nick) {
      promises.push(remove(ref(db, `messages/${child.key}`)));
      count++;
    }
  });
  await Promise.all(promises);
  alert(`${count} mesaj silindi.`);
  document.getElementById("ban-nick").value = "";
});
