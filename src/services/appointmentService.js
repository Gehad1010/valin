import { db } from '../lib/firebase';
import {
    collection,
    addDoc,
    getDocs,
    query,
    where,
    doc,
    updateDoc,
    serverTimestamp,
    orderBy
} from 'firebase/firestore';

const COLLECTION_NAME = 'appointments';

export const appointmentService = {
    /**
     * Create a new appointment and link/create patient profile
     */
    createAppointment: async (data, userProfile) => {
        try {
            let patientId = null;

            // 1. Check if patient exists in clinic_patients by phone
            if (data.patientPhone) {
                const q = query(
                    collection(db, 'clinic_patients'),
                    where('clinicId', '==', userProfile.clinicId),
                    where('phone', '==', data.patientPhone)
                );
                const snapshot = await getDocs(q);

                if (!snapshot.empty) {
                    // Match found: link patient and update their stats
                    const patientDoc = snapshot.docs[0];
                    patientId = patientDoc.id;

                    const pData = patientDoc.data();
                    const updates = {
                        lastVisitDate: serverTimestamp(),
                        totalVisits: (pData.totalVisits || 0) + 1,
                        updatedAt: serverTimestamp()
                    };

                    // If birthDate is provided in data and not already in pData, or if it changed
                    if (data.birthDate && data.birthDate !== pData.birthDate) {
                        updates.birthDate = data.birthDate;
                        updates.age = data.age;
                    }

                    await updateDoc(doc(db, 'clinic_patients', patientId), updates);
                } else {
                    // No match found: create a new EMR profile for this patient
                    const newPatientRef = await addDoc(collection(db, 'clinic_patients'), {
                        clinicId: userProfile.clinicId,
                        name: data.patientName,
                        phone: data.patientPhone,
                        birthDate: data.birthDate || '',
                        age: data.age || '',
                        gender: 'male', // default fallback
                        medicalHistory: [],
                        medicalNotes: { allergies: '', pastSurgeries: '', notes: 'تم الإنشاء تلقائياً عبر المواعيد الذكية' },
                        createdAt: serverTimestamp(),
                        createdBy: userProfile.uid,
                        updatedAt: serverTimestamp(),
                        lastVisitDate: serverTimestamp(),
                        totalVisits: 1
                    });
                    patientId = newPatientRef.id;
                }
            }

            // 2. Create the appointment tracking the linked patientId
            const docRef = await addDoc(collection(db, COLLECTION_NAME), {
                ...data,
                patientId: patientId, // The newly linked or created ID
                cost: Number(data.cost) || 0,
                type: data.type || 'عادي',
                paymentStatus: data.paymentStatus || 'unpaid',
                clinicId: userProfile.clinicId,
                status: 'scheduled', // default status
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                createdBy: userProfile.uid
            });
            return { id: docRef.id };
        } catch (error) {
            console.error("Error creating appointment:", error);
            throw error;
        }
    },

    /**
     * Get appointments for a specific clinic, optionally filtered by date or doctor
     */
    getAppointments: async (clinicId, dateFilter = null, doctorId = null) => {
        try {
            const constraints = [where('clinicId', '==', clinicId)];

            if (dateFilter) {
                constraints.push(where('date', '==', dateFilter));
            }
            if (doctorId) {
                constraints.push(where('doctorId', '==', doctorId));
            }

            // Note: complex sorting with optional filters requires Composite Indexes in Firestore.
            // For simplicity and to avoid index errors, we query with constraints and sort in JS, 
            // OR use basic ordered queries.
            let q;
            if (dateFilter) {
                q = query(collection(db, COLLECTION_NAME), ...constraints, orderBy('time', 'asc'));
            } else {
                q = query(collection(db, COLLECTION_NAME), ...constraints, orderBy('date', 'desc'));
            }

            const snapshot = await getDocs(q);
            let results = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            // Sort manually if no dateFilter was applied (since we only ordered by date desc)
            if (!dateFilter) {
                results.sort((a, b) => {
                    if (a.date === b.date) {
                        return a.time.localeCompare(b.time);
                    }
                    return 0; // Already sorted by date via query
                });
            }

            return results;
        } catch (error) {
            console.error("Error fetching appointments:", error);
            throw error;
        }
    },

    /**
     * Generate available time slots for a specific doctor on a specific date
     */
    getAvailableSlots: async (clinicId, doctorId, date, schedule) => {
        // schedule: { start: '10:00', end: '14:00', slotDuration: 20 }
        try {
            // 1. Fetch existing appointments for this doctor on this date
            const q = query(
                collection(db, COLLECTION_NAME),
                where('clinicId', '==', clinicId),
                where('doctorId', '==', doctorId),
                where('date', '==', date)
            );
            const snapshot = await getDocs(q);
            const bookedAppointments = snapshot.docs.map(doc => doc.data());

            // Extract booked times
            const bookedTimes = bookedAppointments
                .filter(app => app.status !== 'cancelled')
                .map(app => app.time);

            // 2. Generate slots based on schedule
            const slots = [];
            if (!schedule || !schedule.start || !schedule.end || !schedule.slotDuration) return slots;

            let [startHour, startMin] = schedule.start.split(':').map(Number);
            let [endHour, endMin] = schedule.end.split(':').map(Number);

            let currentTemp = new Date();
            currentTemp.setHours(startHour, startMin, 0, 0);

            const endTemp = new Date();
            endTemp.setHours(endHour, endMin, 0, 0);

            while (currentTemp < endTemp) {
                const h = String(currentTemp.getHours()).padStart(2, '0');
                const m = String(currentTemp.getMinutes()).padStart(2, '0');
                const timeString = `${h}:${m}`;

                slots.push({
                    time: timeString,
                    isAvailable: !bookedTimes.includes(timeString)
                });

                // Add duration
                currentTemp.setMinutes(currentTemp.getMinutes() + schedule.slotDuration);
            }

            return slots;
        } catch (error) {
            console.error("Error generating slots:", error);
            throw error;
        }
    },

    /**
     * Generate available time slots for a specific doctor over multiple days
     */
    getMultiDaySlots: async (clinicId, doctorId, startDateStr, daysCount, schedule) => {
        try {
            if (!schedule || !schedule.start || !schedule.end || !schedule.slotDuration) return [];

            const dates = [];
            let curr = new Date(startDateStr);
            for (let i = 0; i < daysCount; i++) {
                dates.push(curr.toISOString().split('T')[0]);
                curr.setDate(curr.getDate() + 1);
            }

            const endDateStr = dates[dates.length - 1];

            // Fetch appointments for doctor between startDate and endDate
            const q = query(
                collection(db, COLLECTION_NAME),
                where('clinicId', '==', clinicId),
                where('doctorId', '==', doctorId),
                where('date', '>=', startDateStr),
                where('date', '<=', endDateStr)
            );

            const snapshot = await getDocs(q);
            const allBooked = snapshot.docs.map(doc => doc.data()).filter(app => app.status !== 'cancelled');

            const result = [];

            dates.forEach(dateStr => {
                const dayOfWeek = new Date(dateStr).getDay();

                if (!schedule.days.includes(dayOfWeek)) {
                    result.push({ date: dateStr, slots: [] }); // doctor doesn't work today
                    return;
                }

                const bookedTimesForDay = allBooked.filter(app => app.date === dateStr).map(app => app.time);
                const slots = [];

                let [startHour, startMin] = schedule.start.split(':').map(Number);
                let [endHour, endMin] = schedule.end.split(':').map(Number);

                let currentTemp = new Date();
                currentTemp.setHours(startHour, startMin, 0, 0);

                const endTemp = new Date();
                endTemp.setHours(endHour, endMin, 0, 0);

                while (currentTemp < endTemp) {
                    const h = String(currentTemp.getHours()).padStart(2, '0');
                    const m = String(currentTemp.getMinutes()).padStart(2, '0');
                    const timeString = `${h}:${m}`;

                    slots.push({
                        time: timeString,
                        isAvailable: !bookedTimesForDay.includes(timeString)
                    });

                    currentTemp.setMinutes(currentTemp.getMinutes() + schedule.slotDuration);
                }

                result.push({ date: dateStr, slots });
            });
            return result;
        } catch (error) {
            console.error("Error generating multi-day slots:", error);
            if (error.message && error.message.includes('requires an index')) {
                const urlMatch = error.message.match(/(https:\/\/[^\s]+)/);
                if (urlMatch) {
                    error.indexUrl = urlMatch[0];
                }
            }
            throw error;
        }
    },

    /**
     * Update an appointment's status
     */
    updateStatus: async (appointmentId, newStatus) => {
        try {
            const ref = doc(db, COLLECTION_NAME, appointmentId);
            await updateDoc(ref, {
                status: newStatus,
                updatedAt: serverTimestamp()
            });
        } catch (error) {
            console.error("Error updating appointment status:", error);
            throw error;
        }
    },

    /**
     * Update an appointment's details
     */
    updateAppointment: async (appointmentId, updates) => {
        try {
            const ref = doc(db, COLLECTION_NAME, appointmentId);
            await updateDoc(ref, {
                ...updates,
                updatedAt: serverTimestamp()
            });
        } catch (error) {
            console.error("Error updating appointment:", error);
            throw error;
        }
    }
};
