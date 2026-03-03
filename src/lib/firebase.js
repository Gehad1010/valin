// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";

// Your web app's Firebase configuration
export const firebaseConfig = {
    apiKey: "AIzaSyAcBL02NXPg2tXkRgz7ddHpYBgZvLGPwz4",
    authDomain: "valin-4c06b.firebaseapp.com",
    projectId: "valin-4c06b",
    storageBucket: "valin-4c06b.firebasestorage.app",
    messagingSenderId: "642418341129",
    appId: "1:642418341129:web:651a072db21325f6e10fd8",
    measurementId: "G-97BS7FXFQZ"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

// Firestore with offline persistence (IndexedDB + multi-tab support)
export const db = initializeFirestore(app, {
    localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager()
    })
}, "valin");

export const auth = getAuth(app);
export const storage = getStorage(app);

export default app;
