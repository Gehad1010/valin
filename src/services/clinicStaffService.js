import { db } from '../lib/firebase';
import { collection, addDoc, getDocs, doc, updateDoc, deleteDoc, query, where, serverTimestamp } from 'firebase/firestore';

const COLLECTION_NAME = 'clinic_staff';

export const clinicStaffService = {
    // Add new staff member (Doctor or Receptionist)
    addStaff: async (staffData, clinicId) => {
        try {
            const docRef = await addDoc(collection(db, COLLECTION_NAME), {
                ...staffData,
                clinicId: clinicId,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
            return { id: docRef.id, ...staffData };
        } catch (error) {
            console.error("Error adding clinic staff:", error);
            throw error;
        }
    },

    // Get all staff for a specific clinic
    getStaffByClinic: async (clinicId) => {
        try {
            const q = query(
                collection(db, COLLECTION_NAME),
                where('clinicId', '==', clinicId)
            );
            const snapshot = await getDocs(q);
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            console.error("Error fetching clinic staff:", error);
            throw error;
        }
    },

    // Get only doctors for a specific clinic (useful for appointment booking)
    // We query the 'users' collection because clinic staff are authenticated users.
    // A user is considered a doctor if they have a 'schedule' defined.
    getDoctorsByClinic: async (clinicId) => {
        try {
            const q = query(
                collection(db, 'users'), // Fixed: query users collection, not clinic_staff
                where('clinicId', '==', clinicId)
            );
            const snapshot = await getDocs(q);
            // Filter in memory for users who have a schedule (isDoctor)
            return snapshot.docs
                .map(doc => ({ id: doc.id, ...doc.data() }))
                .filter(user => user.schedule != null);
        } catch (error) {
            console.error("Error fetching clinic doctors:", error);
            throw error;
        }
    },

    // Update staff member
    updateStaff: async (staffId, updateData) => {
        try {
            const docRef = doc(db, COLLECTION_NAME, staffId);
            await updateDoc(docRef, {
                ...updateData,
                updatedAt: serverTimestamp()
            });
            return true;
        } catch (error) {
            console.error("Error updating clinic staff:", error);
            throw error;
        }
    },

    // Delete staff member
    deleteStaff: async (staffId) => {
        try {
            const docRef = doc(db, COLLECTION_NAME, staffId);
            await deleteDoc(docRef);
            return true;
        } catch (error) {
            console.error("Error deleting clinic staff:", error);
            throw error;
        }
    }
};
