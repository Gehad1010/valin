import { collection, addDoc, serverTimestamp, getDocs, query, where, Timestamp, doc, getDoc, updateDoc, increment } from 'firebase/firestore';
import { db } from '../lib/firebase';

export const prizmaService = {
    /**
     * Process clinic commission for a fully paid Prizma Link order
     * @param {Object} order The complete order document
     * @param {Object} userProfile Current user executing the payment
     */
    processCommission: async (order, userProfile) => {
        try {
            console.log("--- Prizma Commission Processing Started ---");
            console.log("Order Data:", order.id || order.orderId, "Remaining:", (order.financials?.total || 0) - (order.financials?.deposit || 0));
            if (!order) { throw new Error("TRACE: Failed: No order provided"); }
            if (!userProfile?.companyId) { throw new Error("TRACE: Failed: No user companyId"); }

            // Fetch Shop/Company details to store its name
            let companyName = userProfile.companyName || 'محل بصريات';
            if (!userProfile.companyName) {
                try {
                    const compRef = doc(db, 'companies', userProfile.companyId);
                    const compSnap = await getDoc(compRef);
                    if (compSnap.exists()) {
                        companyName = compSnap.data().name || companyName;
                    }
                } catch (e) {
                    console.error("Error fetching company name", e);
                }
            }

            // Re-verify the order has no remaining balance implicitly
            const remaining = (order.financials?.total || 0) - (order.financials?.deposit || 0);
            if (remaining > 0) { throw new Error(`TRACE: Failed: Order has remaining balance: ${remaining}`); }

            // We need to fetch the customer doc to check for boundReferrer and visitCount
            let customerDoc = null;
            if (order.customerId) {
                const custRef = doc(db, 'customers', order.customerId);
                const custSnap = await getDoc(custRef);
                if (custSnap.exists()) {
                    customerDoc = custSnap.data();
                }
            }

            let pConfig = null;
            let clinicIdToReward = null;
            let doctorIdToReward = null;
            let isFirstTimeForThisReferral = true;

            // SCENARIO 1: Direct Referral Attached to Order
            if (order.prizmaData && order.prizmaData.config) {
                pConfig = order.prizmaData.config;
                clinicIdToReward = order.prizmaData.clinicId;
                doctorIdToReward = order.prizmaData.doctorId;

                // Did this customer already exist AND is this their FIRST time using THIS referral?
                // `isNewCustomer` boolean perfectly resolves race condition with async customer creations.
                if (order.isNewCustomer) {
                    isFirstTimeForThisReferral = true;
                } else if (customerDoc) {
                    // For an existing customer, if this wasn't their very first order, 
                    // they only get the 'subsequent' rate if the clinic is a partner.
                    // Keep in mind `visitCount` might already be 2 here due to recordVisit running asynchronously.
                    if (customerDoc.visitCount > 1) {
                        isFirstTimeForThisReferral = false;
                    }
                }
            }
            // SCENARIO 2: No direct referral, but Customer is Bound to a Partner Clinic
            else if (customerDoc && customerDoc.boundReferrer && customerDoc.boundReferrer.type === 'clinic') {
                const boundData = customerDoc.boundReferrer;
                const now = new Date().getTime();

                // Check if binding has expired
                if (boundData.expiryDate && now <= boundData.expiryDate) {
                    // Fetch the clinic's config to see the subsequent rates
                    const configRef = doc(db, `companies/${userProfile.companyId}/prizma_configs`, boundData.id);
                    const configSnap = await getDoc(configRef);

                    if (configSnap.exists() && configSnap.data().isActive && configSnap.data().isPartner) {
                        pConfig = configSnap.data();
                        clinicIdToReward = boundData.id;
                        doctorIdToReward = 'bound_referral'; // Or fetch original doctor if stored
                        isFirstTimeForThisReferral = false; // Always subsequent for bound visits
                    }
                }
            }

            // If no config found from either scenario, exit
            if (!pConfig || !clinicIdToReward) {
                throw new Error("TRACE: Failed: No valid pConfig or clinicIdToReward found. Possibly no imported referral for this specific order, and no bound clinic found.");
            }

            // Determine which rate and type to use based on scenario
            let rateToUse = 0;
            let typeToUse = 'percentage';

            if (isFirstTimeForThisReferral) {
                rateToUse = pConfig.clinicCommissionRate;
                typeToUse = pConfig.clinicCommissionType;
            } else {
                // Returns user or bound user
                if (pConfig.isPartner && pConfig.subsequentCommissionRate > 0) {
                    rateToUse = pConfig.subsequentCommissionRate;
                    typeToUse = pConfig.subsequentCommissionType;
                } else {
                    throw new Error(`TRACE: Failed: Not a partner or no subsequent rate. isPartner: ${pConfig.isPartner}, rate: ${pConfig.subsequentCommissionRate}`);
                }
            }

            if (!rateToUse || rateToUse <= 0) { throw new Error(`TRACE: Failed: rateToUse is missing or 0 (${rateToUse})`); }

            // Check if commission for this order already exists to prevent duplicates
            const existingQ = query(
                collection(db, 'prizma_commissions'),
                where('companyId', '==', userProfile.companyId),
                where('orderId', '==', order.id || order.orderId)
            );
            const snaps = await getDocs(existingQ);
            if (!snaps.empty) {
                throw new Error('TRACE: Commission already exists for this order.');
            }

            // Calculate amount
            let commAmount = 0;
            if (typeToUse === 'percentage') {
                const orderTotal = order.financials?.finalTotal || order.financials?.total || 0;
                commAmount = orderTotal * (rateToUse / 100);
            } else {
                commAmount = Number(rateToUse);
            }

            if (commAmount <= 0) { throw new Error(`TRACE: Failed: Calculated commission amount is <= 0 (${commAmount})`); }

            const commissionRecord = {
                companyId: userProfile.companyId,
                branchId: userProfile.branchId || null,
                clinicId: clinicIdToReward,
                doctorId: doctorIdToReward,
                patientId: order.customerId || null,
                patientName: order.customer?.name || 'مريض غير معروف',
                companyName: companyName,
                orderId: order.id || order.orderId,
                orderTotal: order.financials?.finalTotal || order.financials?.total || 0,
                commissionAmount: commAmount,
                commissionType: isFirstTimeForThisReferral ? 'first_time' : 'subsequent_partner',
                status: 'pending', // 'pending' (unpaid to clinic), 'paid' (settled with clinic)
                createdAt: serverTimestamp(),
            };

            await addDoc(collection(db, 'prizma_commissions'), commissionRecord);
            console.log("Prizma Link Commission Generated:", commAmount, isFirstTimeForThisReferral ? "(First Time)" : "(Subsequent Partner)");
            return true;

        } catch (error) {
            console.error("Error processing Prizma commission:", error);
            return false;
        }
    },

    /**
     * Pay Prizma commissions — marks commissions as paid + creates an expense record for the store
     * @param {string} clinicName - The name of the clinic to show in the expense description
     * @param {number} amount - total amount being paid
     * @param {string[]} commissionIds - IDs of prizma_commissions records to mark as paid
     * @param {object} context - { companyId, branchId, userId, userName }
     */
    payCommissions: async (clinicName, amount, commissionIds, context) => {
        try {
            // 1. Create expense record
            const expenseRef = await addDoc(collection(db, 'expenses'), {
                amount,
                category: 'commissions',
                description: `سداد عمولات عيادة - ${clinicName || ''}`,
                branchId: context.branchId || null,
                date: new Date().toISOString().split('T')[0],
                companyId: context.companyId,
                createdBy: context.userId,
                createdByName: context.userName,
                createdAt: serverTimestamp()
            });

            // 2. Mark each commission as paid + link expense
            for (const commId of commissionIds) {
                const commRef = doc(db, 'prizma_commissions', commId);
                await updateDoc(commRef, {
                    status: 'paid',
                    expenseId: expenseRef.id,
                    paidAt: serverTimestamp(),
                    paidBy: context.userId
                });
            }

            return { success: true, expenseId: expenseRef.id };
        } catch (error) {
            console.error("Error paying prizma commissions:", error);
            throw error;
        }
    }
};
