import { USERS, PAIRS, SCHEDULE, SUBJECTS, TEACHERS, ROOMS } from "./config.js";
import { getDeviceId, isStudentTaken, bindStudentToDevice, checkAdminCode, saveStatus, subscribeToMarks, getScheduleFromDB, saveScheduleToDB, fetchMonthAttendance, dateKey } from "./firebase.js";

let current = null; 
let marksCache = {}; 
let unsub = null; 
let currentSchedule = { ...SCHEDULE }; 
const deviceId = getDeviceId();
let selectedDate = dateKey(); 

const STATUS_LABEL = { nb: "НБ", excused: "Уваж." };
const STATUS_COLOR = { nb: "var(--bad)", excused: "var(--warn)" };

function toast(t) {
  const el = document.getElementById("toast");
  el.textContent = t; el.classList.add("show");
  clearTimeout(el._id); el._id = setTimeout(() => el.classList.remove("show"), 2000);
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

// --- Рендер расписания ---
function renderSchedule() {
  document.querySelector("#scheduleTable tbody").innerHTML = PAIRS.map(p => `
    <tr><th>${p.n}<span class="time">${p.time}</span></th>
    ${currentSchedule[p.n].map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("");
}

// --- Рендер табеля ---
function drawAttendance() {
  const box = document.getElementById("attendanceList");
  box.classList.remove("muted");
  const sortedUsers = Object.entries(USERS).sort((a, b) => a[1].idx - b[1].idx);

  box.innerHTML = sortedUsers.map(([code, u]) => {
    const m = marksCache[code];
    const sts = m?.statuses || {};
    
    let statusHtml = '<span class="status-pill s-present">Все пары</span>';
    if (Object.keys(sts).length > 0) {
      statusHtml = Object.entries(sts).map(([pair, type]) => 
        `<span class="status-pill" style="background:${STATUS_COLOR[type]}22;color:${STATUS_COLOR[type]};margin-right:4px">${pair} п: ${STATUS_LABEL[type]}</span>`
      ).join("");
    }

    const canEdit = current && ((current.role === "student" && current.code === code) || current.role === "admin");
    const control = canEdit
      ? `<button class="btn-ghost" style="padding:4px 8px;font-size:12px" onclick="editStatuses('${code}')">✏️</button>`
      : statusHtml;
      
    return `<div class="att-row"><div class="att-name">${u.idx}. ${esc(u.name)}</div>${control}</div>`;
  }).join("");
}

// --- Блок «Мой табель» ---
function renderMyStatuses() {
  const list = document.getElementById("myAbsentCheckboxes");
  if (!current || current.role !== "student") return;
  
  const m = marksCache[current.code];
  const sts = m?.statuses || {};
  
  list.innerHTML = PAIRS.map(p => {
    const currentSt = sts[p.n] || "present";
    return `
      <div style="margin-bottom:8px; display:flex; align-items:center; gap:10px; font-size:13px;">
        <span style="width:60px">${p.n} пара</span>
        <select class="pair-status-select" data-pair="${p.n}" style="padding:4px;min-height:30px;flex:1">
          <option value="present" ${currentSt === 'present' ? 'selected' : ''}>Присутствовал</option>
          <option value="nb" ${currentSt === 'nb' ? 'selected' : ''}>НБ (Не был)</option>
          <option value="excused" ${currentSt === 'excused' ? 'selected' : ''}>Уваж.</option>
        </select>
      </div>
    `;
  }).join("");
}

// --- Инициализация ---
document.addEventListener("DOMContentLoaded", async () => {
  const sel = document.getElementById("studentSelect");
  const sortedUsers = Object.entries(USERS).sort((a, b) => a[1].idx - b[1].idx);
  sel.innerHTML = '<option value="">-- Выберите свою фамилию --</option>' + sortedUsers.map(([code, u]) => `<option value="${code}">${u.idx}. ${u.name}</option>`).join("");

  document.getElementById("datePicker").value = selectedDate;

  const savedUserCode = localStorage.getItem("logged_user_code");
  if (savedUserCode && USERS[savedUserCode]) {
    current = { code: savedUserCode, ...USERS[savedUserCode] };
    showUserPanel();
  } else {
    document.getElementById("loginScreen").classList.remove("hidden");
  }

  const dbSchedule = await getScheduleFromDB();
  if (dbSchedule) currentSchedule = dbSchedule;
  renderSchedule();
  
  loadAttendanceForDate(selectedDate);
});

function loadAttendanceForDate(dateStr) {
  if (unsub) unsub();
  unsub = subscribeToMarks(dateStr, marks => {
    marksCache = marks;
    drawAttendance();
    if (current && current.role === "student") renderMyStatuses();
  });
}

function showUserPanel() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("userCard").classList.remove("hidden");
  document.getElementById("whoami").textContent = current.name;
  document.getElementById("roleBadge").textContent = current.role === "admin" ? "админ" : "студент";
  
  if (current.role === "student") {
    document.getElementById("myStatusBlock").classList.remove("hidden");
    renderMyStatuses();
  } else {
    document.getElementById("logoutBtn").classList.remove("hidden");
    document.getElementById("editScheduleBtn").classList.remove("hidden");
  }
  drawAttendance();
}

// --- Вход ---
window.loginStudent = async function() {
  const code = document.getElementById("studentSelect").value;
  const msg = document.getElementById("loginMsg");
  if (!code) { msg.textContent = "Выберите себя из списка"; return; }
  msg.textContent = "Проверяем устройство...";
  
  try {
    if (await isStudentTaken(code, deviceId)) {
      msg.textContent = "Этот аккаунт уже привязан к другому устройству.";
      return;
    }
    await bindStudentToDevice(code, deviceId);
    localStorage.setItem("logged_user_code", code);
    current = { code, ...USERS[code] };
    msg.textContent = "";
    showUserPanel();
    toast("Вход выполнен");
  } catch (e) {
    msg.textContent = "Ошибка сети.";
  }
};

window.loginAdmin = async function() {
  const code = document.getElementById("codeInput").value.trim().toUpperCase();
  const msg = document.getElementById("loginMsg");
  if (code.length !== 4) { msg.textContent = "Код из 4 символов"; return; }
  msg.textContent = "Проверяем...";
  const u = await checkAdminCode(code);
  if (!u) { msg.textContent = "Неверный код или нет прав"; return; }
  current = { code, ...u };
  localStorage.setItem("logged_user_code", code); 
  msg.textContent = "";
  showUserPanel();
  toast("Вход выполнен");
};

window.logout = function() {
  if (current.role !== "admin") return;
  localStorage.removeItem("logged_user_code");
  current = null;
  document.getElementById("userCard").classList.add("hidden");
  document.getElementById("loginScreen").classList.remove("hidden");
  document.getElementById("codeInput").value = "";
  document.getElementById("loginMsg").textContent = "";
  document.getElementById("myStatusBlock").classList.add("hidden");
  document.getElementById("editScheduleBtn").classList.add("hidden");
  document.getElementById("logoutBtn").classList.add("hidden");
  drawAttendance();
};

window.changeDate = function(newDate) {
  selectedDate = newDate;
  loadAttendanceForDate(selectedDate);
  toast("Табель за " + newDate);
};

// --- Сохранение статусов ---
window.saveMyStatus = async function() {
  if (!current || current.role !== "student") return;
  const msg = document.getElementById("myStatusMsg");
  
  const statuses = {};
  document.querySelectorAll(".pair-status-select").forEach(sel => {
    const pair = sel.dataset.pair;
    const val = sel.value;
    if (val !== "present") statuses[pair] = val;
  });
  
  try {
    await saveStatus(selectedDate, current.code, current, statuses);
    msg.textContent = "Сохранено";
    toast("Отметки сохранены");
  } catch (e) { msg.textContent = "Ошибка сохранения"; }
};

window.editStatuses = async function(code) {
  const m = marksCache[code];
  const sts = m?.statuses || {};
  
  let text = "Введите статусы пар (например: 1=нб, 3=уваж). Пусто = все был.\nДоступные статусы: нб, уваж.\n\n";
  PAIRS.forEach(p => {
    text += `${p.n} пара: ${sts[p.n] || "был"}\n`;
  });
  
  const input = prompt(text);
  if (input === null) return;
  
  const newSts = {};
  const matches = input.match(/(\d)\s*=\s*(нб|уваж)/gi);
  if (matches) {
    matches.forEach(match => {
      const [pair, type] = match.replace(/\s/g, "").split("=");
      newSts[pair] = type.toLowerCase() === "нб" ? "nb" : "excused";
    });
  }
  
  try {
    const user = USERS[code] || { name: "Неизвестный", idx: 99 };
    await saveStatus(selectedDate, code, user, newSts);
    toast("Сохранено");
  } catch (e) { toast("Ошибка"); }
};

// --- Конструктор расписания ---
window.openScheduleEditor = function() {
  const form = document.getElementById("scheduleEditForm");
  
  const makeSelect = (options, selectedStr, cls, dp, dd) => {
    return `
      <select class="${cls}" data-pair="${dp}" data-day="${dd}" style="padding:4px;font-size:11px;width:100%; margin-bottom:2px;">
        <option value="—">—</option>
        ${options.map(o => `<option value="${o}" ${selectedStr.includes(o) ? 'selected' : ''}>${o}</option>`).join("")}
      </select>
    `;
  };

  form.innerHTML = PAIRS.map(p => `
    <div style="margin-bottom:16px; background:var(--card2); padding:10px; border-radius:8px;">
      <strong style="display:block; margin-bottom:8px;">Пара ${p.n} (${p.time})</strong>
      <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:10px;">
        ${["Пн","Вт","Ср","Чт","Пт","Сб"].map((day, i) => `
          <div style="border-bottom:1px solid var(--line); padding-bottom:8px;">
            <div class="muted" style="font-size:11px; margin-bottom:4px">${day}</div>
            <div style="display:flex; flex-direction:column; gap:4px;">
              ${makeSelect(SUBJECTS, currentSchedule[p.n][i], "sel-subj", p.n, i)}
              ${makeSelect(TEACHERS, currentSchedule[p.n][i], "sel-teach", p.n, i)}
              ${makeSelect(ROOMS, currentSchedule[p.n][i], "sel-room", p.n, i)}
            </div>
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
  
  PAIRS.forEach(p => {
    newSchedule[p.n] = ["—","—","—","—","—","—"];
    for (let day = 0; day < 6; day++) {
      const subj = document.querySelector(`.sel-subj[data-pair="${p.n}"][data-day="${day}"]`).value;
      const teach = document.querySelector(`.sel-teach[data-pair="${p.n}"][data-day="${day}"]`).value;
      const room = document.querySelector(`.sel-room[data-pair="${p.n}"][data-day="${day}"]`).value;
      
      if (subj === "—" && teach === "—" && room === "—") {
        newSchedule[p.n][day] = "—";
      } else {
        const parts = [];
        if (subj !== "—") parts.push(subj);
        if (teach !== "—") parts.push(`(${teach})`);
        if (room !== "—") parts.push(`— ${room}`);
        newSchedule[p.n][day] = parts.join(" ");
      }
    }
  });
  
  try {
    await saveScheduleToDB(newSchedule);
    currentSchedule = newSchedule;
    renderSchedule();
    closeScheduleEditor();
    toast("Расписание обновлено");
  } catch (e) { toast("Ошибка"); }
};

// --- Календарь ---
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
  const title = new Date(calYear, calMonth).toLocaleString('ru', { month: 'long', year: 'numeric' });
  document.getElementById("calendarTitle").textContent = title;
  document.getElementById("calendarDays").innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:20px">Загрузка...</div>';
  
  try {
    // Загружаем данные за месяц за 1 запрос (ускорено)
    calData = await fetchMonthAttendance(calYear, calMonth);
  } catch(e) { 
    console.error(e);
    calData = {}; 
  }
  
  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const startOffset = firstDay === 0 ? 6 : firstDay - 1;
  
  let html = "";
  for (let i = 0; i < startOffset; i++) html += '<div class="cal-day empty"></div>';
  
  const today = dateKey();
  
  for (let day = 1; day <= daysInMonth; day++) {
    const key = dateKey(new Date(calYear, calMonth, day));
    
    // Проверяем, есть ли хоть один статус НБ или Уваж в этот день
    const dayMarks = calData[key] || {};
    const hasAbsent = Object.values(dayMarks).some(m => m.statuses && Object.keys(m.statuses).length > 0);
    
    let cls = "cal-day";
    if (hasAbsent) cls += " has-absent";
    if (key === today) cls += " today";
    if (key === selectedDate) cls += " selected";
    
    html += `<div class="${cls}" onclick="selectCalDay('${key}', this)">${day}</div>`;
  }
  
  document.getElementById("calendarDays").innerHTML = html;
}

window.selectCalDay = function(dateKeyStr, element) {
  selectedDate = dateKeyStr;
  document.getElementById("datePicker").value = dateKeyStr;
  loadAttendanceForDate(selectedDate);
  
  // Выделяем выбранный день визуально
  document.querySelectorAll(".cal-day").forEach(d => d.classList.remove("selected"));
  if (element) element.classList.add("selected");

  // Показываем подробный список
  const details = document.getElementById("calendarDayDetails");
  const list = document.getElementById("detailsList");
  
  document.getElementById("detailsDate").textContent = "Посещаемость за " + dateKeyStr;
  details.classList.remove("hidden");
  
  const dayData = calData[dateKeyStr];
  if (!dayData || Object.keys(dayData).length === 0) {
    list.innerHTML = '<div class="muted">Нет отметок за этот день.</div>';
    return;
  }
  
  // Формируем список: кто и что пропустил
  let html = "";
  let hasAnyAbsence = false;
  
  Object.entries(dayData).forEach(([code, m]) => {
    const u = USERS[code] || { name: "Неизвестный", idx: 99 };
    const sts = m.statuses || {};
    const absentPairs = Object.keys(sts);
    
    if (absentPairs.length > 0) {
      hasAnyAbsence = true;
      const detailsText = absentPairs.map(p => `${p} пара (${STATUS_LABEL[sts[p]]})`).join(", ");
      
      html += `
        <div class="detail-row">
          <div>
            <div>${u.idx}. ${esc(u.name)}</div>
            <div class="detail-subject" style="color:${STATUS_COLOR[sts[absentPairs[0]]] || 'var(--muted)'}">
              Пропустил: ${detailsText}
            </div>
          </div>
        </div>
      `;
    }
  });
  
  if (!hasAnyAbsence) {
    list.innerHTML = '<div class="muted">В этот день все присутствовали (или еще нет отметок).</div>';
  } else {
    list.innerHTML = html;
  }
};