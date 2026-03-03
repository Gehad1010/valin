import React from 'react';
import { Container, Row, Col, Button, Form, Card, Badge, Modal } from 'react-bootstrap';
import { Formik } from 'formik';

import CustomerForm from '../../components/Sales/CustomerForm';
import PrescriptionForm from '../../components/Sales/PrescriptionForm';
import ProductSelection from '../../components/Sales/ProductSelection';
import LensPickerModal from '../../components/Sales/LensPickerModal';
import FramePickerModal from '../../components/Sales/FramePickerModal';
import { Save, Ticket, Check, X, Link as LinkIcon, Download } from 'lucide-react';
import { dbService } from '../../services/db';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';
import { affiliateService } from '../../services/affiliateService';
import MedicalHistoryModal from '../../components/Sales/MedicalHistoryModal';
import { Eye, Activity, History, Calendar, Camera, Trash2 } from 'lucide-react';
import { collection, getDocs, doc, setDoc, serverTimestamp, increment, updateDoc, query, where, orderBy, limit as firestoreLimit, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useState, useEffect } from 'react';
import { generateId } from '../../services/idGenerator';
import { prizmaService } from '../../services/prizmaService';

const NewOrder = () => {
    const [repairing, setRepairing] = useState(false);
    const [showLensModal, setShowLensModal] = useState(false);
    const [showFrameModal, setShowFrameModal] = useState(false);
    const [showMedicalModal, setShowMedicalModal] = useState(false);
    const [lastOrder, setLastOrder] = useState(null);
    const [couponCode, setCouponCode] = useState('');
    const [appliedCoupon, setAppliedCoupon] = useState(null);
    const [validatingCoupon, setValidatingCoupon] = useState(false);

    // Prizma Link State
    const [showPrizmaModal, setShowPrizmaModal] = useState(false);
    const [prizmaPin, setPrizmaPin] = useState('');
    const [isImportingPrizma, setIsImportingPrizma] = useState(false);

    // Initial Image Upload State
    const [uploadingImage, setUploadingImage] = useState(false);
    const [attachedImage, setAttachedImage] = useState(null); // { file, previewUrl }
    const fileInputRef = React.useRef(null);

    const { userProfile, currentUser } = useAuth(); // Get currentUser to fix orphan profile

    const handleRepairProfile = async () => {
        if (!currentUser) return;
        setRepairing(true);
        try {
            // 1. Find ANY company
            const companiesSnaps = await getDocs(collection(db, 'companies'));
            if (companiesSnaps.empty) {
                alert("Fatal Error: No companies found in DB. Run /setup again.");
                setRepairing(false);
                return;
            }
            const companyDoc = companiesSnaps.docs[0];
            const companyId = companyDoc.id;

            // 2. Find ANY branch
            const branchesSnaps = await getDocs(collection(db, 'branches'));
            let branchId = 'main-branch';
            if (!branchesSnaps.empty) {
                branchId = branchesSnaps.docs[0].id;
            }

            // 3. Create User Profile manually
            await setDoc(doc(db, 'users', currentUser.uid), {
                email: currentUser.email,
                name: 'Repaired Admin',
                role: 'super_admin',
                companyId: companyId,
                branchId: branchId,
                createdAt: serverTimestamp(),
                isRepaired: true
            });

            alert("Profile Repaired! Page will refresh.");
            window.location.reload();
        } catch (err) {
            console.error(err);
            alert("Repair Failed: " + err.message);
        }
        setRepairing(false);
    };

    const initialValues = {
        customer: { name: '', phone: '', id: null, dob: '', medicalHistory: [] },
        prescription: {
            OD: { sph: '', cyl: '', axis: '', add: '' },
            OS: { sph: '', cyl: '', axis: '', add: '' },
            pdFar: '', pdNear: ''
        },
        items: [],
        financials: { total: 0, deposit: 0, remaining: 0, paymentMethod: 'cash', discount: 0 },
        notes: '',
        prizmaData: null // { clinicId, doctorId, config }
    };
    // Helper: races a promise against a timeout. Resolves with fallback if timeout hits.
    const safeAwait = (promise, ms = 3000, fallback = null) =>
        Promise.race([
            promise,
            new Promise(resolve => setTimeout(() => resolve(fallback), ms))
        ]);

    const handleSubmit = async (values, { setSubmitting, resetForm }) => {
        if (!userProfile?.companyId) {
            alert("خطأ: لا يوجد شركة مرتبطة بالمستخدم");
            setSubmitting(false);
            return;
        }

        try {
            // Recalculate everything to be safe
            const grossTotal = values.items.reduce((sum, item) => sum + ((item.originalPrice || item.price) * item.qty), 0);
            const netItemTotal = values.items.reduce((sum, item) => sum + (item.price * item.qty), 0);
            const baseFinalTotal = values.financials.manualFinalTotal !== undefined
                ? values.financials.manualFinalTotal
                : netItemTotal;

            // Apply coupon discount
            const couponDiscountAmount = appliedCoupon
                ? (appliedCoupon.discountType === 'percentage'
                    ? (baseFinalTotal * appliedCoupon.discountValue / 100)
                    : appliedCoupon.discountValue)
                : 0;

            // Prizma Link Patient Discount
            let prizmaDiscountAmount = 0;
            if (values.prizmaData && values.prizmaData.config) {
                const pConf = values.prizmaData.config;
                if (pConf.patientDiscountRate && pConf.patientDiscountRate > 0) {
                    if (pConf.patientDiscountType === 'percentage') {
                        prizmaDiscountAmount = (baseFinalTotal * pConf.patientDiscountRate / 100);
                    } else {
                        prizmaDiscountAmount = pConf.patientDiscountRate;
                    }
                }
            }

            // Final Total after coupon & prizma discount (Mutually Exclusive)
            const activeDiscountAmount = prizmaDiscountAmount > 0 ? prizmaDiscountAmount : couponDiscountAmount;
            const finalTotal = baseFinalTotal - activeDiscountAmount;
            const totalDiscount = grossTotal - finalTotal;

            // Recalculate remaining purely inside the submit scope
            let safeDeposit = values.financials.deposit || 0;
            if (safeDeposit > finalTotal) safeDeposit = finalTotal;
            const remaining = finalTotal - safeDeposit;

            // Step 1: Generate order ID (with built-in timeout in generateId)
            const generatedOrderId = await generateId(userProfile.companyId, 'order');

            // Step 2: Customer management (fire-and-forget, don't block order)
            let customerId = values.customer.id || null;
            let isNewCustomer = false;
            try {
                const { customerService } = await import('../../services/customerService');

                if (customerId) {
                    // Fire-and-forget: don't await updates/visits for existing customers
                    customerService.recordVisit(customerId, finalTotal).catch(() => { });
                    const updateData = {
                        name: values.customer.name,
                        medicalHistory: values.customer.medicalHistory || []
                    };
                    if (values.customer.dob) updateData.dob = values.customer.dob;
                    customerService.update(customerId, updateData).catch(() => { });
                } else {
                    // Try to create customer with timeout, fallback to null
                    let boundReferrer = null;
                    if (values.prizmaData?.config?.isPartner && values.prizmaData.config.partnerDurationMonths > 0) {
                        const expiryDate = new Date();
                        expiryDate.setMonth(expiryDate.getMonth() + values.prizmaData.config.partnerDurationMonths);
                        boundReferrer = {
                            type: 'clinic',
                            id: values.prizmaData.clinicId,
                            expiryDate: expiryDate.getTime()
                        };
                    } else if (appliedCoupon && appliedCoupon.isPartner && appliedCoupon.partnerDurationMonths > 0) {
                        // Future proofing for partner affiliates
                        const expiryDate = new Date();
                        expiryDate.setMonth(expiryDate.getMonth() + appliedCoupon.partnerDurationMonths);
                        boundReferrer = {
                            type: 'affiliate',
                            id: appliedCoupon.affiliateId,
                            expiryDate: expiryDate.getTime()
                        };
                    }

                    // Strict await - customer creation is required if they don't have an ID!
                    try {
                        isNewCustomer = true;
                        customerId = await customerService.create({
                            name: values.customer.name,
                            phone: values.customer.phone,
                            dob: values.customer.dob || null,
                            initialSpent: finalTotal,
                            companyId: userProfile.companyId,
                            medicalHistory: values.customer.medicalHistory || [],
                            boundReferrer: boundReferrer
                        });

                        if (!customerId) {
                            throw new Error("Customer creation returned null ID");
                        }
                    } catch (createErr) {
                        console.error("Critical: Failed to create customer document:", createErr);
                        alert("حدث خطأ أثناء إنشاء ملف العميل. يرجى المحاولة مرة أخرى أو التحقق من الاتصال بالإنترنت.");
                        setSubmitting(false);
                        return; // Stop order placement if customer creation fails!
                    }
                }
            } catch (custError) {
                console.error("Unexpected error in customer management block:", custError);
                // Allow order to proceed only if we already have a customerId (e.g. update failed)
                if (!customerId) {
                    alert("حدث خطأ غير متوقع في تهيئة بيانات العميل.");
                    setSubmitting(false);
                    return;
                }
            }

            const orderData = {
                ...values,
                financials: {
                    ...values.financials,
                    grossTotal: grossTotal,
                    subtotal: grossTotal,
                    discount: totalDiscount,
                    total: finalTotal,
                    remaining: remaining,
                    deposit: safeDeposit,
                    finalTotal: finalTotal
                },
                companyId: userProfile.companyId,
                branchId: userProfile.branchId,
                customerId: customerId,
                isNewCustomer: isNewCustomer,
                couponCode: appliedCoupon?.code || null,
                affiliateId: appliedCoupon?.affiliateId || null,
                couponDiscount: couponDiscountAmount,
                prizmaDiscount: typeof prizmaDiscountAmount !== 'undefined' ? prizmaDiscountAmount : 0,
                affiliateCommission: appliedCoupon ? (baseFinalTotal * appliedCoupon.commissionRate / 100) : 0,
                status: 'new',
                lab_status: 'pending',
                orderDate: new Date(),
                orderId: generatedOrderId,
                notes: values.notes || '',
                prizmaData: values.prizmaData || null,
                hasLenses: values.items.some(item =>
                    item.type === 'lens' ||
                    item.name.toLowerCase().includes('عدسات') ||
                    item.name.toLowerCase().includes('lens')
                ),
                images: [] // Initialize images array
            };

            // Step 2.5: Upload pre-attached image if it exists
            if (attachedImage?.file) {
                try {
                    toast.info("جاري رفع الصورة المرفقة بالطلب...");
                    const uploaderName = userProfile?.name || 'مستخدم النظام';
                    const uploadedImageObj = await dbService.uploadOrderImage(attachedImage.file, generatedOrderId, uploaderName);
                    orderData.images.push(uploadedImageObj);
                } catch (imgError) {
                    console.error("Failed to upload pre-attached image:", imgError);
                    toast.warning("اكتمل الطلب ولكن حدث خطأ في رفع الصورة المرفقة. يمكنك رفعها لاحقاً من الشاشة الخاصة بالطلب.");
                }
            }

            // Step 3: Save order — critical! Use timeout but still fire the write
            const writePromise = dbService.create('orders', orderData);
            const result = await safeAwait(writePromise, 3000, 'timeout');

            if (result === 'timeout') {
                // Write is still pending in Firestore's local queue — it WILL sync when online
                console.warn('[SAVE] Order write queued locally (offline). Will sync when online.');
            }

            // Step 4: Stock deduction (fire-and-forget, don't block)
            values.items
                .filter(item => item.productId && item.qty > 0)
                .forEach(item => {
                    const productRef = doc(db, 'products', item.productId);
                    updateDoc(productRef, { stock: increment(-item.qty) }).catch(() => { });
                });

            // Step 5: Process Prizma Commission if applicable (and if order is fully paid)
            if (remaining <= 0) {
                try {
                    // Since we removed returning false, if it completes without throwing an error, it succeeded.
                    // We can just await it directly now.
                    await prizmaService.processCommission(orderData, userProfile);
                    toast.success("تم احتساب عمولة العيادة بنجاح.");
                } catch (err) {
                    console.error('Prizma commission failed (order saved):', err);
                    if (err.message && err.message.startsWith("TRACE:")) {
                        toast.warning(err.message, { autoClose: false }); // Leave error open for debugging
                    } else {
                        toast.error("حدث خطأ أثناء احتساب العمولة، يرجى مراجعة الدعم.");
                    }
                }
            }

            // Step 6: Process Affiliate Commission (Primary or Bound)
            try {
                await affiliateService.processCommission(orderData, appliedCoupon, baseFinalTotal, userProfile);
            } catch (err) {
                console.error('Affiliate commission failed (order saved):', err);
            }

            // Step 7: Burn Prizma Link Pin (Only mark as used if order was actually saved!)
            if (values.prizmaData?.referralId) {
                try {
                    await updateDoc(doc(db, 'clinic_referrals', values.prizmaData.referralId), { status: 'used' });
                } catch (err) {
                    console.error('Failed to mark Prizma Pin as used:', err);
                }
            }

            alert(`تم حفظ الطلب بنجاح. رقم الطلب: ${generatedOrderId}`);
            resetForm();
            setAppliedCoupon(null);
            setCouponCode('');
            setAttachedImage(null); // Reset image after save
        } catch (error) {
            console.error("Error saving order:", error);
            alert('حدث خطأ أثناء الحفظ: ' + (error.code || '') + ' - ' + (error.message || error));
        }
        setSubmitting(false);
    };

    return (
        <Container fluid>
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h4 className="card-title">طلب جديد / خصم</h4>
            </div>

            <Formik
                initialValues={initialValues}
                enableReinitialize={false}
                onSubmit={handleSubmit}
            >
                {(formik) => {
                    const { values, setFieldValue, isSubmitting, setSubmitting, resetForm, handleChange } = formik;

                    // Fetch logic inside Formik context to watch values.customer.id
                    useEffect(() => {
                        const fetchCustomerData = async () => {
                            const customerId = values.customer.id;
                            const currentPhone = values.customer.phone; // Capture phone at time of effect

                            if (customerId) {
                                try {
                                    console.log('[DEBUG] Fetching history for customer ID:', customerId);
                                    // 1. Get last order
                                    // We will fetch more items and sort client side
                                    const q = query(
                                        collection(db, 'orders'),
                                        where('companyId', '==', userProfile.companyId),
                                        where('customerId', '==', customerId),
                                        firestoreLimit(20)
                                    );
                                    const orderSnap = await getDocs(q);
                                    if (!orderSnap.empty) {
                                        // Filter for orders that actually have a filled prescription
                                        const results = orderSnap.docs.map(doc => doc.data());
                                        const withRx = results.filter(o =>
                                            o.prescription &&
                                            (o.prescription.OD?.sph || o.prescription.OD?.cyl ||
                                                o.prescription.OS?.sph || o.prescription.OS?.cyl)
                                        );

                                        if (withRx.length > 0) {
                                            // Sort by date descending
                                            withRx.sort((a, b) => {
                                                const dateA = a.orderDate?.toDate?.() || new Date(a.orderDate || 0);
                                                const dateB = b.orderDate?.toDate?.() || new Date(b.orderDate || 0);
                                                return dateB - dateA;
                                            });
                                            setLastOrder(withRx[0]);
                                        } else {
                                            setLastOrder(null);
                                        }
                                    } else {
                                        setLastOrder(null);
                                    }

                                    // 2. Get latest medical history directly from customer doc
                                    const customerRef = doc(db, 'customers', customerId);
                                    const custSnap = await getDoc(customerRef);
                                    if (custSnap.exists()) {
                                        const custData = custSnap.data();
                                        // Merge medical history instead of overwriting to protect imported data
                                        const currentFormHistory = values.customer.medicalHistory || [];
                                        const shopHistory = custData.medicalHistory || [];
                                        const combinedHistory = [...new Set([...shopHistory, ...currentFormHistory])];

                                        if (combinedHistory.length !== currentFormHistory.length) {
                                            setFieldValue('customer.medicalHistory', combinedHistory);
                                        }

                                        // Update formik values if name/dob differs (optional sync)
                                        if (custData.name && !values.customer.name) setFieldValue('customer.name', custData.name);

                                        const shopDob = custData.dob || custData.birthDate || '';
                                        // Only set DOB if current one is empty
                                        if (shopDob && !values.customer.dob) setFieldValue('customer.dob', shopDob);
                                    }
                                } catch (err) {
                                    console.error("Error fetching customer history:", err);
                                    // Fallback to simpler fetch or notify
                                }
                            } else {
                                setLastOrder(null);
                                // Only reset if phone is also empty (not in middle of import/search)
                                if (!currentPhone) {
                                    setFieldValue('customer.medicalHistory', []);
                                }
                            }
                        };
                        fetchCustomerData();
                    }, [values.customer.id, values.customer.phone]);

                    // Helper: translate medical condition IDs to labels
                    const getConditionLabel = (id) => {
                        const labels = {
                            cataract: 'كتاركت', glaucoma: 'جلوكوما', retinal_detachment: 'انفصال شبكي',
                            high_eye_pressure: 'ضغط العين', diabetes: 'سكري 🩸', high_blood_pressure: 'ضغط دم ❤️',
                            corrective_laser: 'ليزر تصحيحي', therapeutic_laser: 'ليزر علاجي',
                            post_op_tear: 'تهتك', eye_blood_clot: 'تجلط', hi_miopia: 'Hi Miopia', hypermetropie: 'HyperMetropie'
                        };
                        return labels[id] || id;
                    };

                    // 1. Calculate Gross Total (Sum of Original Prices)
                    const grossTotal = values.items.reduce((sum, item) => sum + ((item.originalPrice || item.price) * item.qty), 0);

                    // 2. Calculate Net Item Total (Sum of Selling Prices)
                    const netItemTotal = values.items.reduce((sum, item) => sum + (item.price * item.qty), 0);

                    // 3. Item Level Discount
                    const itemDiscount = grossTotal - netItemTotal;

                    // 4. Base Final Total Logic (before coupon)
                    const baseFinalTotal = values.financials.manualFinalTotal !== undefined
                        ? values.financials.manualFinalTotal
                        : netItemTotal;

                    // 5. Coupon Discount
                    const couponDiscountAmount = appliedCoupon
                        ? (appliedCoupon.discountType === 'percentage'
                            ? (baseFinalTotal * appliedCoupon.discountValue / 100)
                            : appliedCoupon.discountValue)
                        : 0;

                    // 5.b Prizma Link Patient Discount
                    let prizmaDiscountAmount = 0;
                    if (values.prizmaData && values.prizmaData.config) {
                        const pConf = values.prizmaData.config;
                        if (pConf.patientDiscountRate && pConf.patientDiscountRate > 0) {
                            if (pConf.patientDiscountType === 'percentage') {
                                prizmaDiscountAmount = (baseFinalTotal * pConf.patientDiscountRate / 100);
                            } else {
                                prizmaDiscountAmount = pConf.patientDiscountRate;
                            }
                        }
                    }

                    // 6. Final Total after coupon & prizma discount (Mutually Exclusive)
                    // Priority: Prizma Link discount takes precedence if present
                    const activeDiscountAmount = prizmaDiscountAmount > 0 ? prizmaDiscountAmount : couponDiscountAmount;
                    const finalTotal = baseFinalTotal - activeDiscountAmount;

                    // 7. Global Discount (Difference between NetItemTotal and FinalTotal)
                    const globalDiscount = netItemTotal - finalTotal;

                    // 8. Total Overall Discount
                    const totalDiscount = itemDiscount + globalDiscount;

                    // 9. Deposit Auto-Correction
                    // If the user's deposit currently Exceeds the Final Total (e.g. because of a newly applied discount), clamp it.
                    let safeDeposit = values.financials.deposit;
                    if (safeDeposit > finalTotal) {
                        safeDeposit = finalTotal;
                    }

                    const remaining = finalTotal - safeDeposit;

                    // Direct save handler that bypasses Formik validation
                    const handleDirectSave = async () => {
                        // Simple manual validation
                        if (!values.customer.name || !values.customer.name.trim()) {
                            alert('اسم العميل مطلوب');
                            return;
                        }
                        if (isSubmitting || uploadingImage) {
                            console.warn('[SAVE] Already submitting or uploading, skipping...');
                            return;
                        }
                        // Call Formik's handleSubmit which will call our onSubmit
                        // But we also call directly to bypass any Formik issues
                        try {
                            setSubmitting(true);
                            await handleSubmit(values, { setSubmitting, resetForm });
                        } catch (e) {
                            console.error('[SAVE] Direct save error:', e);
                            alert('خطأ في الحفظ: ' + e.message);
                            setSubmitting(false);
                        }
                    };

                    const handleImportPrizmaLink = async () => {
                        if (!prizmaPin || prizmaPin.length !== 6) {
                            toast.error("الرجاء إدخال كود صحيح مكون من 6 أرقام");
                            return;
                        }
                        setIsImportingPrizma(true);
                        try {
                            const q = query(
                                collection(db, 'clinic_referrals'),
                                where('pin', '==', prizmaPin),
                                where('status', '==', 'pending')
                            );
                            const qs = await getDocs(q);
                            if (qs.empty) {
                                toast.error("الكود غير صحيح أو تم استخدامه مسبقاً");
                                setIsImportingPrizma(false);
                                return;
                            }

                            const referralDoc = qs.docs[0];
                            const data = referralDoc.data();

                            let pConfig = null;
                            if (data.clinicId) {
                                try {
                                    // Fetch the clinic config specific to this company (shop)
                                    const clinicRef = doc(db, `companies/${userProfile.companyId}/prizma_configs`, data.clinicId);
                                    const cSnap = await getDoc(clinicRef);
                                    if (cSnap.exists() && cSnap.data().isActive) {
                                        pConfig = cSnap.data();
                                    }
                                } catch (e) {
                                    console.error('Failed to get clinic prizma config', e);
                                }
                            }

                            // Clone existing values and apply all updates atomically
                            const nextValues = { ...values };

                            if (data.patientName) nextValues.customer.name = data.patientName;
                            if (data.patientPhone) {
                                nextValues.customer.phone = data.patientPhone;

                                // Clean the phone for search
                                const cleanPhone = data.patientPhone.replace(/\D/g, '');
                                const suffix = cleanPhone.slice(-9);

                                // Search for existing customer
                                try {
                                    const { customerService } = await import('../../services/customerService');
                                    let existingCustomer = await customerService.findByPhone(data.patientPhone, userProfile.companyId);

                                    if (!existingCustomer && suffix.length >= 7) {
                                        const matches = await customerService.searchByPhone(suffix, userProfile.companyId);
                                        if (matches.length > 0) existingCustomer = matches[0];
                                    }

                                    if (existingCustomer) {
                                        nextValues.customer.id = existingCustomer.id;
                                        toast.success(`تم ربط سجل العميل: ${existingCustomer.name}`, { autoClose: 2000 });

                                        if (existingCustomer.dob && !data.dob && !data.birthDate) {
                                            nextValues.customer.dob = existingCustomer.dob;
                                        }

                                        // Merge medical history
                                        const shopHistory = existingCustomer.medicalHistory || [];
                                        const importedHistory = data.medicalHistory || [];
                                        nextValues.customer.medicalHistory = [...new Set([...shopHistory, ...importedHistory])];
                                    } else {
                                        nextValues.customer.id = '';
                                        nextValues.customer.medicalHistory = data.medicalHistory || [];
                                        toast.info("تم العثور على كود العيادة - جاري معالجة البيانات...", { autoClose: 2000 });
                                    }
                                } catch (err) {
                                    console.error('[Prizma] Customer search failed:', err);
                                }
                            }

                            // Force Coupon removal if Prizma is imported (Mutually Exclusive)
                            if (appliedCoupon) {
                                setAppliedCoupon(null);
                                setCouponCode('');
                                toast.warning("تم إلغاء الكوبون لتطبيق خصم العيادة (لا يمكن الجمع بين الخصمين)");
                            }

                            // Handle DOB from referral
                            const rawDob = data.dob || data.birthDate;
                            if (rawDob) {
                                let formattedDob = rawDob;
                                if (typeof rawDob === 'string' && rawDob.includes('/')) {
                                    const parts = rawDob.split('/');
                                    if (parts.length === 3) {
                                        if (parts[2].length === 4) formattedDob = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                                        else if (parts[0].length === 4) formattedDob = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
                                    }
                                }
                                nextValues.customer.dob = formattedDob;
                            }

                            if (data.prescription) nextValues.prescription = data.prescription;

                            nextValues.prizmaData = {
                                clinicId: data.clinicId || null,
                                doctorId: data.doctorId || null,
                                referralId: referralDoc.id, // Store doc ID to burn the pin later when order saves
                                config: pConfig
                            };

                            // DIAGNOSTIC SUMMARY
                            const dataKeys = Object.keys(data).filter(k => data[k] !== null && data[k] !== undefined).join(', ');
                            console.log('[DEBUG] Referral Data Keys:', dataKeys);
                            toast.info(`البيانات المتوفرة في الكود: ${dataKeys}`, { autoClose: 10000 });

                            if (data.medicalHistory && data.medicalHistory.length > 0) {
                                toast.info(`سجل صحي مستورد من العيادة: ${data.medicalHistory.length} عناصر`, { autoClose: 5000 });
                            }

                            // ATOMIC UPDATE
                            formik.setValues(nextValues);

                            // REMOVED: await updateDoc(doc(db, 'clinic_referrals', referralDoc.id), { status: 'used' });
                            // The pin will now only be marked as used directly after the order is saved (handleSubmit).

                            toast.success("تم استيراد الكشف بنجاح وإسقاط الأرقام في الفاتورة!");
                            setShowPrizmaModal(false);
                            setPrizmaPin('');
                        } catch (error) {
                            console.error("Error importing referral:", error);
                            toast.error("حدث خطأ أثناء الاتصال بالعيادة");
                        }
                        setIsImportingPrizma(false);
                    };

                    return (
                        <Form>
                            <Row>
                                <Col lg={8}>
                                    {/* Prizma Link Import Button */}
                                    <div className="mb-3 d-flex justify-content-between align-items-center bg-light p-3 rounded border border-primary border-opacity-25">
                                        <div>
                                            <h6 className="mb-1 text-primary fw-bold d-flex align-items-center">
                                                <LinkIcon size={18} className="me-2" />
                                                Prizma Link (استيراد كشف طبي)
                                            </h6>
                                            <small className="text-muted">هل قام المريض بعمل كشف في عيادة تابعة؟ أدخل الكود لسحب المقاس آلياً.</small>
                                        </div>
                                        <Button
                                            variant="primary"
                                            className="d-flex align-items-center shadow-sm"
                                            onClick={() => setShowPrizmaModal(true)}
                                        >
                                            <Download size={16} className="me-2" />
                                            استيراد مقاس النظارة
                                        </Button>
                                    </div>

                                    <CustomerForm onOpenMedicalHistory={() => setShowMedicalModal(true)} />

                                    {/* Medical History Alerts (Independent of previous orders) */}
                                    {values.customer.medicalHistory && values.customer.medicalHistory.length > 0 && (
                                        <div className="mb-3 d-flex gap-2 flex-wrap align-items-center p-2 bg-danger bg-opacity-10 border border-danger border-opacity-25 rounded shadow-sm">
                                            <div className="d-flex align-items-center gap-1 text-danger fw-bold me-2" style={{ fontSize: 13 }}>
                                                <Activity size={16} /> تنبيه صحي:
                                            </div>
                                            {values.customer.medicalHistory.map(id => (
                                                <Badge key={id} bg="danger" pill style={{ fontSize: 11, padding: '5px 10px' }}>
                                                    {getConditionLabel(id)}
                                                </Badge>
                                            ))}
                                        </div>
                                    )}

                                    {/* Previous RX Comparison Table */}
                                    {lastOrder && (
                                        <Card className="mb-3 border-info shadow-sm overflow-hidden">
                                            <Card.Header className="bg-soft-info py-2 d-flex justify-content-between align-items-center border-bottom border-info border-opacity-10">
                                                <div className="d-flex align-items-center gap-2">
                                                    <History size={16} className="text-info" />
                                                    <span className="fw-bold text-info" style={{ fontSize: 13 }}>آخر قياس نظر مسجل للعميل</span>
                                                    <Badge bg="light" text="dark" className="border">
                                                        <Calendar size={12} className="me-1" />
                                                        {lastOrder.orderDate?.toDate ? lastOrder.orderDate.toDate().toLocaleDateString('ar-EG') : '---'}
                                                    </Badge>
                                                </div>
                                            </Card.Header>
                                            <Card.Body className="p-0">
                                                <div className="table-responsive">
                                                    <table className="table table-sm table-bordered mb-0 text-center" style={{ fontSize: 12 }}>
                                                        <thead className="table-light">
                                                            <tr>
                                                                <th>العين</th>
                                                                <th>SPH</th>
                                                                <th>CYL</th>
                                                                <th>AXIS</th>
                                                                <th>ADD</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            <tr>
                                                                <td className="fw-bold">R / اليمين</td>
                                                                <td>{lastOrder.prescription?.OD?.sph || '0.00'}</td>
                                                                <td>{lastOrder.prescription?.OD?.cyl || '0.00'}</td>
                                                                <td>{lastOrder.prescription?.OD?.axis || '0'}</td>
                                                                <td rowSpan="2" className="align-middle text-center" style={{ fontSize: 11 }}>
                                                                    <span className="fw-bold fs-6">{lastOrder.prescription?.pdFar || lastOrder.prescription?.pd || '---'} / {lastOrder.prescription?.pdNear || '---'}</span><br />
                                                                    <small className="text-muted fw-normal">Far / Near PD</small>
                                                                </td>
                                                            </tr>
                                                            <tr>
                                                                <td className="fw-bold">L / اليسار</td>
                                                                <td>{lastOrder.prescription?.OS?.sph || '0.00'}</td>
                                                                <td>{lastOrder.prescription?.OS?.cyl || '0.00'}</td>
                                                                <td>{lastOrder.prescription?.OS?.axis || '0'}</td>
                                                            </tr>
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </Card.Body>
                                        </Card>
                                    )}

                                    {/* HIDDEN IMPORT BUTTON FOR MODAL */}
                                    <button
                                        type="button"
                                        id="hidden-prizma-import-btn"
                                        style={{ display: 'none' }}
                                        onClick={handleImportPrizmaLink}
                                    />

                                    <div className="mb-4">
                                        <PrescriptionForm />
                                        <ProductSelection
                                            onOpenLensPicker={() => setShowLensModal(true)}
                                            onOpenFramePicker={() => setShowFrameModal(true)}
                                        />
                                    </div>

                                    <Card className="mb-3">
                                        <Card.Body className="p-3">
                                            <Form.Group>
                                                <Form.Label className="fw-bold" style={{ fontSize: 14 }}>ملاحظات عامة على الطلب</Form.Label>
                                                <Form.Control
                                                    as="textarea"
                                                    rows={3}
                                                    name="notes"
                                                    value={values.notes}
                                                    onChange={handleChange}
                                                    placeholder="اكتب أي ملاحظات إضافية هنا..."
                                                    style={{ fontSize: 13 }}
                                                />
                                            </Form.Group>
                                        </Card.Body>
                                    </Card>

                                    {/* Lens Picker Modal */}
                                    <LensPickerModal
                                        show={showLensModal}
                                        onHide={() => setShowLensModal(false)}
                                        sphOD={values.prescription?.OD?.sph || ''}
                                        sphOS={values.prescription?.OS?.sph || ''}
                                        onSelect={(lensItem) => {
                                            const newItems = [...values.items, lensItem];
                                            setFieldValue('items', newItems);
                                        }}
                                    />

                                    {/* Frame Picker Modal */}
                                    <FramePickerModal
                                        show={showFrameModal}
                                        onHide={() => setShowFrameModal(false)}
                                        onSelect={(frameItem) => {
                                            const newItems = [...values.items, frameItem];
                                            setFieldValue('items', newItems);
                                        }}
                                    />

                                    {/* Medical History Modal */}
                                    <MedicalHistoryModal
                                        show={showMedicalModal}
                                        onHide={() => setShowMedicalModal(false)}
                                        customer={values.customer}
                                        onUpdate={(newHistory) => setFieldValue('customer.medicalHistory', newHistory)}
                                    />
                                </Col>

                                <Col lg={4}>
                                    <div className="card">
                                        <div className="card-body">
                                            <h5 className="card-title mb-3">ملخص الطلب</h5>
                                            <div className="table-responsive">
                                                <table className="table mb-0">
                                                    <tbody>
                                                        <tr>
                                                            <td>المجموع (الأسعار الأصلية):</td>
                                                            <td>{grossTotal} ج.م</td>
                                                        </tr>
                                                        {totalDiscount > 0 && (
                                                            <tr>
                                                                <td className="text-danger">إجمالي الخصم:</td>
                                                                <td className="text-danger">
                                                                    - {totalDiscount} ج.م
                                                                    {globalDiscount > 0 && <small className="d-block text-muted">(خصم إضافي: {globalDiscount})</small>}
                                                                </td>
                                                            </tr>
                                                        )}
                                                        <tr className="table-active fw-bold">
                                                            <td>الإجمالي النهائي:</td>
                                                            <td>
                                                                <Form.Control
                                                                    type="number"
                                                                    value={values.financials.manualFinalTotal !== undefined ? values.financials.manualFinalTotal : netItemTotal}
                                                                    onChange={e => {
                                                                        const val = e.target.value === '' ? undefined : Number(e.target.value);
                                                                        setFieldValue('financials.manualFinalTotal', val);
                                                                    }}
                                                                    size="sm"
                                                                    className="fw-bold"
                                                                />
                                                            </td>
                                                        </tr>
                                                        <tr>
                                                            <td>العربون :</td>
                                                            <td>
                                                                <Form.Control
                                                                    type="number"
                                                                    name="financials.deposit"
                                                                    value={values.financials.deposit}
                                                                    onChange={e => setFieldValue('financials.deposit', Number(e.target.value))}
                                                                    size="sm"
                                                                />
                                                            </td>
                                                        </tr>
                                                        {prizmaDiscountAmount > 0 ? (
                                                            <tr>
                                                                <td className="text-success"><LinkIcon size={14} className="me-1" /> خصم العيادة (Prizma):</td>
                                                                <td className="text-success fw-bold">- {prizmaDiscountAmount.toFixed(2)} ج.م</td>
                                                            </tr>
                                                        ) : (couponDiscountAmount > 0 && (
                                                            <tr>
                                                                <td className="text-success">خصم الكوبون ({appliedCoupon?.code}):</td>
                                                                <td className="text-success fw-bold">- {couponDiscountAmount.toFixed(2)} ج.م</td>
                                                            </tr>
                                                        ))}
                                                        {activeDiscountAmount > 0 && (
                                                            <tr className="table-success fw-bold">
                                                                <td>الإجمالي بعد الخصومات الإضافية:</td>
                                                                <td>{finalTotal.toFixed(2)} ج.م</td>
                                                            </tr>
                                                        )}
                                                        <tr>
                                                            <th>المتبقي :</th>
                                                            <th>{remaining} ج.م</th>
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>

                                            {/* Coupon Section */}
                                            <div className="mt-3 pt-3 border-top">
                                                <label className="fw-bold mb-2" style={{ fontSize: 13 }}>
                                                    <Ticket size={14} className="me-1" /> كوبون خصم
                                                </label>
                                                {appliedCoupon ? (
                                                    <div className="d-flex align-items-center gap-2 p-2 bg-success bg-opacity-10 border border-success border-opacity-25 rounded">
                                                        <Check size={16} className="text-success" />
                                                        <span className="fw-bold text-success" style={{ fontSize: 13 }}>
                                                            {appliedCoupon.code} — خصم {appliedCoupon.discountType === 'percentage' ? `${appliedCoupon.discountValue}%` : `${appliedCoupon.discountValue} ج.م`}
                                                        </span>
                                                        <Button size="sm" variant="outline-danger" className="ms-auto" onClick={() => { setAppliedCoupon(null); setCouponCode(''); }}>
                                                            <X size={14} />
                                                        </Button>
                                                    </div>
                                                ) : (
                                                    <div className="d-flex gap-2">
                                                        <Form.Control
                                                            type="text"
                                                            size="sm"
                                                            placeholder="أدخل كود الكوبون"
                                                            value={couponCode}
                                                            onChange={e => setCouponCode(e.target.value.toUpperCase())}
                                                            style={{ textTransform: 'uppercase' }}
                                                        />
                                                        <Button
                                                            size="sm"
                                                            variant="outline-primary"
                                                            disabled={!couponCode.trim() || validatingCoupon}
                                                            onClick={async () => {
                                                                if (values.prizmaData && values.prizmaData.config) {
                                                                    toast.error("خصم العيادة ساري. لا يمكن استخدام الكوبون حالياً.");
                                                                    return;
                                                                }
                                                                setValidatingCoupon(true);
                                                                try {
                                                                    const result = await affiliateService.validateCoupon(couponCode.trim(), userProfile.companyId);
                                                                    if (result.valid) {
                                                                        setAppliedCoupon(result.coupon);
                                                                        toast.success('تم تطبيق الكوبون بنجاح');
                                                                    } else {
                                                                        toast.error(result.error);
                                                                    }
                                                                } catch (err) {
                                                                    toast.error('حدث خطأ في التحقق');
                                                                }
                                                                setValidatingCoupon(false);
                                                            }}
                                                        >
                                                            {validatingCoupon ? '...' : 'تحقق'}
                                                        </Button>
                                                    </div>
                                                )}
                                                {values.prizmaData && values.prizmaData.config && (
                                                    <div className="mt-2 text-warning" style={{ fontSize: 11 }}>
                                                        <LinkIcon size={12} className="me-1" /> خصم العيادة مفعل. الكوبونات معطلة حالياً.
                                                    </div>
                                                )}
                                            </div>
                                            <div className="d-grid mt-3 gap-2">
                                                {/* Pre-Order Image Upload UI */}
                                                <div className="border rounded p-2 bg-light mb-2">
                                                    <div className="d-flex justify-content-between align-items-center mb-2">
                                                        <span className="fw-bold" style={{ fontSize: 13 }}>
                                                            <Camera size={14} className="me-1" /> صورة الفريم / تفاصيل أولية
                                                        </span>
                                                        {attachedImage && (
                                                            <Button variant="outline-danger" size="sm" className="p-1" onClick={() => setAttachedImage(null)}>
                                                                <Trash2 size={14} />
                                                            </Button>
                                                        )}
                                                    </div>

                                                    {!attachedImage ? (
                                                        <>
                                                            <input
                                                                type="file"
                                                                accept="image/*"
                                                                capture="environment"
                                                                className="d-none"
                                                                ref={fileInputRef}
                                                                onChange={(e) => {
                                                                    const file = e.target.files?.[0];
                                                                    if (file) {
                                                                        const previewUrl = URL.createObjectURL(file);
                                                                        setAttachedImage({ file, previewUrl });
                                                                    }
                                                                }}
                                                            />
                                                            <Button
                                                                variant="outline-secondary"
                                                                size="sm"
                                                                className="w-100 d-flex justify-content-center align-items-center py-2"
                                                                onClick={() => fileInputRef.current?.click()}
                                                            >
                                                                <Camera size={16} className="me-2" /> التقاط صورة للمرفق
                                                            </Button>
                                                        </>
                                                    ) : (
                                                        <div className="text-center">
                                                            <img
                                                                src={attachedImage.previewUrl}
                                                                alt="معاينة"
                                                                className="img-thumbnail rounded"
                                                                style={{ maxHeight: '120px', objectFit: 'contain' }}
                                                            />
                                                            <div className="text-success mt-1" style={{ fontSize: 11 }}>تم إرفاق الصورة وتجهيزها للرفع</div>
                                                        </div>
                                                    )}
                                                </div>

                                                <Button type="button" variant="primary" disabled={isSubmitting} size="lg"
                                                    onClick={handleDirectSave}>
                                                    <Save size={18} className="me-2" />
                                                    {isSubmitting ? 'جاري الحفظ...' : 'حفظ وإنشاء الفاتورة'}
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                </Col>
                            </Row>
                        </Form>
                    );
                }}
            </Formik>

            {/* Prizma Link Import Modal */}
            <Modal show={showPrizmaModal} onHide={() => setShowPrizmaModal(false)} centered dir="rtl">
                <Modal.Header closeButton className="bg-light">
                    <Modal.Title className="d-flex align-items-center text-primary">
                        <LinkIcon size={20} className="me-2" />
                        استيراد كشف طبي (Prizma Link)
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body className="p-4 text-center">
                    <p className="text-muted mb-4">أدخل الكود السري المكون من 6 أرقام الذي تلقاه المريض من الطبيب لجلب مقاس النظارة وبيانات الطبيب المعالج.</p>
                    <Form.Control
                        type="text"
                        placeholder="مثال: 123456"
                        className="text-center fw-bold text-primary mb-3"
                        style={{ fontSize: '2rem', letterSpacing: '10px' }}
                        value={prizmaPin}
                        onChange={(e) => setPrizmaPin(e.target.value.replace(/\D/g, '').substring(0, 6))}
                    />
                </Modal.Body>
                <Modal.Footer className="bg-light justify-content-between">
                    <Button variant="outline-secondary" onClick={() => setShowPrizmaModal(false)}>إلغاء</Button>
                    <Button
                        variant="primary"
                        onClick={() => {
                            // We need to trigger the function but it's defined inside Formik context.
                            // To solve this simply, we will use a hidden submit button trick or pass the function out.
                            // Wait, since handleImportPrizmaLink is defined inside Formik rendered tree, we cannot easily call it from here unless this Modal is INSIDE the Formik tree.
                            // However, we can just fetch the data here and use Formik's context if we move this Modal inside Formik.
                            // Let's refactor this block to use document.getElementById trick to click a button inside Formik.
                            document.getElementById('hidden-prizma-import-btn')?.click();
                        }}
                        disabled={isImportingPrizma || prizmaPin.length !== 6}
                        className="px-4"
                    >
                        {isImportingPrizma ? 'جاري الاستيراد...' : 'سحب الكشف'}
                    </Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};


export default NewOrder;
