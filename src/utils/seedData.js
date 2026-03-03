import { collection, doc, setDoc, addDoc, serverTimestamp, Timestamp } from "firebase/firestore";
import { db } from "../lib/firebase";

// Data Pools
const firstNames = ['أحمد', 'محمد', 'محمود', 'علي', 'فاطمة', 'سارة', 'عمر', 'يوسف', 'نور', 'مريم', 'خالد', 'هبة', 'سلمى', 'ياسين', 'روان', 'كريم', 'منى', 'آية', 'حسين', 'ماجد'];
const lastNames = ['حسن', 'إبراهيم', 'كمال', 'مصطفى', 'هاني', 'سامي', 'جمال', 'حسين', 'محمود', 'طارق', 'عادل', 'مجدي', 'سعيد', 'عصام', 'جلال', 'شريف', 'المصري'];
const frameBrands = ['Ray-Ban', 'Gucci', 'Prada', 'Police', 'Carrera', 'Tom Ford', 'Local Frame', 'Kids Plastic'];
const lensBrands = ['Crizal', 'Zeiss', 'Hoya', 'Korean Blue Cut', 'Standard Prime', 'Bifocal'];

function randomArrayItem(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

function generatePhone() {
    const prefixes = ['010', '011', '012', '015'];
    let phone = randomArrayItem(prefixes);
    for (let i = 0; i < 8; i++) phone += Math.floor(Math.random() * 10);
    return phone;
}

function getRandomDate(startMonthsAgo, endMonthsAgo) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - startMonthsAgo, now.getDate());
    const end = new Date(now.getFullYear(), now.getMonth() - endMonthsAgo, now.getDate());
    return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

function generateID() {
    return Math.random().toString(36).substring(2, 10);
}

export const seedDemoDatabase = async () => {
    try {
        const companyId = "demo_company_" + generateID();
        const clinicId = "demo_clinic_" + generateID();
        const labId = "demo_lab_" + generateID();

        console.log(`Company ID (عيون): ${companyId}`);
        console.log(`Clinic ID (المقطم للرمد): ${clinicId}`);
        console.log(`Lab ID (النصر): ${labId}`);

        // --- 1. Create Company ---
        await setDoc(doc(db, 'companies', companyId), {
            name: "عيون للبصريات (نسخة تجريبية)",
            phone: "01000000000",
            address: "القاهرة",
            clinics: {
                [clinicId]: {
                    name: "المقطم للرمد",
                    discountPercentage: 10,
                    commissionPercentage: 15,
                    isActive: true
                }
            },
            branches: [{ id: "b1", name: "الفرع الرئيسي", address: "المقطم" }],
            preferences: { defaultPaymentMethod: 'cash' },
            createdAt: serverTimestamp()
        });

        // --- 2. Create Lab ---
        await setDoc(doc(db, 'labs', labId), {
            companyId: companyId,
            name: "معمل النصر للعدسات",
            phone: "01111111111",
            contactPerson: "م. محمد",
            createdAt: serverTimestamp()
        });

        // --- 3. Create Clinic Profile ---
        await setDoc(doc(db, 'clinics', clinicId), {
            name: "عيادة المقطم للرمد (نسخة تجريبية)",
            doctorName: "د. طارق مصطفى",
            phone: "01222222222",
            specialization: "طب وجراحة العيون",
            createdAt: serverTimestamp()
        });

        // --- 4. Affiliates ---
        const affiliates = [
            { id: "aff_" + generateID(), name: "أحمد المسوق", phone: generatePhone(), commissionType: 'percentage', commissionValue: 10 },
            { id: "aff_" + generateID(), name: "سارة بلوجر", phone: generatePhone(), commissionType: 'fixed', commissionValue: 100 }
        ];

        for (let aff of affiliates) {
            await setDoc(doc(db, 'affiliates', aff.id), { ...aff, companyId, balance: 0, totalEarned: 0 });
        }

        const coupons = [
            { id: "c1_" + generateID(), code: "AHMED10", affiliateId: affiliates[0].id, discountType: 'percentage', discountValue: 10, maxUses: 100, currentUses: 0 },
            { id: "c2_" + generateID(), code: "SARA15", affiliateId: affiliates[1].id, discountType: 'fixed', discountValue: 150, maxUses: 50, currentUses: 0 }
        ];
        for (let coup of coupons) {
            await setDoc(doc(db, 'coupons', coup.id), { ...coup, companyId, active: true });
        }

        // --- 5. Generate Persons (Clinic Patients & Shop Customers) ---
        const pool = [];
        for (let i = 0; i < 20; i++) {
            pool.push({
                name: `${randomArrayItem(firstNames)} ${randomArrayItem(lastNames)}`,
                phone: generatePhone(),
                age: Math.floor(Math.random() * 50) + 10,
                id: generateID()
            });
        }

        let referredIndices = []; // We want 10 referrals
        while (referredIndices.length < 10) {
            let r = Math.floor(Math.random() * 20);
            if (!referredIndices.includes(r)) referredIndices.push(r);
        }

        const clinicPrescriptions = [];

        for (let i = 0; i < 20; i++) {
            const p = pool[i];

            // Add to Clinic Patients
            const cPatientId = "cpat_" + p.id;
            await setDoc(doc(db, 'clinic_patients', cPatientId), {
                clinicId,
                name: p.name,
                phone: p.phone,
                age: p.age,
                history: "لا يوجد أمراض مزمنة",
                createdAt: Timestamp.fromDate(getRandomDate(7, 6))
            });

            // Add 1 Appointment + Prescription per patient
            const apptDate = getRandomDate(6, 0); // Anywhere in last 6 months
            const rx = {
                OD: { sph: (Math.random() * -5).toFixed(2), cyl: (Math.random() * -2).toFixed(2), axis: Math.floor(Math.random() * 180) },
                OS: { sph: (Math.random() * -5).toFixed(2), cyl: (Math.random() * -2).toFixed(2), axis: Math.floor(Math.random() * 180) },
                pdFar: Math.floor(Math.random() * 10) + 58
            };
            const apptId = "appt_" + p.id;
            await setDoc(doc(db, 'appointments', apptId), {
                clinicId,
                patientId: cPatientId,
                patientName: p.name,
                patientPhone: p.phone,
                date: Timestamp.fromDate(apptDate),
                time: "18:00",
                status: "completed",
                type: "consultation",
                diagnosis: "قصر نظر (Myopia)",
                prescription: rx,
                createdAt: serverTimestamp()
            });

            clinicPrescriptions.push({ patient: p, rx, apptDate, cPatientId, isReferred: referredIndices.includes(i) });

            // Add to Shop Customers
            const custId = "cust_" + p.id;
            await setDoc(doc(db, 'customers', custId), {
                companyId,
                name: p.name,
                phone: p.phone,
                totalPurchases: 0,
                createdAt: serverTimestamp()
            });
        }

        // --- 6. Generate Orders ---
        let orderCount = 0;

        // A. 10 Referred Orders
        for (let rxData of clinicPrescriptions.filter(c => c.isReferred)) {
            orderCount++;
            const total = Math.floor(Math.random() * 2000) + 500;
            const deposit = Math.floor(total * 0.5);
            const orderDate = new Date(rxData.apptDate.getTime() + (Math.random() * 2 * 24 * 60 * 60 * 1000)); // Within 2 days of appt

            await setDoc(doc(db, 'orders', `ord_${orderCount}_${generateID()}`), {
                companyId,
                orderId: `ORD-${orderCount}000`,
                customer: { id: `cust_${rxData.patient.id}`, name: rxData.patient.name, phone: rxData.patient.phone },
                orderDate: Timestamp.fromDate(orderDate),
                status: 'delivered',
                lab_status: 'received',
                items: [
                    { name: `شنبر ${randomArrayItem(frameBrands)}`, qty: 1, price: Math.floor(total * 0.6) },
                    { name: `عدسات ${randomArrayItem(lensBrands)}`, qty: 2, price: Math.floor((total * 0.4) / 2) }
                ],
                financials: { total, deposit: total, remaining: 0 },
                paymentHistory: [
                    { date: Timestamp.fromDate(orderDate), amount: deposit, type: 'partial' },
                    { date: Timestamp.fromDate(new Date(orderDate.getTime() + 4 * 24 * 60 * 60 * 1000)), amount: total - deposit, type: 'final' }
                ],
                prescription: rxData.rx,
                source: 'clinic_referral',
                referralData: { clinicId, patientId: rxData.cPatientId, discountApplied: 10, commissionPct: 15, expectedCommission: total * 0.15 },
                salesman: 'مدير النظام',
                branchId: 'b1',
                trackingToken: generateID(),
                deliveredAt: Timestamp.fromDate(new Date(orderDate.getTime() + 4 * 24 * 60 * 60 * 1000)),
                createdAt: serverTimestamp()
            });

            // Provide commission to clinic
            await addDoc(collection(db, 'prizma_commissions'), {
                clinicId,
                companyId,
                orderId: `ORD-${orderCount}000`,
                patientId: rxData.cPatientId,
                orderTotal: total,
                commissionAmount: total * 0.15,
                status: 'pending',
                date: Timestamp.fromDate(orderDate)
            });
        }

        // B. 15 Lab Orders (Non-referred, sent to Lab)
        for (let i = 0; i < 15; i++) {
            orderCount++;
            const total = Math.floor(Math.random() * 1500) + 800;
            const deposit = Math.floor(total * 0.5);
            const orderDate = getRandomDate(5, 1);
            const labCost = Math.floor(total * 0.3); // Lab takes 30% of total
            const statusList = ['in_lab', 'ready', 'delivered'];
            const st = randomArrayItem(statusList);

            const ordRefId = `ord_${orderCount}_${generateID()}`;
            const orderHumanId = `ORD-${orderCount}000`;

            await setDoc(doc(db, 'orders', ordRefId), {
                companyId,
                orderId: orderHumanId,
                customer: { id: `cust_${pool[i].id}`, name: pool[i].name, phone: pool[i].phone },
                orderDate: Timestamp.fromDate(orderDate),
                status: st,
                lab_status: st === 'in_lab' ? 'sent' : 'received',
                lab_details: { labId },
                labCost: labCost,
                items: [{ name: "عدسات تصنيع مخصص", qty: 2, price: total / 2 }],
                financials: { total, deposit: deposit, remaining: st === 'delivered' ? 0 : (total - deposit) },
                paymentHistory: [{ date: Timestamp.fromDate(orderDate), amount: deposit, type: 'partial' }],
                salesman: 'النظام',
                branchId: 'b1',
                trackingToken: generateID(),
                createdAt: serverTimestamp()
            });

            // Add Lab Ledger Entry
            await addDoc(collection(db, 'labLedger'), {
                labId, companyId,
                type: 'charge',
                amount: labCost,
                orderId: orderHumanId,
                date: Timestamp.fromDate(orderDate),
                description: `تكلفة عدسات لطلب #${orderHumanId}`,
                createdAt: serverTimestamp()
            });

            // Simulate some Lab Payments (Shop pays the Lab)
            if (i % 2 === 0) {
                await addDoc(collection(db, 'labPayments'), {
                    labId, companyId,
                    amount: labCost,
                    paymentMethod: 'cash',
                    date: Timestamp.fromDate(new Date(orderDate.getTime() + 5 * 24 * 60 * 60 * 1000)),
                    notes: `سداد طلب #${orderHumanId}`,
                    createdAt: serverTimestamp()
                });
                await addDoc(collection(db, 'labLedger'), {
                    labId, companyId,
                    type: 'payment',
                    amount: labCost,
                    date: Timestamp.fromDate(new Date(orderDate.getTime() + 5 * 24 * 60 * 60 * 1000)),
                    description: `سداد نقدي لطلب #${orderHumanId}`,
                    createdAt: serverTimestamp()
                });
            }
        }

        // C. 5 Affiliate Orders
        for (let i = 0; i < 5; i++) {
            orderCount++;
            const total = 1000;
            const orderDate = getRandomDate(3, 0);

            await setDoc(doc(db, 'orders', `ord_${orderCount}_${generateID()}`), {
                companyId,
                orderId: `ORD-${orderCount}000`,
                customer: { id: `cust_${pool[15].id}`, name: pool[15].name, phone: pool[15].phone },
                orderDate: Timestamp.fromDate(orderDate),
                status: 'delivered',
                lab_status: 'received',
                items: [{ name: "شمسية بولارايزد", qty: 1, price: total }],
                financials: { total, deposit: total, remaining: 0 },
                source: 'marketer',
                coupon: coupons[i % 2],
                salesman: 'مدير النظام',
                branchId: 'b1',
                trackingToken: generateID(),
                createdAt: serverTimestamp()
            });

            await addDoc(collection(db, 'commissions'), {
                affiliateId: affiliates[i % 2].id,
                companyId,
                orderId: `ORD-${orderCount}000`,
                amount: affiliates[i % 2].commissionType === 'percentage' ? (total * 0.1) : 100,
                status: 'pending',
                date: Timestamp.fromDate(orderDate),
                createdAt: serverTimestamp()
            });
        }

        // --- 7. Daily Expenses & Daily Closes (for charts) ---
        for (let i = 0; i < 30; i++) {
            const dDate = getRandomDate(7, 0);
            await addDoc(collection(db, 'expenses'), {
                companyId,
                title: randomArrayItem(['كهرباء', 'إيجار', 'بوفيه', 'مرتب', 'صيانة']),
                category: randomArrayItem(['تشغيلية', 'رواتب', 'عامة']),
                amount: Math.floor(Math.random() * 500) + 50,
                date: Timestamp.fromDate(dDate),
                createdAt: serverTimestamp()
            });

            await addDoc(collection(db, 'dailyClosings'), {
                companyId,
                date: Timestamp.fromDate(dDate),
                dateString: dDate.toISOString().split('T')[0],
                totalSales: Math.floor(Math.random() * 5000) + 1000,
                totalExpenses: Math.floor(Math.random() * 500) + 50,
                cashInDrawer: Math.floor(Math.random() * 5000),
                discrepancy: 0,
                status: 'closed',
                closedBy: 'admin',
                createdAt: serverTimestamp()
            });
        }

        return { success: true, companyId };

    } catch (error) {
        console.error("Seeding error:", error);
        return { success: false, error: error.message };
    }
};
