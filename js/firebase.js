import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, doc, getDoc, collection, getDocs, setDoc, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig, USERS } from "./config.js";

// Инициализация Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// Получить ключ сегодняшнего дня (YYYY-MM-DD)
export function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

// Проверка кода при входе (ищем в Firestore, если нет - смотрим в config.js)
export async function checkUserCode(code) {
  try {
    const snap = await getDoc(doc(db, "users", code));
    if (snap.exists()) {
      return { code, ...snap.data() };
    }
    // Резервный вариант: если в базе пусто, но есть в config.js
    if (USERS[code]) return { code, ...USERS[code] };
    return null;
  } catch (e) {
    console.error("Ошибка проверки кода:", e);
    return null;
  }
}

// Сохранить статус
export async function saveStatus(code, userData, status) {
  await setDoc(doc(db, "attendance", todayKey(), "marks", code), {
    status,
    name: userData.name,
    idx: userData.idx,
    updatedAt: serverTimestamp()
  }, { merge: true });
}

// Подписка на изменения табеля (Real-time)
export function subscribeToMarks(callback) {
  const col = collection(db, "attendance", todayKey(), "marks");
  return onSnapshot(col, (snap) => {
    const marks = {};
    snap.forEach(d => marks[d.id] = d.data());
    callback(marks);
  }, (err) => {
    console.error("Ошибка чтения табеля:", err);
  });
}