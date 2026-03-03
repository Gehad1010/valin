import React, { useState, useEffect } from 'react';
import { Container, Card, Table, Form, Button, Row, Col, Badge, Modal } from 'react-bootstrap';
import { collection, query, where, getDocs, limit, doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Search, User, Eye, Link2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';

// Check if birthday is within the next 30 days
const isBirthdaySoon = (dob) => {
    if (!dob) return false;
    try {
        const dobDate = typeof dob === 'string' ? new Date(dob) : (dob.toDate ? dob.toDate() : new Date(dob));
        if (isNaN(dobDate.getTime())) return false;
        const today = new Date();
        const birthday = new Date(today.getFullYear(), dobDate.getMonth(), dobDate.getDate());
        if (birthday < today) birthday.setFullYear(birthday.getFullYear() + 1);
        const daysUntil = Math.ceil((birthday - today) / (1000 * 60 * 60 * 24));
        return daysUntil <= 30;
    } catch (e) { return false; }
};

// Check if exam is overdue (more than 1 year since last exam)
const isExamDue = (lastExamDate) => {
    if (!lastExamDate) return false;
    try {
        const d = lastExamDate.toDate ? lastExamDate.toDate() : new Date(lastExamDate);
        if (isNaN(d.getTime())) return false;
        const oneYearAgo = new Date();
        oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
        return d < oneYearAgo;
    } catch (e) { return false; }
};

const Customers = () => {
    const { userProfile } = useAuth();
    const [customers, setCustomers] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(false);

    // Referral Assignment State
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [partnerClinics, setPartnerClinics] = useState([]);
    const [partnerAffiliates, setPartnerAffiliates] = useState([]);
    const [assignForm, setAssignForm] = useState({ type: 'clinic', id: '' });
    const [assigning, setAssigning] = useState(false);

    // Mapping state for UI display
    const [referrerMap, setReferrerMap] = useState({});

    const fetchCustomers = async (search = '') => {
        if (!userProfile?.companyId) return;
        setLoading(true);
        try {
            let q;
            const customersRef = collection(db, 'customers');

            if (search) {
                q = query(
                    customersRef,
                    where('companyId', '==', userProfile.companyId),
                    where('phone', '>=', search),
                    where('phone', '<=', search + '\uf8ff'),
                    limit(50)
                );
            } else {
                q = query(
                    customersRef,
                    where('companyId', '==', userProfile.companyId),
                    limit(50)
                );
            }

            const snapshot = await getDocs(q);
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            data.sort((a, b) => {
                const dateA = a.updatedAt?.toDate?.() || new Date(0);
                const dateB = b.updatedAt?.toDate?.() || new Date(0);
                return dateB - dateA;
            });
            setCustomers(data);
        } catch (error) {
            console.error("Error fetching customers:", error);
        }
        setLoading(false);
    };

    const fetchPartnerOptions = async () => {
        if (!userProfile?.companyId) return;
        try {
            // Fetch partner clinics
            const clinicsSnap = await getDocs(
                query(collection(db, `companies/${userProfile.companyId}/prizma_configs`), where('isPartner', '==', true), where('isActive', '==', true))
            );
            const clinics = clinicsSnap.docs.map(d => ({ ...d.data(), type: 'clinic' }));

            // Fetch partner affiliates (via coupons)
            const couponsSnap = await getDocs(
                query(collection(db, 'affiliate_coupons'), where('companyId', '==', userProfile.companyId), where('isPartner', '==', true), where('isActive', '==', true))
            );

            // For affiliates, we want to fetch the affiliate name, but for now we'll just use the coupon code as a representation
            const affiliates = couponsSnap.docs.map(d => ({
                id: d.data().affiliateId,
                name: `كوبون: ${d.data().code}`,
                type: 'affiliate',
                partnerDurationMonths: d.data().partnerDurationMonths
            }));

            // Deduplicate affiliates by ID if multiple coupons exist for same affiliate (rare, but possible)
            const uniqueAffiliatesMap = new Map();
            affiliates.forEach(a => {
                if (!uniqueAffiliatesMap.has(a.id)) uniqueAffiliatesMap.set(a.id, a);
            });
            const uniqueAffiliates = Array.from(uniqueAffiliatesMap.values());

            setPartnerClinics(clinics);
            setPartnerAffiliates(uniqueAffiliates);

            // Build map for UI Display
            const rMap = {};
            clinics.forEach(c => rMap[`clinic_${c.clinicId}`] = { name: c.clinicName, type: 'عيادة' });
            uniqueAffiliates.forEach(a => rMap[`affiliate_${a.id}`] = { name: a.name, type: 'مسوق' });
            setReferrerMap(rMap);

        } catch (error) {
            console.error("Error fetching partner options:", error);
        }
    };

    useEffect(() => {
        fetchCustomers();
        fetchPartnerOptions();
    }, [userProfile]);

    const handleSearch = (e) => {
        e.preventDefault();
        fetchCustomers(searchTerm);
    };

    const handleOpenAssignModal = (customer) => {
        setSelectedCustomer(customer);
        setAssignForm({ type: 'clinic', id: '' });
        setShowAssignModal(true);
    };

    const handleAssignReferrer = async () => {
        if (!assignForm.id) {
            toast.warning('يرجى اختيار العيادة أو المسوق');
            return;
        }

        setAssigning(true);
        try {
            let durationMonths = 0;
            if (assignForm.type === 'clinic') {
                const c = partnerClinics.find(x => x.clinicId === assignForm.id);
                durationMonths = c?.partnerDurationMonths || 0;
            } else {
                const a = partnerAffiliates.find(x => x.id === assignForm.id);
                durationMonths = a?.partnerDurationMonths || 0;
            }

            const expiryDate = new Date();
            expiryDate.setMonth(expiryDate.getMonth() + durationMonths);

            const boundReferrer = {
                type: assignForm.type,
                id: assignForm.id,
                expiryDate: expiryDate.getTime()
            };

            await updateDoc(doc(db, 'customers', selectedCustomer.id), { boundReferrer });
            toast.success('تم ربط العميل بنجاح');

            // Update local state
            setCustomers(prev => prev.map(c =>
                c.id === selectedCustomer.id
                    ? { ...c, boundReferrer }
                    : c
            ));

            setShowAssignModal(false);
        } catch (error) {
            console.error(error);
            toast.error('حدث خطأ أثناء الربط');
        }
        setAssigning(false);
    };

    const renderReferrerBadge = (customer) => {
        if (!customer.boundReferrer) {
            return <Badge bg="light" text="dark" className="border">غير مربوط</Badge>;
        }
        const now = new Date().getTime();
        const isExpired = customer.boundReferrer.expiryDate && now > customer.boundReferrer.expiryDate;

        const mapped = referrerMap[`${customer.boundReferrer.type}_${customer.boundReferrer.id}`];
        const name = mapped ? mapped.name : 'جهة غير معروفة';
        const typeLabel = mapped ? mapped.type : customer.boundReferrer.type;

        return (
            <Badge bg={isExpired ? "secondary" : "info"} title={isExpired ? "مدة الارتباط منتهية" : "مرتبط بنظام الشراكة"}>
                {typeLabel}: {name} {isExpired && '(منتهي)'}
            </Badge>
        );
    };

    return (
        <Container fluid className="p-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h3 className="mb-0">سجل العملاء</h3>
            </div>

            <Card className="shadow-sm mb-4">
                <Card.Body>
                    <Form onSubmit={handleSearch}>
                        <Row>
                            <Col md={8}>
                                <Form.Control
                                    type="text"
                                    placeholder="بحث برقم الموبايل..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </Col>
                            <Col md={4}>
                                <Button type="submit" variant="primary" className="w-100">
                                    <Search size={18} className="me-2" />
                                    بحث
                                </Button>
                            </Col>
                        </Row>
                    </Form>
                </Card.Body>
            </Card>

            <Card className="shadow-sm">
                <Card.Body>
                    <div className="table-responsive">
                        <Table hover className="align-middle">
                            <thead className="bg-light">
                                <tr>
                                    <th>العميل</th>
                                    <th>رقم الموبايل</th>
                                    <th>آخر زيارة</th>
                                    <th>عدد الزيارات</th>
                                    <th>طبيب/جهة الربط</th>
                                    <th>تنبيهات</th>
                                    <th>إجراءات</th>
                                </tr>
                            </thead>
                            <tbody>
                                {customers.length > 0 ? (
                                    customers.map(customer => (
                                        <tr key={customer.id}>
                                            <td>
                                                <div className="d-flex align-items-center">
                                                    <div className="bg-light rounded-circle p-2 me-2">
                                                        <User size={20} className="text-primary" />
                                                    </div>
                                                    <span className="fw-bold">{customer.name}</span>
                                                </div>
                                            </td>
                                            <td>{customer.phone}</td>
                                            <td>
                                                {customer.lastExamDate?.toDate ? customer.lastExamDate.toDate().toLocaleDateString('ar-EG') : '-'}
                                            </td>
                                            <td>{customer.visitCount || 0}</td>
                                            <td>{renderReferrerBadge(customer)}</td>
                                            <td>
                                                {isBirthdaySoon(customer.dob || customer.birthDate) && (
                                                    <Badge bg="info" className="me-1" title="عيد ميلاد قريب">🎂 عيد ميلاد</Badge>
                                                )}
                                                {isExamDue(customer.lastExamDate) && (
                                                    <Badge bg="danger" className="me-1" title="موعد الفحص متأخر">🔔 فحص متأخر</Badge>
                                                )}
                                                {!isBirthdaySoon(customer.dob || customer.birthDate) && !isExamDue(customer.lastExamDate) && (
                                                    <span className="text-muted">-</span>
                                                )}
                                            </td>
                                            <td>
                                                <div className="d-flex gap-2">
                                                    <Link to={`/customers/${customer.id}`} className="btn btn-sm btn-outline-primary">
                                                        <Eye size={16} /> عرض
                                                    </Link>
                                                    {!customer.boundReferrer && (
                                                        <Button variant="outline-success" size="sm" onClick={() => handleOpenAssignModal(customer)} title="ربط المريض بطبيب معين أو مسوق">
                                                            <Link2 size={16} /> ربط
                                                        </Button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="7" className="text-center py-4 text-muted">
                                            {loading ? 'جاري التحميل...' : 'لا يوجد عملاء'}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </Table>
                    </div>
                </Card.Body>
            </Card>

            {/* Assign Referral Modal */}
            <Modal show={showAssignModal} onHide={() => setShowAssignModal(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title className="fs-5">
                        <Link2 size={20} className="me-2 text-primary" />
                        ربط العميل بجهة (عيادة / مسوق)
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body className="bg-light">
                    <p className="text-muted small">
                        سيتم ربط المريض <strong>{selectedCustomer?.name}</strong> بهذه الجهة، وسيتم حساب العمولات تلقائياً في طلباته القادمة وفقاً لمدة الارتباط.
                    </p>
                    <Form.Group className="mb-3">
                        <Form.Label className="fw-bold">نوع الجهة</Form.Label>
                        <Form.Select
                            value={assignForm.type}
                            onChange={e => setAssignForm({ ...assignForm, type: e.target.value, id: '' })}
                        >
                            <option value="clinic">عيادة (Prizma Link)</option>
                            <option value="affiliate">مسوق (كوبون)</option>
                        </Form.Select>
                    </Form.Group>

                    <Form.Group className="mb-3">
                        <Form.Label className="fw-bold">الجهة (الطبيب / المسوق)</Form.Label>
                        <Form.Select
                            value={assignForm.id}
                            onChange={e => setAssignForm({ ...assignForm, id: e.target.value })}
                        >
                            <option value="">-- اختر --</option>
                            {assignForm.type === 'clinic' && partnerClinics.map(c => (
                                <option key={c.clinicId} value={c.clinicId}>{c.clinicName} (شراكة لـ {c.partnerDurationMonths} شهر)</option>
                            ))}
                            {assignForm.type === 'affiliate' && partnerAffiliates.map(a => (
                                <option key={a.id} value={a.id}>{a.name} (شراكة لـ {a.partnerDurationMonths} شهر)</option>
                            ))}
                        </Form.Select>
                        {assignForm.type === 'clinic' && partnerClinics.length === 0 && (
                            <Form.Text className="text-danger flex mt-1">لا توجد عيادات مفعل لها نظام الشراكة حالياً.</Form.Text>
                        )}
                        {assignForm.type === 'affiliate' && partnerAffiliates.length === 0 && (
                            <Form.Text className="text-danger flex mt-1">لا يوجد مسوقين مفعل لهم نظام الشراكة حالياً.</Form.Text>
                        )}
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowAssignModal(false)} disabled={assigning}>إلغاء</Button>
                    <Button variant="success" onClick={handleAssignReferrer} disabled={assigning}>
                        {assigning ? 'جاري الربط...' : 'تأكيد الربط'}
                    </Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default Customers;
