import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Container, Card, Table, Button, Badge, Row, Col, Modal, Form } from 'react-bootstrap';
import { collection, getDocs, doc, setDoc, updateDoc, serverTimestamp, query, orderBy, addDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Plus, Edit, Shield, Activity, Users, MapPin, Link as LinkIcon } from 'lucide-react';
import { toast } from 'react-toastify';

const AdminClinics = () => {
    const { currentUser } = useAuth();
    const navigate = useNavigate();
    const [clinics, setClinics] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        email: '',
        address: '',
        status: 'active',
        subscription: {
            plan: 'basic',
            startDate: '',
            endDate: '',
        },
        prizmaLink: {
            patientDiscountRate: 0,
            patientDiscountType: 'percentage', // 'percentage' || 'fixed'
            clinicCommissionRate: 0,
            clinicCommissionType: 'percentage', // 'percentage' || 'fixed'
        }
    });

    useEffect(() => {
        fetchClinics();
    }, []);

    const fetchClinics = async () => {
        setLoading(true);
        try {
            const q = query(collection(db, 'clinics'), orderBy('createdAt', 'desc'));
            const snap = await getDocs(q);
            setClinics(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (error) {
            console.error("Error fetching clinics:", error);
            toast.error("فشل تحميل قائمة العيادات");
        }
        setLoading(false);
    };

    const handleOpenModal = (clinic = null) => {
        if (clinic) {
            setEditing(clinic);
            setFormData({
                name: clinic.name || '',
                phone: clinic.phone || '',
                email: clinic.email || '',
                address: clinic.address || '',
                status: clinic.status || 'active',
                subscription: {
                    plan: clinic.subscription?.plan || 'basic',
                    startDate: safeDate(clinic.subscription?.startDate)?.toISOString().split('T')[0] || '',
                    endDate: safeDate(clinic.subscription?.endDate)?.toISOString().split('T')[0] || '',
                }
            });
        } else {
            setEditing(null);
            const today = new Date().toISOString().split('T')[0];
            const nextYear = new Date();
            nextYear.setFullYear(nextYear.getFullYear() + 1);
            setFormData({
                name: '', phone: '', email: '', address: '', status: 'active',
                subscription: {
                    plan: 'basic',
                    startDate: today,
                    endDate: nextYear.toISOString().split('T')[0]
                }
            });
        }
        setShowModal(true);
    };

    const handleSave = async () => {
        if (!currentUser) {
            toast.error('خطأ: غير مسجل دخول');
            return;
        }

        if (!formData.name) {
            toast.error('اسم العيادة مطلوب');
            return;
        }

        setSubmitting(true);

        try {
            const startDate = formData.subscription.startDate ? new Date(formData.subscription.startDate) : null;
            const endDate = formData.subscription.endDate ? new Date(formData.subscription.endDate) : null;

            const clinicData = {
                name: formData.name,
                phone: formData.phone,
                email: formData.email,
                address: formData.address,
                status: formData.status,
                subscription: {
                    ...formData.subscription,
                    startDate: startDate,
                    endDate: endDate,
                },
                updatedAt: serverTimestamp(),
            };

            if (editing) {
                await updateDoc(doc(db, 'clinics', editing.id), clinicData);
                toast.success('تم تحديث بيانات العيادة بنجاح');
            } else {
                const newRef = doc(collection(db, 'clinics'));
                await setDoc(newRef, {
                    ...clinicData,
                    createdAt: serverTimestamp(),
                    createdBy: currentUser.uid
                });
                toast.success('تم إضافة العيادة بنجاح');
            }
            setShowModal(false);
            fetchClinics();
        } catch (error) {
            console.error("Error saving clinic:", error);
            toast.error('حدث خطأ أثناء الحفظ: ' + error.message);
        }
        setSubmitting(false);
    };

    const safeDate = (val) => {
        if (!val) return null;
        if (typeof val.toDate === 'function') return val.toDate();
        if (val instanceof Date) return val;
        return new Date(val);
    };

    const getStatusBadge = (status, endDate) => {
        if (status === 'suspended') return <Badge bg="danger">موقوفة</Badge>;
        const end = safeDate(endDate);
        if (end && end < new Date()) return <Badge bg="warning" text="dark">منتهية</Badge>;
        return <Badge bg="success">نشطة</Badge>;
    };

    if (loading) return <div className="text-center p-5">جاري التحميل...</div>;

    return (
        <Container fluid className="p-4" dir="rtl">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h3 className="mb-0">
                    <Activity size={24} className="me-2 text-primary" />
                    إدارة تراخيص العيادات
                </h3>
                <Button onClick={() => handleOpenModal()}>
                    <Plus size={18} className="me-2" />
                    إضافة عيادة جديدة
                </Button>
            </div>

            <Card className="shadow-sm border-0">
                <Card.Body className="p-0">
                    <Table hover responsive className="mb-0 align-middle">
                        <thead className="table-light">
                            <tr>
                                <th>العيادة</th>
                                <th>بيانات الاتصال</th>
                                <th>الصلاحية</th>
                                <th>الحالة</th>
                                <th>إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {clinics.map(c => (
                                <tr key={c.id}>
                                    <td>
                                        <div className="d-flex align-items-center">
                                            <div className="bg-light p-2 rounded me-3 text-primary">
                                                <Activity size={20} />
                                            </div>
                                            <div className="fw-bold">{c.name}</div>
                                        </div>
                                    </td>
                                    <td>
                                        <div className="small text-muted">
                                            <div>{c.phone || '-'}</div>
                                            <div>{c.email || '-'}</div>
                                        </div>
                                    </td>
                                    <td>
                                        <div className="small">
                                            <div className="text-muted">من: {safeDate(c.subscription?.startDate)?.toLocaleDateString('ar-EG') || '-'}</div>
                                            <div className={c.subscription?.endDate && safeDate(c.subscription.endDate) < new Date() ? 'text-danger fw-bold' : ''}>
                                                إلى: {safeDate(c.subscription?.endDate)?.toLocaleDateString('ar-EG') || 'مدى الحياة'}
                                            </div>
                                        </div>
                                    </td>
                                    <td>{getStatusBadge(c.status, c.subscription?.endDate)}</td>
                                    <td>
                                        <Button variant="light" size="sm" className="text-primary hover-bg-primary-subtle" onClick={() => handleOpenModal(c)}>
                                            <Edit size={16} />
                                        </Button>
                                        <Button variant="light" size="sm" className="text-success hover-bg-success-subtle ms-1" onClick={() => navigate(`/users?clinicId=${c.id}&clinicName=${encodeURIComponent(c.name)}`)}>
                                            <Users size={16} />
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                            {clinics.length === 0 && (
                                <tr>
                                    <td colSpan="5" className="text-center py-5 text-muted">لم يتم إضافة أي عيادات بعد</td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </Card.Body>
            </Card>

            {/* Add/Edit Modal */}
            <Modal show={showModal} onHide={() => setShowModal(false)} size="lg" centered dir="rtl">
                <Modal.Header closeButton>
                    <Modal.Title>{editing ? 'تعديل بيانات العيادة' : 'إضافة عيادة جديدة'}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Form>
                        <h6 className="mb-3 text-primary"><Activity size={16} className="me-2" />بيانات العيادة الأساسية</h6>
                        <Row className="mb-3">
                            <Col md={12}>
                                <Form.Group className="mb-3">
                                    <Form.Label>اسم العيادة / الطبيب <span className="text-danger">*</span></Form.Label>
                                    <Form.Control type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>رقم الهاتف</Form.Label>
                                    <Form.Control type="text" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>البريد الإلكتروني</Form.Label>
                                    <Form.Control type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} />
                                </Form.Group>
                            </Col>
                            <Col md={12}>
                                <Form.Group className="mb-3">
                                    <Form.Label>العنوان</Form.Label>
                                    <Form.Control type="text" value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} />
                                </Form.Group>
                            </Col>
                        </Row>

                        <hr />
                        <h6 className="mb-3 text-primary"><Shield size={16} className="me-2" />تفاصيل الترخيص والاشتراك</h6>

                        <Row className="mb-3">
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>خطة الاشتراك</Form.Label>
                                    <Form.Select value={formData.subscription.plan} onChange={e => setFormData(p => ({ ...p, subscription: { ...p.subscription, plan: e.target.value } }))}>
                                        <option value="basic">أساسي (Basic)</option>
                                        <option value="pro">برو (Pro)</option>
                                    </Form.Select>
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>الحالة</Form.Label>
                                    <Form.Select value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value })}>
                                        <option value="active">نشطة (Active)</option>
                                        <option value="suspended">موقوفة (Suspended)</option>
                                    </Form.Select>
                                </Form.Group>
                            </Col>
                        </Row>

                        <Row>
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>تاريخ البدء</Form.Label>
                                    <Form.Control
                                        type="date"
                                        value={formData.subscription.startDate}
                                        onChange={e => setFormData(p => ({ ...p, subscription: { ...p.subscription, startDate: e.target.value } }))}
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>تاريخ الانتهاء</Form.Label>
                                    <Form.Control
                                        type="date"
                                        value={formData.subscription.endDate}
                                        onChange={e => setFormData(p => ({ ...p, subscription: { ...p.subscription, endDate: e.target.value } }))}
                                    />
                                </Form.Group>
                            </Col>
                        </Row>

                    </Form>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowModal(false)}>إلغاء</Button>
                    <Button variant="primary" onClick={handleSave} disabled={submitting}>
                        {submitting ? 'جاري الحفظ...' : 'حفظ البيانات'}
                    </Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default AdminClinics;
