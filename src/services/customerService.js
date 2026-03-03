import { collection, query, where, getDocs, addDoc, updateDoc, doc, serverTimestamp, getDoc, limit, increment } from 'firebase/firestore';
import { db } from '../lib/firebase';

const COLLECTION_NAME = 'customers';

export const customerService = {
    /**
     * Search for a customer by phone number.
     */
    async findByPhone(phone, companyId) {
        if (!phone) return null;
        try {
            let q = query(collection(db, COLLECTION_NAME), where('phone', '==', phone), limit(1));
            if (companyId) {
                q = query(collection(db, COLLECTION_NAME), where('phone', '==', phone), where('companyId', '==', companyId), limit(1));
            }
            const querySnapshot = await getDocs(q);
            if (!querySnapshot.empty) {
                const docSnap = querySnapshot.docs[0];
                return { id: docSnap.id, ...docSnap.data() };
            }
            return null;
        } catch (error) {
            console.error("Error finding customer:", error);
            return null;
        }
    },

    /**
     * Search customers by phone prefix (for autocomplete).
     * Fetches all customers for the company and filters client-side.
     */
    async searchByPhone(phonePrefix, companyId) {
        if (!phonePrefix || phonePrefix.length < 3 || !companyId) return [];
        try {
            const q = query(
                collection(db, COLLECTION_NAME),
                where('companyId', '==', companyId)
            );
            const snapshot = await getDocs(q);
            const results = [];
            snapshot.forEach(doc => {
                const data = doc.data();
                if (data.phone && data.phone.includes(phonePrefix)) {
                    results.push({ id: doc.id, ...data });
                }
            });
            return results.slice(0, 8); // Max 8 suggestions
        } catch (error) {
            console.error("Error searching customers:", error);
            return [];
        }
    },

    /**
     * Create a new customer profile.
     */
    async create(data) {
        try {
            const docRef = await addDoc(collection(db, COLLECTION_NAME), {
                ...data,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                visitCount: 1,
                totalSpent: data.initialSpent || 0,
                lastExamDate: new Date(),
                boundReferrer: data.boundReferrer || null
            });
            return docRef.id;
        } catch (error) {
            console.error("Error creating customer:", error);
            throw error; // Throw so NewOrder.jsx knows it failed
        }
    },

    /**
     * Update an existing customer profile.
     */
    async update(id, updates) {
        try {
            const customerRef = doc(db, COLLECTION_NAME, id);
            await updateDoc(customerRef, {
                ...updates,
                updatedAt: serverTimestamp()
            });
        } catch (error) {
            console.error("Error updating customer:", error);
            // Don't throw
        }
    },

    /**
     * Record a new visit/order for a customer.
     */
    async recordVisit(customerId, orderTotal) {
        try {
            const customerRef = doc(db, COLLECTION_NAME, customerId);
            await updateDoc(customerRef, {
                visitCount: increment(1),
                totalSpent: increment(orderTotal),
                lastExamDate: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
        } catch (error) {
            console.error("Error recording customer visit:", error);
            // Don't throw - non-critical
        }
    }
};
