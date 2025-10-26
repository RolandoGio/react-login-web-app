// src/firebase.js
import { initializeApp, getApps } from "firebase/app";
import { getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence } from "firebase/auth";

// Configuración tomada de variables de entorno cuando existan
// (Create React App usa prefijo REACT_APP_)
const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY || "AIzaSyB6kWCxUHmcISw3ScGZ_YsAvzoDxVaqfV8",
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN || "rolo-222.firebaseapp.com",
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID || "rolo-222",
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET || "rolo-222.firebasestorage.app",
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID || "92040609513",
  appId: process.env.REACT_APP_FIREBASE_APP_ID || "1:92040609513:web:f3baf8949928a6ebb3fa78",
};

// Inicializa una sola vez
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

const auth = getAuth(app);
// Persistencia explícita en localStorage (por defecto suele estar activo, lo reforzamos)
setPersistence(auth, browserLocalPersistence).catch(() => {
  // Ignora si el ambiente no permite persistencia (e.g., navegación privada estricta)
});
const googleProvider = new GoogleAuthProvider();

export { auth, googleProvider };
