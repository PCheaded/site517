import { USERS, PAIRS, SCHEDULE, STATUS_LABEL, STATUS_CLASS } from "./config.js";
import { checkUserCode, saveStatus, subscribeToMarks } from "./firebase.js";

let current = null; // Данные вошедшего пользователя
let marksCache = {}; // Кэш статусов
let unsub = null; // Отписка от базы

// Утилиты
function toast(t) {
  const el = document.getElementById("toast");
  el.textContent = t; el.classList.add("show");
  clearTimeout(el._id); el._id = setTimeout(() => el.classList.remove("show"), 2000);
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

// Отрисовка расписания
function renderSchedule() {
  document.querySelector("#scheduleTable tbody").innerHTML = PAIRS.map(p => `
    <tr><th>${p.n}<span class="time">${p.time}</span></th>
    ${SCHEDULE[p.n].map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("");
}

// Отрисовка табеля
function drawAttendance() {
  const box = document.getElementById("attendanceList");
  box.classList.remove("muted");
  
  // Берем список либо из Firestore (если там есть), либо из config.js
  const userList = Object.keys(USERS).length ? USERS : {};
  const sortedUsers = Object.entries(userList).sort((a, b) => a[1].idx - b[1].idx);

  box.innerHTML = sortedUsers.map(([code, u]) => {
    const m = marksCache[code];
    const st = m?.status || null;
    const label = st ? STATUS_LABEL[st] : "Не отмечен";
    const cls = st ? STATUS_CLASS[st] : "s-none";
    
    const canEdit = current && ((current.role === "student" && current.code === code) || current.role === "admin");
    
    const control = canEdit
      ? `<select data-code="${code}">${Object.entries(STATUS_LABEL).map(([v, l]) =>
          `<option value="${v}" ${v === st ? "selected" : ""}>${l}</option>`).join("")}</select>`
      : `<span class="status-pill ${cls}">${label}</span>`;
      
    return `<div class="att-row"><div class="att-name">${u.idx}. ${esc(u.name)}</div>${control}</div>`;
  }).join("");

  // Обработчики для выпадающих списков
  box.querySelectorAll("select[data-code]").forEach(sel => {
    sel.addEventListener("change", async () => {
      const code = sel.dataset.code;
      const status = sel.value;
      
      if (current.role === "student" && current.code !== code) {
        toast("Только свой статус"); return;
      }
      try {
        await saveStatus(code, USERS[code], status);
        toast("Сохранено");
      } catch (e) {
        console.error(e); toast("Ошибка сохранения");
      }
    });
  });
}

// Запуск при загрузке
document.addEventListener("DOMContentLoaded", () => {
  renderSchedule();
  
  // Подписка на обновления в базе
  unsub = subscribeToMarks(marks => {
    marksCache = marks;
    drawAttendance();
  });
});

// Глобальные функции для кнопок в HTML
window.login = async function() {
  const code = document.getElementById("codeInput").value.trim().toUpperCase();
  const msg = document.getElementById("loginMsg");
  if (code.length !== 4) { msg.textContent = "Код из 4 символов"; return; }
  
  msg.textContent = "Проверяем...";
  const u = await checkUserCode(code);
  
  if (!u) { msg.textContent = "Неверный код"; return; }
  
  current = { code, ...u };
  msg.textContent = "";
  
  document.getElementById("loginCard").classList.add("hidden");
  document.getElementById("userCard").classList.remove("hidden");
  document.getElementById("whoami").textContent = u.name;
  document.getElementById("roleBadge").textContent = u.role === "admin" ? "админ" : "студент";
  
  if (u.role === "student") {
    document.getElementById("myStatusBlock").classList.remove("hidden");
    const m = marksCache[code];
    if (m) document.getElementById("myStatus").value = m.status || "present";
  }
  drawAttendance();
};

window.logout = function() {
  current = null;
  document.getElementById("userCard").classList.add("hidden");
  document.getElementById("loginCard").classList.remove("hidden");
  document.getElementById("codeInput").value = "";
  document.getElementById("loginMsg").textContent = "";
  document.getElementById("myStatusBlock").classList.add("hidden");
  drawAttendance();
};

window.saveMyStatus = async function() {
  if (!current || current.role !== "student") return;
  const status = document.getElementById("myStatus").value;
  const msg = document.getElementById("myStatusMsg");
  try {
    await saveStatus(current.code, current, status);
    msg.textContent = "Сохранено: " + STATUS_LABEL[status];
    toast("Отметка сохранена");
  } catch (e) {
    console.error(e); msg.textContent = "Ошибка сохранения";
  }
};

window.loadMarks = function() {
  toast("Данные обновляются автоматически");
};