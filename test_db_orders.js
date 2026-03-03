import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, orderBy, limit, doc, getDoc } from "firebase/firestore";

const firebaseConfig = {
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function check() {
    console.log("Fetching last 2 orders...");
    const q = query(collection(db, "orders"), orderBy("orderDate", "desc"), limit(2));
    const querySnapshot = await getDocs(q);

    for (const docSnap of querySnapshot.docs) {
        const data = docSnap.data();
        console.log(`\nOrder: ${data.orderId}`);
        console.log(`PrizmaData: ${JSON.stringify(data.prizmaData)}`);
        console.log(`CustomerID: ${data.customerId}`);

        if (data.customerId) {
            const custSnap = await getDoc(doc(db, "customers", data.customerId));
            if (custSnap.exists()) {
                console.log(`Customer Data (BoundReferrer): ${JSON.stringify(custSnap.data().boundReferrer)}`);
                console.log(`Customer Visit Count: ${custSnap.data().visitCount}`);
            }
        }
    }
}
check();
