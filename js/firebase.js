import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, doc, getDoc, getDocs, collection, onSnapshot, setDoc, serverTimestamp, query, where, collectionGroup } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig, USERS } from "./config.js";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

export function getDeviceId() {
  let id = localStorage.getItem("device_id");
  if (!id) {
    id = "dev_" + Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
    localStorage.setItem("device_id", id);
  }
  return id;
}

export function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}

export async function isStudentTaken(code, deviceId) {
  try {
    const snap = await getDoc(doc(db, "devices", code));
    if (!snap.exists()) return false; 
    return snap.data().deviceId !== deviceId; 
  } catch (e) {
    console.error("Ошибка проверки устройства:", e);
    return false;
  }
}

export async function bindStudentToDevice(code, deviceId) {
  await setDoc(doc(db, "devices", code), { deviceId, boundAt: serverTimestamp() });
}

export async function checkAdminCode(code) {
  try {
    const snap = await getDoc(doc(db, "users", code));
    if (snap.exists() && snap.data().role === "admin") return { code, ...snap.data() };
    if (USERS[code] && USERS[code].role === "admin") return { code, ...USERS[code] };
    return null;
  } catch (e) {
    console.error("Ошибка проверки кода:", e);
    return null;
  }
}

export async function saveStatus(dateStr, code, userData, statuses) {
  await setDoc(doc(db, "attendance", dateStr, "marks", code), {
    statuses: statuses,
    name: userData.name,
    idx: userData.idx,
    updatedAt: serverTimestamp()
  }, { merge: true });
}

export function subscribeToMarks(dateStr, callback) {
  const col = collection(db, "attendance", dateStr, "marks");
  return onSnapshot(col, (snap) => {
    const marks = {};
    snap.forEach(d => marks[d.id] = d.data());
    callback(marks);
  }, (err) => {
    console.error("Ошибка чтения табеля:", err);
  });
}

export async function getScheduleFromDB() {
  try {
    const snap = await getDoc(doc(db, "settings", "schedule"));
    return snap.exists() ? snap.data().week : null;
  } catch (e) {
    console.error("Ошибка загрузки расписания:", e);
    return null;
  }
}

export async function saveScheduleToDB(scheduleData) {
  await setDoc(doc(db, "settings", "schedule"), { week: scheduleData });
}

// ОПТИМИЗИРОВАННЫЙ ЗАПРОС ДЛЯ КАЛЕНДАРЯ (Загружает данные за месяц за 1 раз)
export async function fetchMonthAttendance(year, month) {
  const firstDay = dateKey(new Date(year, month, 1));
  const lastDay = dateKey(new Date(year, month + 1, 0));
  
  // Создаем строки вида "2026-12-01" и "2026-12-31"
  const result = {};
  
  try {
    // Запрашиваем всю коллекцию attendance, где ID документа (дата) попадает в диапазон
    const q = query(
      collection(db, "attendance"),
      where("__name__", ">=", firstDay),
      where("__name__", "<=", lastDay)
    );
    
    const snap = await getDocs(q);
    
    for (const dateDoc of snap.docs) {
      const dateStr = dateDoc.id;
      // Для каждой даты загружаем подколлекцию marks
      const marksSnap = await getDocs(collection(db, "attendance", dateStr, "marks"));
      const marks = {};
      marksSnap.forEach(d => marks[d.id] = d.data());
      if (Object.keys(marks).length > 0) {
        result[dateStr] = marks;
      }
    }
  } catch(e) {
    console.error("Ошибка загрузки календаря:", e);
  }
  
  return result;
}