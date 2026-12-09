import { USERS, PAIRS, SCHEDULE } from "./config.js";
import { checkUserCode, saveStatus, subscribeToMarks, getScheduleFromDB, saveScheduleToDB, fetchMonthAttendance, todayKey } from "./firebase.js";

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
    const absent = m?.absent || [];
    
    let statusText = "Все пары";
    let cls = "s-present";
    if (absent.length > 0) {
      statusText = `Пропуск: ${absent.join(", ")} пара`;
      cls = "s-absent";
    }

    const canEdit = current && ((current.role === "student" && current.code === code) || current.role === "admin");
    
    const control = canEdit
      ? `<button class="btn-ghost" style="padding:4px 8px;font-size:12px" onclick="editAbsent('${code}')">Изменить</button>`
      : `<span class="status-pill ${cls}">${statusText}</span>`;
      
    return `<div class="att-row"><div class="att-name">${u.idx}. ${esc(u.name)}</div>${control}</div>`;
  }).join("");
}

function renderMyAbsentCheckboxes() {
  const box = document.getElementById("myAbsentCheckboxes");
  if (!current) return;
  
  const m = marksCache[current.code];
  const absent = m?.absent || [];
  
  box.innerHTML = PAIRS.map(p => `
    <label class="absent-check">
      <input type="checkbox" value="${p.n}" ${absent.includes(p.n) ? "checked" : ""}>
      ${p.n} пара
    </label>
  `).join("");
}

document.addEventListener("DOMContentLoaded", async () => {
  const dbSchedule = await getScheduleFromDB();
  if (dbSchedule) currentSchedule = dbSchedule;
  renderSchedule();
  
  unsub = subscribeToMarks(marks => {
    marksCache = marks;
    drawAttendance();
    if (current && current.role === "student") renderMyAbsentCheckboxes();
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
    renderMyAbsentCheckboxes();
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
  const msg = document.getElementById("myStatusMsg");
  
  const absentPairs = [];
  document.querySelectorAll("#myAbsentCheckboxes input:checked").forEach(inp => {
    absentPairs.push(Number(inp.value));
  });
  
  try {
    await saveStatus(current.code, current, absentPairs);
    msg.textContent = "Сохранено";
    toast("Отметки сохранены");
  } catch (e) { console.error(e); msg.textContent = "Ошибка сохранения"; }
};

window.editAbsent = async function(code) {
  const m = marksCache[code];
  const absent = m?.absent || [];
  
  const input = prompt(`Введите номера пропущенных пар через запятую (например: 1, 3)\nОставьте пустым, если пропусков нет.`);
  if (input === null) return;
  
  const arr = input.split(",")
    .map(s => Number(s.trim()))
    .filter(n => !isNaN(n) && n >= 1 && n <= 6);
    
  try {
    const user = USERS[code] || { name: "Неизвестный", idx: 99 };
    await saveStatus(code, user, arr);
    toast("Сохранено");
  } catch (e) { console.error(e); toast("Ошибка сохранения"); }
};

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
  } catch (e) { console.error(e); toast("Ошибка сохранения расписания"); }
};

// === КАЛЕНДАРЬ ===
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();
let calData = {};

window.openCalendar = async function() {
  document.getElementById("calendarModal").classList.remove("hidden");
  document.getElementById("calendarDayDetails").classList.add("hidden");
  await loadCalendarMonth();
};

window.closeCalendar = function() {
  document.getElementById("calendarModal").classList.add("hidden");
};

async function loadCalendarMonth() {
  document.getElementById("calendarTitle").textContent = 
    new Date(calYear, calMonth).toLocaleString('ru', { month: 'long', year: 'numeric' });
    
  document.getElementById("calendarDays").innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:20px">Загрузка...</div>';
  
  calData = await fetchMonthAttendance(calYear, calMonth);
  
  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const startOffset = firstDay === 0 ? 6 : firstDay - 1;
  
  let html = "";
  for (let i = 0; i < startOffset; i++) html += '<div class="cal-day empty"></div>';
  
  const today = todayKey();
  
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(calYear, calMonth, day);
    const key = todayKey(d);
    const hasAbsent = calData[key] && Object.values(calData[key]).some(m => (m.absent || []).length > 0);
    
    let cls = "cal-day";
    if (hasAbsent) cls += " has-absent";
    if (key === today) cls += " today";
    
    html += `<div class="${cls}" onclick="selectCalDay('${key}')">${day}</div>`;
  }
  
  document.getElementById("calendarDays").innerHTML = html;
}

window.selectCalDay = function(dateKey) {
  const details = document.getElementById("calendarDayDetails");
  const list = document.getElementById("detailsList");
  
  document.getElementById("detailsDate").textContent = dateKey;
  details.classList.remove("hidden");
  
  const dayData = calData[dateKey];
  if (!dayData || Object.keys(dayData).length === 0) {
    list.innerHTML = '<div class="muted">Нет отметок за этот день.</div>';
    return;
  }
  
  let html = "";
  Object.entries(dayData).forEach(([code, m]) => {
    const u = USERS[code] || { name: "Неизвестный", idx: 99 };
    const absent = m.absent || [];
    
    let text = "Все пары";
    if (absent.length > 0) {
      text = `Пропустил: ${absent.join(", ")} пара`;
    }
    
    html += `
      <div class="detail-row">
        <div>
          <div>${u.idx}. ${esc(u.name)}</div>
          <div class="detail-subject">${esc(text)}</div>
        </div>
      </div>
    `;
  });
  
  list.innerHTML = html;
};