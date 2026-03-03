import { db } from '../lib/firebase';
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
    limit,
    increment,
    writeBatch
} from 'firebase/firestore';

export const labService = {
    // --- Lab Management ---

    // Create a new external lab
    createLab: async (labData) => {
        try {
            const labRef = await addDoc(collection(db, 'labs'), {
                ...labData,
                currentBalance: 0,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
            return { id: labRef.id, ...labData };
        } catch (error) {
            console.error("Error creating lab:", error);
            throw error;
        }
    },

    // Get all labs for a company
    getLabs: async (companyId) => {
        try {
            const q = query(
                collection(db, 'labs'),
                where("companyId", "==", companyId)
            );
            const snapshot = await getDocs(q);
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            console.error("Error fetching labs:", error);
            throw error;
        }
    },

    updateLab: async (labId, data) => {
        const labRef = doc(db, 'labs', labId);
        await updateDoc(labRef, {
            ...data,
            updatedAt: serverTimestamp()
        });
        return true;
    },

    // --- Accounting & Payments ---

    // Record a payment to a lab
    recordPayment: async (paymentData, userProfile) => {
        try {
            // 1. Create payment record
            const paymentRef = await addDoc(collection(db, 'labPayments'), {
                ...paymentData,
                companyId: userProfile.companyId,
                createdAt: serverTimestamp()
            });

            // 2. Decrease lab balance (negative increment)
            const labRef = doc(db, 'labs', paymentData.labId);
            await updateDoc(labRef, {
                currentBalance: increment(-paymentData.amount),
                updatedAt: serverTimestamp()
            });

            // 3. Automatically create an Expense record
            await addDoc(collection(db, 'expenses'), {
                amount: paymentData.amount,
                category: 'labs', // Should ensure this category exists or is handled
                description: `سداد للمعمل: ${paymentData.labName || 'معمل خارجي'}`,
                date: new Date().toISOString().split('T')[0],
                branchId: userProfile.branchId,
                companyId: userProfile.companyId,
                createdBy: userProfile.uid,
                createdByName: userProfile.name,
                createdAt: serverTimestamp(),
                source: 'lab_payment',
                labId: paymentData.labId,
                paymentId: paymentRef.id
            });

            return { id: paymentRef.id, ...paymentData };
        } catch (error) {
            console.error("Error recording lab payment:", error);
            throw error;
        }
    },

    // Record payments specifically tied to orders
    recordOrderPayments: async (labData, orderPayments, userProfile) => {
        // orderPayments format: [{ orderId: 'id', amountPaid: 100, currentPaid: 0, totalCost: 150 }]
        try {
            const batch = writeBatch(db);
            let totalAmount = 0;

            // 1. Process each order
            for (const item of orderPayments) {
                const amount = Number(item.amountPaid);
                if (amount <= 0) continue;

                totalAmount += amount;
                const newPaidAmount = (item.currentPaid || 0) + amount;
                const paymentStatus = newPaidAmount >= item.totalCost ? 'settled' : 'partial';

                const orderRef = doc(db, 'orders', item.orderId);
                batch.update(orderRef, {
                    'lab_details.paidAmount': newPaidAmount,
                    'lab_details.paymentStatus': paymentStatus
                });
            }

            if (totalAmount <= 0) return null;

            // 2. Create summarizing payment record
            const paymentRef = doc(collection(db, 'labPayments'));
            batch.set(paymentRef, {
                labId: labData.id,
                labName: labData.name,
                amount: totalAmount,
                notes: `سداد للطلبات: ${orderPayments.map(op => '#' + op.orderId.slice(-5)).join(', ')}`,
                date: new Date().toISOString().split('T')[0],
                companyId: userProfile.companyId,
                createdAt: serverTimestamp()
            });

            // 3. Update lab balance (reduce debt)
            const labRef = doc(db, 'labs', labData.id);
            batch.update(labRef, {
                currentBalance: increment(-totalAmount),
                updatedAt: serverTimestamp()
            });

            // 4. Create expense record
            const expenseRef = doc(collection(db, 'expenses'));
            batch.set(expenseRef, {
                amount: totalAmount,
                category: 'labs',
                description: `سداد طلبات معمل ${labData.name}`,
                date: new Date().toISOString().split('T')[0],
                branchId: userProfile.branchId,
                companyId: userProfile.companyId,
                createdBy: userProfile.uid,
                createdByName: userProfile.name,
                createdAt: serverTimestamp(),
                source: 'lab_payment',
                labId: labData.id,
                paymentId: paymentRef.id
            });

            await batch.commit();
            return { id: paymentRef.id, amount: totalAmount };
        } catch (error) {
            console.error("Error batching order payments:", error);
            throw error;
        }
    },

    // Get payment history for a lab
    getLabPayments: async (labId, companyId) => {
        let constraints = [where("labId", "==", labId)];
        if (companyId) {
            constraints.push(where("companyId", "==", companyId));
        } else {
            constraints.push(orderBy("createdAt", "desc"));
        }

        const q = query(
            collection(db, 'labPayments'),
            ...constraints
        );
        const snapshot = await getDocs(q);
        const results = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        if (companyId) {
            // Sort in memory to avoid missing composite index error
            return results.sort((a, b) => {
                const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
                const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
                return timeB - timeA;
            });
        }
        return results;
    },

    // --- Order Assignment ---

    assignOrderToLab: async (orderId, labId) => {
        const orderRef = doc(db, 'orders', orderId);
        await updateDoc(orderRef, {
            'lab_details.labId': labId,
            'lab_details.assignedAt': serverTimestamp(),
            'lab_status': 'sent', // Moving to 'sent' automatically when assigned
            status: 'in_lab'
        });
        return true;
    },

    // Recalculate a lab's balance from scratch based on orders and payments
    recalculateBalance: async (labId, companyId) => {
        try {
            // 1. Sum all costs from orders
            const ordersSnapshot = await getDocs(query(
                collection(db, 'orders'),
                where('companyId', '==', companyId),
                where('lab_details.labId', '==', labId)
            ));
            const totalEarned = ordersSnapshot.docs.reduce((sum, d) => sum + (d.data().lab_details?.totalCost || 0), 0);

            // 2. Sum all payments
            const paymentsSnapshot = await getDocs(query(
                collection(db, 'labPayments'),
                where('companyId', '==', companyId),
                where('labId', '==', labId)
            ));
            const totalPaid = paymentsSnapshot.docs.reduce((sum, d) => sum + (d.data().amount || 0), 0);

            const newBalance = totalEarned - totalPaid;

            // 3. Update lab doc
            const labRef = doc(db, 'labs', labId);
            await updateDoc(labRef, {
                currentBalance: newBalance,
                updatedAt: serverTimestamp()
            });

            return newBalance;
        } catch (error) {
            console.error("Recalculate balance error:", error);
            throw error;
        }
    }
};
