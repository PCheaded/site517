export const firebaseConfig = {
  apiKey: "AIzaSyBNOzRwAAMmM63OjyfTTnQgm9g182DTwcw",
  authDomain: "group517-db049.firebaseapp.com",
  projectId: "group517-db049",
  storageBucket: "group517-db049.firebasestorage.app",
  messagingSenderId: "454079166845",
  appId: "1:454079166845:web:ffbe0c21a61653ed33f414",
  measurementId: "G-3JR5K122DT"
};

export const USERS = {
  "A7K2":{name:"Ахтямова Анастасия Евгеньевна",role:"student",idx:1},
  "B3M9":{name:"Бирюлина Олеся Евгеньевна",role:"student",idx:2},
  "C8P4":{name:"Бондяева Виктория Николаевна",role:"student",idx:3},
  "D2R7":{name:"Газизов Богдан Наильевич",role:"student",idx:4},
  "E5T1":{name:"Дементьева Наталья Александровна",role:"student",idx:5},
  "F9U6":{name:"Долгополова Снежана Александровна",role:"student",idx:6},
  "G4V3":{name:"Евдокимов Максим Андреевич",role:"student",idx:7},
  "H1W8":{name:"Жиртуева Виктория Андреевна",role:"student",idx:8},
  "J6X2":{name:"Захрутдинова Диана Юрьевна",role:"student",idx:9},
  "K3Y5":{name:"Ибрагимова Дарина Юрьевна",role:"student",idx:10},
  "L8Z9":{name:"Катрич Елизавета Александровна",role:"student",idx:11},
  "M2A4":{name:"Косенкова Анастасия Вячеславовна",role:"student",idx:12},
  "N7B1":{name:"Красотина Полина Денисовна",role:"student",idx:13},
  "P5C6":{name:"Ларюшина Надежда Александровна",role:"student",idx:14},
  "Q9D3":{name:"Любина Наталья Павловна",role:"student",idx:15},
  "R1E8":{name:"Марангоз Алиса Валерьевна",role:"student",idx:16},
  "S6F2":{name:"Михайленко Ирина Николаевна",role:"admin",idx:17},
  "T3G7":{name:"Новгородова Анастасия Александровна",role:"student",idx:18},
  "U8H5":{name:"Офицеров Елисей Андреевич",role:"student",idx:19},
  "V2J9":{name:"Павлова Анна Дмитриевна",role:"student",idx:20},
  "W7K4":{name:"Платонова Полина Максимовна",role:"student",idx:21},
  "X5L1":{name:"Рыжкова Тамара Георгиевна",role:"student",idx:22},
  "Y9M6":{name:"Салахова Евгения Ринатовна",role:"student",idx:23},
  "Z1N3":{name:"Сарварова Алина Рафаиловна",role:"student",idx:24},
  "A4P8":{name:"Тюкаева Кристина Владимировна",role:"admin",idx:25},
  "B6Q2":{name:"Федорова Олеся Вадимовна",role:"student",idx:26},
  "C2R7":{name:"Фролова Дарья Вячеславовна",role:"student",idx:27},
  "D8S5":{name:"Четвертакова Алена Радиковна",role:"student",idx:28},
  "E3T9":{name:"Юсупова Алина Антоновна",role:"student",idx:29}
};

// Списки для конструктора расписания
export const SUBJECTS = ["Экономика Организации", "ОФГ", "Основы бух. учета", "Ф-ра", "История", "Математика", "Иностранный язык", "Статистика", "ОЭТ", "БЖ", "ОБП"];
export const TEACHERS = ["Суханова", "Элекин", "Сема", "Михеев", "Ерышева", "Писцова", "Буслаева", "Пашкова", "Савушкина"];
export const ROOMS = ["спортзал", "403", "109", "105", "211", "306", "207", "406", "310", "301", "409", "209"];

export const PAIRS = [
  {n:1, time:"8:30–10:00"},{n:2, time:"10:20–11:50"},{n:3, time:"12:10–13:40"},
  {n:4, time:"14:10–15:40"},{n:5, time:"16:00–17:30"},{n:6, time:"17:40–19:10"}
];

// Изначально расписание пустое (заполняется через админку)
export const SCHEDULE = {
  1:["—","—","—","—","—","—"],
  2:["—","—","—","—","—","—"],
  3:["—","—","—","—","—","—"],
  4:["—","—","—","—","—","—"],
  5:["—","—","—","—","—","—"],
  6:["—","—","—","—","—","—"]
};