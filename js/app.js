import { USERS, PAIRS, SCHEDULE, STATUS_LABEL, STATUS_CLASS } from "./config.js";
import { checkUserCode, saveStatus, subscribeToMarks, getScheduleFromDB, saveScheduleToDB } from "./firebase.js";

let current = null; 
let marksCache = {}; 
let unsub = null; 
let currentSchedule = { ...SCHEDULE }; 

function toast(t) {
  const el = document.getElementById("toast");
  el.textContent = t; el.classList.add("show");
  clearTimeout(el._id); el._id = setTimeout(() => el.classList.remove("show"), 2000);
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

function renderSchedule() {
  document.querySelector("#scheduleTable tbody").innerHTML = PAIRS.map(p => `
    <tr><th>${p.n}<span class="time">${p.time}</span></th>
    ${currentSchedule[p.n].map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("");
}

function drawAttendance() {
  const box = document.getElementById("attendanceList");
  box.classList.remove("muted");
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

  box.querySelectorAll("select[data-code]").forEach(sel => {
    sel.addEventListener("change", async () => {
      const code = sel.dataset.code;
      const status = sel.value;
      if (current.role === "student" && current.code !== code) { toast("Только свой статус"); return; }
      try {
        await saveStatus(code, USERS[code], status);
        toast("Сохранено");
      } catch (e) { console.error(e); toast("Ошибка сохранения"); }
    });
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  const dbSchedule = await getScheduleFromDB();
  if (dbSchedule) currentSchedule = dbSchedule;
  renderSchedule();
  
  unsub = subscribeToMarks(marks => {
    marksCache = marks;
    drawAttendance();
  });
});

// === ЛОГИКА ИНТЕРФЕЙСА ===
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
  
  if (u.role === "admin") {
    document.getElementById("editScheduleBtn").classList.remove("hidden");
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
  document.getElementById("editScheduleBtn").classList.add("hidden");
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
  } catch (e) { console.error(e); msg.textContent = "Ошибка сохранения"; }
};

// === РЕДАКТОР РАСПИСАНИЯ ===
window.openScheduleEditor = function() {
  const form = document.getElementById("scheduleEditForm");
  form.innerHTML = PAIRS.map(p => `
    <div style="margin-bottom:16px">
      <strong>Пара ${p.n} (${p.time})</strong>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-top:6px">
        ${["Пн","Вт","Ср","Чт","Пт","Сб"].map((day, i) => `
          <div>
            <div class="muted" style="font-size:11px;margin-bottom:2px">${day}</div>
            <input type="text" data-pair="${p.n}" data-day="${i}" value="${esc(currentSchedule[p.n][i])}" style="font-size:12px;padding:6px;width:100%">
          </div>
        `).join("")}
      </div>
    </div>
  `).join("");
  document.getElementById("scheduleModal").classList.remove("hidden");
};

window.closeScheduleEditor = function() {
  document.getElementById("scheduleModal").classList.add("hidden");
};

window.saveSchedule = async function() {
  const newSchedule = { ...currentSchedule };
  document.querySelectorAll("#scheduleEditForm input").forEach(inp => {
    const pair = inp.dataset.pair;
    const day = inp.dataset.day;
    if (!newSchedule[pair]) newSchedule[pair] = [];
    newSchedule[pair][day] = inp.value.trim() || "—";
  });
  
  try {
    await saveScheduleToDB(newSchedule);
    currentSchedule = newSchedule;
    renderSchedule();
    closeScheduleEditor();
    toast("Расписание обновлено");
  } catch (e) {
    console.error(e);
    toast("Ошибка сохранения расписания");
  }
};