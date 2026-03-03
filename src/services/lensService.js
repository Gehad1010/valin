import { db } from '../lib/firebase';
import {
    collection, addDoc, getDocs, query, where,
    doc, getDoc, updateDoc, deleteDoc, setDoc,
    serverTimestamp
} from 'firebase/firestore';
import lensCategories from '../data/lensData';

const COLLECTION = 'lensCategories';

export const lensService = {
    /**
     * Seed Firestore with initial lens data from lensData.js.
     * Only seeds if the collection is empty for this company.
     */
    seedIfEmpty: async (companyId) => {
        try {
            const q = query(
                collection(db, COLLECTION),
                where('companyId', '==', companyId)
            );
            const snap = await getDocs(q);
            if (!snap.empty) {
                console.log('[LensService] Data already exists, skipping seed.');
                return false;
            }

            console.log('[LensService] Seeding lens data...');
            for (const cat of lensCategories) {
                await addDoc(collection(db, COLLECTION), {
                    ...cat,
                    companyId,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                });
            }
            console.log('[LensService] Seed complete ✅');
            return true;
        } catch (err) {
            console.error('[LensService] Seed error:', err);
            throw err;
        }
    },

    /**
     * Get all lens categories for a company
     */
    getAll: async (companyId) => {
        try {
            const q = query(
                collection(db, COLLECTION),
                where('companyId', '==', companyId)
            );
            const snap = await getDocs(q);
            const results = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            // Sort by sortOrder
            results.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
            return results;
        } catch (err) {
            console.error('[LensService] getAll error:', err);
            throw err;
        }
    },

    /**
     * Get categories matching a specific SPH value
     */
    getBySpH: async (companyId, sphValue) => {
        const all = await lensService.getAll(companyId);
        const absSph = Math.abs(parseFloat(sphValue) || 0);

        return all.filter(cat => {
            const min = Math.abs(cat.sphMin || 0);
            const max = Math.abs(cat.sphMax || 0);
            const lo = Math.min(min, max);
            const hi = Math.max(min, max);
            return absSph >= lo && absSph <= hi;
        });
    },

    /**
     * Add a new category
     */
    addCategory: async (companyId, categoryData) => {
        try {
            const docRef = await addDoc(collection(db, COLLECTION), {
                ...categoryData,
                companyId,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
            return { id: docRef.id, ...categoryData };
        } catch (err) {
            console.error('[LensService] addCategory error:', err);
            throw err;
        }
    },

    /**
     * Update an existing category
     */
    updateCategory: async (categoryId, data) => {
        try {
            const docRef = doc(db, COLLECTION, categoryId);
            await updateDoc(docRef, {
                ...data,
                updatedAt: serverTimestamp()
            });
            return true;
        } catch (err) {
            console.error('[LensService] updateCategory error:', err);
            throw err;
        }
    },

    /**
     * Delete a category
     */
    deleteCategory: async (categoryId) => {
        try {
            await deleteDoc(doc(db, COLLECTION, categoryId));
            return true;
        } catch (err) {
            console.error('[LensService] deleteCategory error:', err);
            throw err;
        }
    },

    /**
     * Suggest the best category based on SPH power
     */
    suggestCategory: (sphValue) => {
        const absSph = Math.abs(parseFloat(sphValue) || 0);
        if (absSph >= 6.0) return 'مضغوطة 1.67';
        if (absSph >= 4.0) return 'مضغوطة 1.6';
        return null; // Standard range — all basic categories apply
    }
};
