import { db, storage } from '../lib/firebase';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import imageCompression from 'browser-image-compression';
import {
    collection,
    addDoc,
    getDocs,
    query,
    where,
    doc,
    getDoc,
    updateDoc,
    serverTimestamp,
    orderBy,
    limit
} from 'firebase/firestore';

// --- Database Service ---

// Generic ensure Company Context
// In a real app, this might pull from a global Auth Context or State
// For now, we pass companyId explicitly to ensure data integrity

export const dbService = {
    // Create a document in a collection
    create: async (collectionName, data) => {
        try {
            // Ensure companyId is present (this should be enforced by the caller or context)
            if (!data.companyId) {
                console.warn("Creating document without companyId!", collectionName, data);
            }

            const docData = {
                ...data,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            };

            // Auto-generate a secure tracking token for new orders if not present
            if (collectionName === 'orders' && !docData.trackingToken) {
                docData.trackingToken = Math.random().toString(36).substring(2, 10); // 8-char random alphanumeric
            }

            const docRef = await addDoc(collection(db, collectionName), docData);
            return { id: docRef.id, ...docData };
        } catch (error) {
            console.error(`Error creating doc in ${collectionName}:`, error);
            throw error;
        }
    },

    // Get all documents for a specific company
    getAllByCompany: async (collectionName, companyId) => {
        try {
            const q = query(
                collection(db, collectionName),
                where("companyId", "==", companyId)
            );
            const querySnapshot = await getDocs(q);
            return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            console.error(`Error fetching ${collectionName}:`, error);
            throw error;
        }
    },

    // Get documents by specific field and company (e.g., Get Orders by Branch)
    getByField: async (collectionName, field, value, companyId) => {
        try {
            const q = query(
                collection(db, collectionName),
                where("companyId", "==", companyId),
                where(field, "==", value)
            );
            const querySnapshot = await getDocs(q);
            return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            console.error(`Error fetching ${collectionName} by ${field}:`, error);
            throw error;
        }
    },

    // Get order specifically by its public tracking token
    getOrderByTrackingToken: async (trackingToken) => {
        try {
            const q = query(
                collection(db, 'orders'),
                where("trackingToken", "==", trackingToken),
                limit(1)
            );
            const querySnapshot = await getDocs(q);
            if (!querySnapshot.empty) {
                const doc = querySnapshot.docs[0];
                return { id: doc.id, ...doc.data() };
            }
            return null;
        } catch (error) {
            console.error(`Error fetching order by tracking token:`, error);
            throw error;
        }
    },

    update: async (collectionName, docId, data) => {
        try {
            const docRef = doc(db, collectionName, docId);
            await updateDoc(docRef, {
                ...data,
                updatedAt: serverTimestamp()
            });
            return true;
        } catch (error) {
            console.error(`Error updating ${collectionName}/${docId}:`, error);
            throw error;
        }
    },

    // Get recent documents (e.g., Last 5 orders)
    getRecent: async (collectionName, companyId, limitCount = 5) => {
        try {
            const q = query(
                collection(db, collectionName),
                where("companyId", "==", companyId),
                orderBy("createdAt", "desc"),
                limit(limitCount)
            );
            const querySnapshot = await getDocs(q);
            return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            console.error(`Error fetching recent ${collectionName}:`, error);
            // Fallback: If index is missing, just get all and slice (for dev)
            return (await dbService.getAllByCompany(collectionName, companyId)).slice(0, limitCount);
        }
    },

    // Method to handle compressed image upload to Firebase Storage
    uploadOrderImage: async (file, orderId, uploaderName = 'Staff') => {
        try {
            // Compress image to save storage and bandwidth
            const options = {
                maxSizeMB: 0.5, // 500 KB limit
                maxWidthOrHeight: 1280,
                useWebWorker: true
            };

            const compressedFile = await imageCompression(file, options);
            console.log(`Original: ${(file.size / 1024 / 1024).toFixed(2)} MB -> Compressed: ${(compressedFile.size / 1024 / 1024).toFixed(2)} MB`);

            // Generate unique filename
            const fileName = `${Date.now()}_${compressedFile.name.replace(/[^a-zA-Z0-9.]/g, '') || 'image.jpg'}`;
            const storageRef = ref(storage, `orders/${orderId}/${fileName}`);

            // Upload compressed file
            const uploadTask = uploadBytesResumable(storageRef, compressedFile);

            return new Promise((resolve, reject) => {
                uploadTask.on(
                    'state_changed',
                    (snapshot) => {
                        // Can be used later for progress bar if needed
                        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                    },
                    (error) => {
                        console.error('Upload failed:', error);
                        reject(error);
                    },
                    async () => {
                        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                        resolve({
                            url: downloadURL,
                            uploadedAt: new Date(),
                            uploaderName: uploaderName,
                            fileName: fileName
                        });
                    }
                );
            });
        } catch (error) {
            console.error('Image compression or upload error:', error);
            throw error;
        }
    }
};
