// One place to connect to Firebase. On localhost this uses the local emulators,
// so development and tests never touch real patient data.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-app.js";
import * as fs from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";

// These values identify the project and are public by design. Access is controlled by firestore.rules.
const firebaseConfig = {
    apiKey: "AIzaSyCcentsIM6s8559lCI8_xhO95RinVyIET4",
    authDomain: "faiz-web-1eb70.firebaseapp.com",
    projectId: "faiz-web-1eb70",
    storageBucket: "faiz-web-1eb70.firebasestorage.app",
    messagingSenderId: "695567261713",
    appId: "1:695567261713:web:75cb2556e1a985d2bbd1b0",
    measurementId: "G-R0JPRD4SS8"
};

export const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
export const app = initializeApp(isLocal ? { ...firebaseConfig, projectId: "demo-elite-nursing" } : firebaseConfig);
export const db = fs.getFirestore(app);
if (isLocal) fs.connectFirestoreEmulator(db, "127.0.0.1", 8080);
export { fs };
