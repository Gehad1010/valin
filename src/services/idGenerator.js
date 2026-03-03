import { db } from '../lib/firebase';
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';

/**
 * Race a promise against a timeout.
 * Returns the promise result if it resolves within ms, otherwise rejects.
 */
const withTimeout = (promise, ms) =>
    Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), ms))
    ]);

/**
 * Generates a sequential ID based on a prefix and year/month.
 * Format: YYMM + Sequence (e.g., 26020001 for Feb 2026)
 * Offline: Uses YYMM-timestamp fallback (will be unique, just not perfectly sequential)
 * @param {string} companyId - The company context
 * @param {string} type - 'order' or 'customer'
 */
export const generateId = async (companyId, type) => {
    const now = new Date();
    const year = now.getFullYear().toString().slice(-2); // 26
    const month = (now.getMonth() + 1).toString().padStart(2, '0'); // 02
    const prefix = `${year}${month}`;

    // If offline, skip transaction entirely and use timestamp fallback
    if (!navigator.onLine) {
        return `${prefix}-${Date.now().toString().slice(-6)}`;
    }

    const counterRef = doc(db, 'counters', `${companyId}_${type}`);

    try {
        // Wrap transaction in a 5-second timeout to prevent indefinite hanging
        const newId = await withTimeout(
            runTransaction(db, async (transaction) => {
                const counterDoc = await transaction.get(counterRef);

                let currentSeq = 0;
                let lastPrefix = '';

                if (counterDoc.exists()) {
                    const data = counterDoc.data();
                    currentSeq = data.seq || 0;
                    lastPrefix = data.prefix || '';
                }

                // Reset sequence if month changed
                if (lastPrefix !== prefix) {
                    currentSeq = 0;
                }

                const nextSeq = currentSeq + 1;
                const sequenceStr = nextSeq.toString().padStart(4, '0'); // 0001
                const finalId = `${prefix}${sequenceStr}`;

                transaction.set(counterRef, {
                    seq: nextSeq,
                    prefix: prefix,
                    updatedAt: serverTimestamp(),
                    companyId: companyId
                });

                return finalId;
            }),
            5000 // 5 second timeout
        );

        return newId;
    } catch (error) {
        console.warn(`ID generation fell back to timestamp for ${type}:`, error.message);
        // Fallback to timestamp if transaction fails or times out
        return `${prefix}-${Date.now().toString().slice(-6)}`;
    }
};
