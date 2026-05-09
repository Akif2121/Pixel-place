// ============================================================
//  BİZİM R/PLACE - Ana uygulama (Mobil + PC desteği)
//  Bu dosya: tuvali çizer, tıklamayı/dokunmayı dinler,
//  Firebase'e yazar, başkalarının çizimlerini canlı gösterir,
//  chat'i yönetir.
// ============================================================

// 1) Firebase'i (Google'ın bulut veritabanı) içe aktarıyoruz.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getDatabase, ref, onValue, onChildAdded, set, push, query, limitToLast
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

// 2) firebase-config.js içinde KENDİ Firebase ayarlarınız var.
import { firebaseConfig } from "./firebase-config.js";

// ---- AYARLAR ----
const CANVAS_SIZE = 64;
const COLORS = [
  "#FFFFFF", "#E4E4E4", "#888888", "#222222",
  "#FFA7D1", "#E50000", "#E59500", "#A06A42",
  "#E5D900", "#94E044", "#02BE01", "#00D3DD",
  "#0083C7", "#0000EA", "#CF6EE4", "#820080"
];

// ---- 3) Firebase'i başlat ----
const app = initializeApp(firebaseConfig);
const db  = getDatabase(app);
const pixelsRef   = ref(db, "pixels");
const messagesRef = ref(db, "messages");

// ---- 4) HTML elementlerini yakala ----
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

// ---- 5) Durum (state) ----
let selectedColor = COLORS[5]; // varsayılan kırmızı
let scale         = 10;
let offsetX       = 0;
let offsetY       = 0;

// Mouse/touch sürükleme ve zoom takibi
let isPanning     = false;
let panStart      = { x: 0, y: 0 };
let didPan        = false;       // piksel boyamayı engellemek için
let pointerStartXY = null;       // dokunmanın başladığı yer (tıklama mı sürükleme mi anlayalım)
const TAP_THRESHOLD = 8;         // 8 pikselden az hareket = "tap" sayılır

// İki parmak (pinch) zoom için
let activePointers = new Map();  // id -> {x, y}
let pinchStartDist = 0;
let pinchStartScale = 1;
let pinchStartCenter = { x: 0, y: 0 };
let pinchStartOffset = { x: 0, y: 0 };

// Tuvali başta beyaz yap
ctx.fillStyle = "#FFFFFF";
ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

// ---- 6) Renk paletini oluştur ----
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

// ---- 7) Tuvali yerleştir (zoom + pan) ----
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

// ---- 8) Zoom butonları ----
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

// ---- 9) Mouse tekerleği ile zoom (PC) ----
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

// ---- 10) Pointer Events: hem mouse hem touch için TEK sistem ----
//  Pointer Events tarayıcıda mouse, parmak ve kalemi
//  aynı API ile yönetir. Modern tüm tarayıcılarda var.

wrapper.addEventListener("pointerdown", (e) => {
  wrapper.setPointerCapture(e.pointerId);
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (activePointers.size === 1) {
    // Tek parmak / tek tık başladı
    pointerStartXY = { x: e.clientX, y: e.clientY };
    didPan = false;

    // Sağ tık veya orta tık = direkt pan modu (PC)
    if (e.pointerType === "mouse" && (e.button === 2 || e.button === 1)) {
      isPanning = true;
      panStart = { x: e.clientX - offsetX, y: e.clientY - offsetY };
    }
  } else if (activePointers.size === 2) {
    // İki parmak = pinch zoom başladı (mobil)
    const pts = [...activePointers.values()];
    pinchStartDist  = distance(pts[0], pts[1]);
    pinchStartScale = scale;
    pinchStartCenter = midpoint(pts[0], pts[1]);
    pinchStartOffset = { x: offsetX, y: offsetY };
    isPanning = false;
    didPan = true; // pinch sonrası boyama olmasın
  }
});

wrapper.addEventListener("pointermove", (e) => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  // Koordinat göstergesi (üstte)
  const { x, y } = screenToPixel(e.clientX, e.clientY);
  if (x >= 0 && x < CANVAS_SIZE && y >= 0 && y < CANVAS_SIZE) {
    coordsEl.textContent = `x: ${x}, y: ${y}`;
  }

  if (activePointers.size === 2) {
    // PINCH: iki parmakla zoom
    const pts = [...activePointers.values()];
    const newDist = distance(pts[0], pts[1]);
    const newCenter = midpoint(pts[0], pts[1]);
    const factor = newDist / pinchStartDist;

    const rect = wrapper.getBoundingClientRect();
    const cx = pinchStartCenter.x - rect.left;
    const cy = pinchStartCenter.y - rect.top;

    scale = pinchStartScale * factor;
    // Merkez noktayı sabit tut
    offsetX = cx - (cx - pinchStartOffset.x) * factor + (newCenter.x - pinchStartCenter.x);
    offsetY = cy - (cy - pinchStartOffset.y) * factor + (newCenter.y - pinchStartCenter.y);
    applyTransform();
    didPan = true;
  } else if (activePointers.size === 1 && pointerStartXY) {
    // Tek parmak hareket ediyor
    const dx = e.clientX - pointerStartXY.x;
    const dy = e.clientY - pointerStartXY.y;
    const dist = Math.hypot(dx, dy);

    // Eğer "biraz" hareket ettiyse pan'a geç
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
    // Bu bir TAP (boyama) idi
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

// Yardımcı fonksiyonlar
function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

// ---- 11) Ekran -> piksel koordinatı ----
function screenToPixel(clientX, clientY) {
  const rect = wrapper.getBoundingClientRect();
  const x = Math.floor((clientX - rect.left - offsetX) / scale);
  const y = Math.floor((clientY - rect.top  - offsetY) / scale);
  return { x, y };
}

// ---- 12) Piksel boya ----
function paintPixel(x, y, color) {
  // Önce kendi ekranımızda hemen göster
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
  // Sonra Firebase'e kaydet
  set(ref(db, `pixels/${x}_${y}`), {
    color,
    t: Date.now()
  });
}

// ---- 13) Firebase'den canlı dinle ----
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
});

window.addEventListener("offline", () => {
  statusEl.textContent = "🔴 Bağlantı yok";
  statusEl.className = "offline";
});

// ---- 14) Chat ----
chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const nick = nickInput.value.trim() || "Anonim";
  const text = chatInput.value.trim();
  if (!text) return;
  push(messagesRef, { nick, text, t: Date.now() });
  chatInput.value = "";
  localStorage.setItem("nick", nick);
});
nickInput.value = localStorage.getItem("nick") || "";

const recentMessages = query(messagesRef, limitToLast(50));
onChildAdded(recentMessages, (snapshot) => {
  const msg = snapshot.val();
  const div = document.createElement("div");
  div.className = "message";
  const nickSpan = document.createElement("span");
  nickSpan.className = "nick";
  nickSpan.textContent = msg.nick + ": ";
  div.appendChild(nickSpan);
  div.append(msg.text);
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
});

// ---- 15) Mobil chat aç/kapa ----
const chatToggle = document.getElementById("chat-toggle");
const chatArea   = document.getElementById("chat-area");
if (chatToggle) {
  chatToggle.addEventListener("click", () => {
    chatArea.classList.toggle("open");
    chatToggle.textContent = chatArea.classList.contains("open") ? "✖ Kapat" : "💬 Sohbet";
  });
}
