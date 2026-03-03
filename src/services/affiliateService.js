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
    deleteDoc,
    serverTimestamp,
    orderBy,
    increment
} from 'firebase/firestore';

// Generate a short unique tracking token (8 chars)
const generateTrackingToken = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let token = '';
    for (let i = 0; i < 8; i++) {
        token += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return token;
};

export const affiliateService = {
    // ========================
    //       AFFILIATES
    // ========================

    createAffiliate: async (data) => {
        const trackingToken = generateTrackingToken();
        const docRef = await addDoc(collection(db, 'affiliates'), {
            ...data,
            trackingToken,
            status: 'active',
            totalOrders: 0,
            totalCommission: 0,
            paidCommission: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        });
        return { id: docRef.id, trackingToken };
    },

    getAffiliatesByCompany: async (companyId) => {
        const q = query(
            collection(db, 'affiliates'),
            where('companyId', '==', companyId),
            orderBy('createdAt', 'desc')
        );
        const snapshot = await getDocs(q);
        return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    },

    getAffiliateByToken: async (token) => {
        const q = query(
            collection(db, 'affiliates'),
            where('trackingToken', '==', token)
        );
        const snapshot = await getDocs(q);
        if (snapshot.empty) return null;
        const docSnap = snapshot.docs[0];
        return { id: docSnap.id, ...docSnap.data() };
    },

    updateAffiliate: async (id, data) => {
        const ref = doc(db, 'affiliates', id);
        await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
    },

    toggleAffiliateStatus: async (id, currentStatus) => {
        const ref = doc(db, 'affiliates', id);
        await updateDoc(ref, {
            status: currentStatus === 'active' ? 'inactive' : 'active',
            updatedAt: serverTimestamp()
        });
    },

    // ========================
    //        COUPONS
    // ========================

    createCoupon: async (data) => {
        const docRef = await addDoc(collection(db, 'coupons'), {
            ...data,
            usageCount: 0,
            isActive: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        });
        return { id: docRef.id };
    },

    getCouponsByCompany: async (companyId) => {
        const q = query(
            collection(db, 'coupons'),
            where('companyId', '==', companyId),
            orderBy('createdAt', 'desc')
        );
        const snapshot = await getDocs(q);
        return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    },

    getCouponsByAffiliate: async (affiliateId, companyId) => {
        const q = query(
            collection(db, 'coupons'),
            where('affiliateId', '==', affiliateId),
            where('companyId', '==', companyId)
        );
        const snapshot = await getDocs(q);
        return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    },

    validateCoupon: async (code, companyId) => {
        const q = query(
            collection(db, 'coupons'),
            where('companyId', '==', companyId),
            where('code', '==', code.toUpperCase()),
            where('isActive', '==', true)
        );
        const snapshot = await getDocs(q);
        if (snapshot.empty) return { valid: false, error: 'كود الكوبون غير صالح' };

        const coupon = { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };

        // Check max usage
        if (coupon.maxUsage && coupon.usageCount >= coupon.maxUsage) {
            return { valid: false, error: 'تم استنفاد عدد مرات استخدام هذا الكوبون' };
        }

        // Check expiry
        if (coupon.expiryDate) {
            const expiry = coupon.expiryDate.toDate ? coupon.expiryDate.toDate() : new Date(coupon.expiryDate);
            if (expiry < new Date()) {
                return { valid: false, error: 'انتهت صلاحية هذا الكوبون' };
            }
        }

        return { valid: true, coupon };
    },

    updateCoupon: async (id, data) => {
        const ref = doc(db, 'coupons', id);
        await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
    },

    deleteCoupon: async (id) => {
        const ref = doc(db, 'coupons', id);
        await deleteDoc(ref);
    },

    toggleCouponStatus: async (id, currentStatus) => {
        const ref = doc(db, 'coupons', id);
        await updateDoc(ref, {
            isActive: !currentStatus,
            updatedAt: serverTimestamp()
        });
    },

    // ========================
    //      COMMISSIONS
    // ========================

    createCommission: async (data) => {
        // Create commission record
        const docRef = await addDoc(collection(db, 'commissions'), {
            ...data,
            status: 'pending',
            expenseId: null,
            createdAt: serverTimestamp()
        });

        // Update coupon usage count
        if (data.couponId) {
            const couponRef = doc(db, 'coupons', data.couponId);
            await updateDoc(couponRef, { usageCount: increment(1) });
        }

        // Update affiliate totals
        if (data.affiliateId) {
            const affRef = doc(db, 'affiliates', data.affiliateId);
            await updateDoc(affRef, {
                totalOrders: increment(1),
                totalCommission: increment(data.commissionAmount),
                updatedAt: serverTimestamp()
            });
        }

        return { id: docRef.id };
    },

    getCommissionsByAffiliate: async (affiliateId, companyId) => {
        const q = query(
            collection(db, 'commissions'),
            where('affiliateId', '==', affiliateId),
            where('companyId', '==', companyId),
            orderBy('createdAt', 'desc')
        );
        const snapshot = await getDocs(q);
        return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    },

    getCommissionsByCompany: async (companyId) => {
        const q = query(
            collection(db, 'commissions'),
            where('companyId', '==', companyId),
            orderBy('createdAt', 'desc')
        );
        const snapshot = await getDocs(q);
        return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    },

    /**
     * Process affiliate commission for an order
     * @param {Object} order The complete order document
     * @param {Object} appliedCoupon The coupon object (null if none)
     * @param {number} baseFinalTotal The total before coupon discount
     * @param {Object} userProfile Current user
     */
    processCommission: async (order, appliedCoupon, baseFinalTotal, userProfile) => {
        try {
            if (!userProfile?.companyId) return false;

            // Fetch the customer doc to check for boundReferrer and visitCount
            let customerDoc = null;
            if (order.customerId) {
                const custRef = doc(db, 'customers', order.customerId);
                const custSnap = await getDoc(custRef);
                if (custSnap.exists()) {
                    customerDoc = custSnap.data();
                }
            }

            let affiliateIdToReward = null;
            let couponIdUsed = null;
            let rateToUse = 0;
            let typeToUse = 'percentage';
            let isFirstTimeForThisReferral = true;

            // SCENARIO 1: Direct Coupon Attached to Order
            if (appliedCoupon) {
                affiliateIdToReward = appliedCoupon.affiliateId;
                couponIdUsed = appliedCoupon.id;

                if (customerDoc && customerDoc.visitCount > 1) {
                    isFirstTimeForThisReferral = false;
                }

                if (isFirstTimeForThisReferral) {
                    rateToUse = appliedCoupon.commissionRate;
                    typeToUse = 'percentage'; // Base coupons are always percentage initially
                } else {
                    if (appliedCoupon.isPartner && appliedCoupon.subsequentCommissionRate > 0) {
                        rateToUse = appliedCoupon.subsequentCommissionRate;
                        typeToUse = appliedCoupon.subsequentCommissionType;
                    } else {
                        return false; // Not a partner or no subsequent rate
                    }
                }
            }
            // SCENARIO 2: No direct coupon, but Customer is Bound to a Partner Affiliate
            else if (customerDoc && customerDoc.boundReferrer && customerDoc.boundReferrer.type === 'affiliate') {
                const boundData = customerDoc.boundReferrer;
                const now = new Date().getTime();

                // Check if binding has expired
                if (boundData.expiryDate && now <= boundData.expiryDate) {
                    // We need to fetch the affiliate's partner settings. 
                    // Since settings are stored on the coupon, we'll find the active partner coupon for this affiliate.
                    const couponsSnap = await getDocs(
                        query(
                            collection(db, 'coupons'),
                            where('affiliateId', '==', boundData.id),
                            where('isPartner', '==', true),
                            where('isActive', '==', true)
                        )
                    );

                    if (!couponsSnap.empty) {
                        const partnerCoupon = couponsSnap.docs[0].data();

                        if (partnerCoupon.subsequentCommissionRate > 0) {
                            affiliateIdToReward = boundData.id;
                            couponIdUsed = couponsSnap.docs[0].id; // Optional: attribute to the coupon, or null
                            rateToUse = partnerCoupon.subsequentCommissionRate;
                            typeToUse = partnerCoupon.subsequentCommissionType;
                            isFirstTimeForThisReferral = false; // Always subsequent for bound visits
                        }
                    }
                }
            }

            // Exits if no reward identified
            if (!affiliateIdToReward || !rateToUse || rateToUse <= 0) return false;

            // Check if commission for this order already exists to prevent duplicates
            const existingQ = query(
                collection(db, 'commissions'),
                where('companyId', '==', userProfile.companyId),
                where('orderId', '==', order.orderId || order.id)
            );
            const snaps = await getDocs(existingQ);
            if (!snaps.empty) {
                console.log('Affiliate Commission already exists for this order.');
                return false;
            }

            // Calculate amount
            let commAmount = 0;
            if (typeToUse === 'percentage') {
                commAmount = baseFinalTotal * (rateToUse / 100);
            } else {
                commAmount = Number(rateToUse);
            }

            if (commAmount <= 0) return false;

            const commissionRecord = {
                companyId: userProfile.companyId,
                affiliateId: affiliateIdToReward,
                couponId: couponIdUsed,
                orderId: order.orderId || order.id,
                orderTotal: order.financials?.total || baseFinalTotal,
                commissionRate: rateToUse,
                commissionRateType: typeToUse,
                commissionAmount: commAmount,
                commissionType: isFirstTimeForThisReferral ? 'first_time' : 'subsequent_partner',
                status: 'pending',
                expenseId: null,
                createdAt: serverTimestamp()
            };

            await addDoc(collection(db, 'commissions'), commissionRecord);

            // Update coupon usage count if a coupon was DIRECTLY used right now
            if (appliedCoupon && couponIdUsed) {
                const couponRef = doc(db, 'coupons', couponIdUsed);
                await updateDoc(couponRef, { usageCount: increment(1) }).catch(() => { });
            }

            // Update affiliate totals
            const affRef = doc(db, 'affiliates', affiliateIdToReward);
            await updateDoc(affRef, {
                totalOrders: increment(1),
                totalCommission: increment(commAmount),
                updatedAt: serverTimestamp()
            }).catch(() => { });

            console.log("Affiliate Commission Generated:", commAmount, isFirstTimeForThisReferral ? "(First Time)" : "(Subsequent Partner)");
            return true;

        } catch (error) {
            console.error("Error processing Affiliate commission:", error);
            return false;
        }
    },

    /**
     * Pay commission — marks commissions as paid + creates an expense record
     * @param {string} affiliateId
     * @param {number} amount - total amount being paid
     * @param {string[]} commissionIds - IDs of commission records to mark as paid
     * @param {object} context - { companyId, branchId, userId, userName }
     */
    payCommission: async (affiliateId, amount, commissionIds, context) => {
        // 1. Create expense record
        const expenseRef = await addDoc(collection(db, 'expenses'), {
            amount,
            category: 'commissions',
            description: `عمولة مسوق - ${context.affiliateName || ''}`,
            branchId: context.branchId,
            date: new Date().toISOString().split('T')[0],
            companyId: context.companyId,
            createdBy: context.userId,
            createdByName: context.userName,
            createdAt: serverTimestamp()
        });

        // 2. Mark each commission as paid + link expense
        for (const commId of commissionIds) {
            const commRef = doc(db, 'commissions', commId);
            await updateDoc(commRef, {
                status: 'paid',
                expenseId: expenseRef.id
            });
        }

        // 3. Update affiliate paidCommission
        const affRef = doc(db, 'affiliates', affiliateId);
        await updateDoc(affRef, {
            paidCommission: increment(amount),
            updatedAt: serverTimestamp()
        });

        return { expenseId: expenseRef.id };
    },

    // ========================
    //   PORTAL (Public Access)
    // ========================

    getPortalData: async (token) => {
        // Get affiliate by token
        const affiliate = await affiliateService.getAffiliateByToken(token);
        if (!affiliate) return null;

        // Get commissions and coupons independently — don't fail if one fails
        let commissions = [];
        let coupons = [];

        try {
            commissions = await affiliateService.getCommissionsByAffiliate(affiliate.id, affiliate.companyId);
        } catch (e) {
            console.error('Failed to load commissions:', e);
        }

        try {
            coupons = await affiliateService.getCouponsByAffiliate(affiliate.id);
        } catch (e) {
            console.error('Failed to load coupons:', e);
        }

        return { affiliate, commissions, coupons };
    }
};
