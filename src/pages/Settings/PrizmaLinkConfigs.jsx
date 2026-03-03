import React, { useState, useEffect } from 'react';
import { Container, Card, Table, Button, Modal, Form, Badge, Spinner, Row, Col } from 'react-bootstrap';
import { collection, query, getDocs, doc, setDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';
import { Link2, Edit2, ShieldCheck, Activity } from 'lucide-react';

const PrizmaLinkConfigs = () => {
    const { userProfile, currentUser } = useAuth();
    const [clinics, setClinics] = useState([]);
    const [configs, setConfigs] = useState({});
    const [loading, setLoading] = useState(true);

    // Modal State
    const [showModal, setShowModal] = useState(false);
    const [selectedClinic, setSelectedClinic] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        patientDiscountRate: 0,
        patientDiscountType: 'percentage',
        clinicCommissionRate: 0,
        clinicCommissionType: 'percentage',
        isActive: true,
        isPartner: false,
        partnerDurationMonths: 12,
        subsequentCommissionType: 'percentage',
        subsequentCommissionRate: 0
    });

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchData();
        }
    }, [userProfile]);

    const fetchData = async () => {
        setLoading(true);
        try {
            // 1. Fetch all system clinics
            const clinicsSnap = await getDocs(collection(db, 'clinics'));
            const clinicsData = clinicsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            // 2. Fetch this shop's specific configs for these clinics
            const configsSnap = await getDocs(
                collection(db, `companies/${userProfile.companyId}/prizma_configs`)
            );

            const configsMap = {};
            configsSnap.docs.forEach(doc => {
                configsMap[doc.id] = doc.data(); // doc.id is the clinicId
            });

            setClinics(clinicsData);
            setConfigs(configsMap);
        } catch (error) {
            console.error("Error fetching Prizma Link data:", error);
            toast.error("فشل تحميل بيانات العيادات.");
        }
        setLoading(false);
    };

    const handleOpenModal = (clinic) => {
        setSelectedClinic(clinic);

        // Load existing config if available, otherwise defaults
        const existingConfig = configs[clinic.id];

        setFormData({
            patientDiscountRate: existingConfig?.patientDiscountRate || 0,
            patientDiscountType: existingConfig?.patientDiscountType || 'percentage',
            clinicCommissionRate: existingConfig?.clinicCommissionRate || 0,
            clinicCommissionType: existingConfig?.clinicCommissionType || 'percentage',
            isActive: existingConfig?.isActive ?? true,
            isPartner: existingConfig?.isPartner || false,
            partnerDurationMonths: existingConfig?.partnerDurationMonths || 12,
            subsequentCommissionType: existingConfig?.subsequentCommissionType || 'percentage',
            subsequentCommissionRate: existingConfig?.subsequentCommissionRate || 0
        });

        setShowModal(true);
    };

    const handleSave = async () => {
        if (!selectedClinic) return;
        setSubmitting(true);

        try {
            const configRef = doc(db, `companies/${userProfile.companyId}/prizma_configs`, selectedClinic.id);

            const configData = {
                clinicId: selectedClinic.id,
                clinicName: selectedClinic.name,
                patientDiscountRate: Number(formData.patientDiscountRate),
                patientDiscountType: formData.patientDiscountType,
                clinicCommissionRate: Number(formData.clinicCommissionRate),
                clinicCommissionType: formData.clinicCommissionType,
                isActive: formData.isActive,
                isPartner: formData.isPartner,
                partnerDurationMonths: formData.isPartner ? Number(formData.partnerDurationMonths) : 0,
                subsequentCommissionType: formData.subsequentCommissionType,
                subsequentCommissionRate: formData.isPartner ? Number(formData.subsequentCommissionRate) : 0,
                updatedAt: serverTimestamp(),
                updatedBy: currentUser.uid
            };

            await setDoc(configRef, configData);

            // Update local state
            setConfigs(prev => ({
                ...prev,
                [selectedClinic.id]: configData
            }));

            toast.success('تم حفظ إعدادات الإحالة بنجاح');
            setShowModal(false);
        } catch (error) {
            console.error("Error saving config:", error);
            toast.error("حدث خطأ أثناء حفظ الإعدادات");
        }

        setSubmitting(false);
    };

    if (loading) {
        return <div className="text-center p-5"><Spinner animation="border" variant="primary" /></div>;
    }

    return (
        <Container fluid className="p-4" dir="rtl">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <div>
                    <h3 className="mb-1 text-primary fw-bold">
                        <Link2 size={28} className="me-2" />
                        إعدادات ربط العيادات (Prizma Link)
                    </h3>
                    <p className="text-muted mb-0">حدد نسبة الخصم للمريض وعمولة العيادة لكل جهة محولة على حدة.</p>
                </div>
            </div>

            <Card className="shadow-sm border-0">
                <Card.Body className="p-0">
                    <Table hover responsive className="mb-0 align-middle">
                        <thead className="table-light">
                            <tr>
                                <th>اسم العيادة / المركز</th>
                                <th>رقم الهاتف</th>
                                <th>حالة الربط</th>
                                <th>خصم المريض المحول</th>
                                <th>عمولة العيادة (الأرباح)</th>
                                <th className="text-end">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {clinics.map(clinic => {
                                const config = configs[clinic.id];
                                const isLinked = config && config.isActive;

                                return (
                                    <tr key={clinic.id}>
                                        <td className="fw-bold">{clinic.name}</td>
                                        <td className="text-muted">{clinic.phone || '-'}</td>
                                        <td>
                                            {isLinked ? (
                                                <Badge bg="success" className="d-inline-flex align-items-center">
                                                    <ShieldCheck size={14} className="me-1" /> مفعل
                                                </Badge>
                                            ) : (
                                                <Badge bg="secondary" className="d-inline-flex align-items-center">
                                                    <Activity size={14} className="me-1" /> غير محدد
                                                </Badge>
                                            )}
                                        </td>
                                        <td>
                                            {isLinked ? (
                                                <span className="text-success fw-bold">
                                                    {config.patientDiscountRate} {config.patientDiscountType === 'percentage' ? '%' : 'ج.م'}
                                                </span>
                                            ) : '-'}
                                        </td>
                                        <td>
                                            {isLinked ? (
                                                <div className="d-flex flex-column">
                                                    <span className="text-primary fw-bold">
                                                        الأولى: {config.clinicCommissionRate} {config.clinicCommissionType === 'percentage' ? '%' : 'ج.م'}
                                                    </span>
                                                    {config.isPartner && config.subsequentCommissionRate > 0 && (
                                                        <span className="text-muted small">
                                                            التالية: {config.subsequentCommissionRate} {config.subsequentCommissionType === 'percentage' ? '%' : 'ج.م'}
                                                        </span>
                                                    )}
                                                </div>
                                            ) : '-'}
                                        </td>
                                        <td className="text-end">
                                            <Button
                                                variant={isLinked ? "outline-primary" : "primary"}
                                                size="sm"
                                                onClick={() => handleOpenModal(clinic)}
                                            >
                                                <Edit2 size={16} className="me-1" />
                                                {isLinked ? 'تعديل الاتفاقية' : 'تفعيل الربط'}
                                            </Button>
                                        </td>
                                    </tr>
                                );
                            })}

                            {clinics.length === 0 && (
                                <tr>
                                    <td colSpan="6" className="text-center py-5 text-muted">
                                        لا توجد عيادات مسجلة في النظام بعد. (يتم تسجيل العيادات بواسطة الإدارة العليا)
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </Card.Body>
            </Card>

            {/* Configuration Modal */}
            <Modal show={showModal} onHide={() => !submitting && setShowModal(false)} size="lg" dir="rtl">
                <Modal.Header closeButton>
                    <Modal.Title className="text-primary">
                        <Link2 size={24} className="me-2" />
                        إعدادات الإحالة: {selectedClinic?.name}
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Form>
                        <Form.Check
                            type="switch"
                            id="active-switch"
                            label="تفعيل استقبال الحالات من هذه العيادة (حساب العمولات/الخصم)"
                            checked={formData.isActive}
                            onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                            className="mb-4 fw-bold text-primary fs-6"
                        />

                        {formData.isActive && (
                            <Row className="g-4">
                                <Col md={6}>
                                    <div className="p-4 border rounded-3 bg-light h-100 border-success border-bottom-0 border-top-0 border-end-0 border-4">
                                        <h6 className="fw-bold text-success mb-3">خصم المريض (Patient Discount)</h6>
                                        <p className="text-muted small mb-3">هذا الخصم سيتم تطبيقه تلقائياً على فاتورة المريض عندما يأتي من هذه العيادة.</p>

                                        <Form.Group className="mb-3">
                                            <Form.Label className="small fw-bold">نوع الخصم</Form.Label>
                                            <Form.Select
                                                value={formData.patientDiscountType}
                                                onChange={e => setFormData({ ...formData, patientDiscountType: e.target.value })}
                                            >
                                                <option value="percentage">نسبة مئوية من إجمالي الفاتورة (%)</option>
                                                <option value="fixed">مبلغ ثابت يُقرأ كخصم (ج.م)</option>
                                            </Form.Select>
                                        </Form.Group>

                                        <Form.Group>
                                            <Form.Label className="small fw-bold">قيمة الخصم</Form.Label>
                                            <Form.Control
                                                type="number"
                                                min="0"
                                                value={formData.patientDiscountRate}
                                                onChange={e => setFormData({ ...formData, patientDiscountRate: e.target.value })}
                                            />
                                        </Form.Group>
                                    </div>
                                </Col>

                                <Col md={6}>
                                    <div className="p-4 border rounded-3 bg-light h-100 border-primary border-bottom-0 border-top-0 border-end-0 border-4">
                                        <h6 className="fw-bold text-primary mb-3">عمولة العيادة (Clinic Commission)</h6>
                                        <p className="text-muted small mb-3">هذه العمولة سيتم تسجيلها في حساب الطبيب عند اكتمال دفع فاتورة المريض بالكامل.</p>

                                        <Form.Group className="mb-3">
                                            <Form.Label className="small fw-bold">طريقة حساب العمولة</Form.Label>
                                            <Form.Select
                                                value={formData.clinicCommissionType}
                                                onChange={e => setFormData({ ...formData, clinicCommissionType: e.target.value })}
                                            >
                                                <option value="percentage">نسبة مئوية من إجمالي الفاتورة (%)</option>
                                                <option value="fixed">مبلغ ثابت مكافأة لكل إحالة ناجحة (ج.م)</option>
                                            </Form.Select>
                                        </Form.Group>

                                        <Form.Group>
                                            <Form.Label className="small fw-bold">قيمة العمولة لـ {selectedClinic?.name}</Form.Label>
                                            <Form.Control
                                                type="number"
                                                min="0"
                                                value={formData.clinicCommissionRate}
                                                onChange={e => setFormData({ ...formData, clinicCommissionRate: e.target.value })}
                                            />
                                        </Form.Group>

                                        <hr className="my-3" />

                                        <Form.Check
                                            type="switch"
                                            id="partner-switch"
                                            label="تفعيل نظام الشراكة (عمولات متكررة)"
                                            checked={formData.isPartner}
                                            onChange={(e) => setFormData({ ...formData, isPartner: e.target.checked })}
                                            className="mb-3 fw-bold text-info"
                                        />

                                        {formData.isPartner && (
                                            <div className="p-3 bg-white border border-info rounded">
                                                <Form.Group className="mb-3">
                                                    <Form.Label className="small fw-bold text-info">مدة الارتباط بالشريك</Form.Label>
                                                    <Form.Select
                                                        size="sm"
                                                        value={formData.partnerDurationMonths}
                                                        onChange={e => setFormData({ ...formData, partnerDurationMonths: e.target.value })}
                                                    >
                                                        <option value="12">سنة واحدة (12 شهر)</option>
                                                        <option value="24">سنتين (24 شهر)</option>
                                                        <option value="36">3 سنوات (36 شهر)</option>
                                                        <option value="60">5 سنوات (60 شهر)</option>
                                                    </Form.Select>
                                                    <Form.Text className="text-muted" style={{ fontSize: '0.75rem' }}>خلال هذه المدة، أي طلب يقوم به العميل سيتم احتساب هذه العمولة للطبيب.</Form.Text>
                                                </Form.Group>

                                                <Form.Group className="mb-2">
                                                    <Form.Label className="small fw-bold">نوع العمولة المتكررة (التالية)</Form.Label>
                                                    <Form.Select
                                                        size="sm"
                                                        value={formData.subsequentCommissionType}
                                                        onChange={e => setFormData({ ...formData, subsequentCommissionType: e.target.value })}
                                                    >
                                                        <option value="percentage">نسبة مئوية من إجمالي الفاتورة (%)</option>
                                                        <option value="fixed">مبلغ ثابت للطلبات اللاحقة (ج.م)</option>
                                                    </Form.Select>
                                                </Form.Group>

                                                <Form.Group>
                                                    <Form.Label className="small fw-bold">قيمة العمولة لـ {selectedClinic?.name}</Form.Label>
                                                    <Form.Control
                                                        size="sm"
                                                        type="number"
                                                        min="0"
                                                        value={formData.subsequentCommissionRate}
                                                        onChange={e => setFormData({ ...formData, subsequentCommissionRate: e.target.value })}
                                                    />
                                                </Form.Group>
                                            </div>
                                        )}
                                    </div>
                                </Col>
                            </Row>
                        )}
                    </Form>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowModal(false)} disabled={submitting}>
                        إلغاء
                    </Button>
                    <Button variant="primary" onClick={handleSave} disabled={submitting}>
                        {submitting ? <Spinner size="sm" /> : 'حفظ الإعدادات'}
                    </Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default PrizmaLinkConfigs;
