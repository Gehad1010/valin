import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore";
import fs from 'fs';

// Read firebase config (simplified approach)
const srcStr = fs.readFileSync('src/lib/firebase.js', 'utf8');
const configMatch = srcStr.match(/const firebaseConfig = ({[\s\S]*?});/);
if (!configMatch) {
    console.error("Could not parse config");
    process.exit(1);
}

// Quick hack to parse JS object string -> JSON
let configStr = configMatch[1]
    .replace(/import\.meta\.env\.(VITE_FIREBASE_[_A_Z0-9]+)/g, "process.env.$1")
    .replace(/apiKey|authDomain|projectId|storageBucket|messagingSenderId|appId/g, m => `"${m}"`);

// We'll just read from .env.local if present
const envStr = fs.readFileSync('.env.local', 'utf8');
envStr.split('\n').forEach(line => {
    if (line.trim() && !line.startsWith('#')) {
        const [k, v] = line.split('=');
        process.env[k] = v.trim();
    }
});

// Since node doesn't natively eval the string safely with process substitutions without eval,
// let's do poor man's eval
const finalConfig = eval(`(${configStr})`);

const app = initializeApp(finalConfig);
const db = getFirestore(app);

async function check() {
    // We need to know a company ID, let's just get the first order and grab its company ID
    const { collection, getDocs } = await import("firebase/firestore");
    const ordersSnap = await getDocs(collection(db, 'orders'));
    if (ordersSnap.empty) {
        console.log("No orders");
        process.exit(0);
    }
    const order = ordersSnap.docs[0].data();
    console.log("Order trackingToken:", order.trackingToken);

    const companyId = order.companyId;
    if (!companyId) {
        console.log("No company ID on order");
        process.exit(0);
    }

    const compRef = doc(db, 'companies', companyId);
    const compSnap = await getDoc(compRef);
    if (compSnap.exists()) {
        console.log("Company customerTracking config:", compSnap.data().customerTracking);
    } else {
        console.log("Company not found");
    }
    process.exit(0);
}

check();
