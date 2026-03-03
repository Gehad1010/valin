import React, { useState, useEffect } from 'react';
import { Container, Table, Button, Modal, Form, Badge, FloatingLabel, Spinner, InputGroup } from 'react-bootstrap';
import { Plus, Copy, ToggleLeft, ToggleRight, Megaphone, DollarSign } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { affiliateService } from '../../services/affiliateService';
import { PERMISSIONS } from '../../constants/permissions';
import { toast } from 'react-toastify';

const AffiliateManagement = () => {
    const { userProfile, hasPermission } = useAuth();
    const [affiliates, setAffiliates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [showPayModal, setShowPayModal] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [selectedAffiliate, setSelectedAffiliate] = useState(null);
    const [pendingCommissions, setPendingCommissions] = useState([]);
    const [formData, setFormData] = useState({ name: '', phone: '', email: '' });

    const canManage = hasPermission(PERMISSIONS.MANAGE_MARKETING);

    useEffect(() => {
        fetchAffiliates();
    }, []);

    const fetchAffiliates = async () => {
        try {
            const data = await affiliateService.getAffiliatesByCompany(userProfile.companyId);
            setAffiliates(data);
        } catch (error) {
            console.error('Error fetching affiliates:', error);
            toast.error('حدث خطأ في تحميل المسوقين');
        }
        setLoading(false);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!formData.name || !formData.phone) {
            toast.error('يرجى إدخال الاسم ورقم الموبايل');
            return;
        }
        setSubmitting(true);
        try {
            await affiliateService.createAffiliate({
                ...formData,
                companyId: userProfile.companyId
            });
            toast.success('تم إضافة المسوق بنجاح');
            setShowModal(false);
            setFormData({ name: '', phone: '', email: '' });
            fetchAffiliates();
        } catch (error) {
            console.error('Error creating affiliate:', error);
            toast.error('حدث خطأ أثناء الحفظ');
        }
        setSubmitting(false);
    };

    const handleToggleStatus = async (affiliate) => {
        try {
            await affiliateService.toggleAffiliateStatus(affiliate.id, affiliate.status);
            toast.success(affiliate.status === 'active' ? 'تم تعطيل المسوق' : 'تم تفعيل المسوق');
            fetchAffiliates();
        } catch (error) {
            toast.error('حدث خطأ');
        }
    };

    const copyTrackingLink = (token) => {
        const link = `${window.location.origin}/affiliate/${token}`;
        navigator.clipboard.writeText(link);
        toast.success('تم نسخ رابط التتبع');
    };

    const handleOpenPayModal = async (affiliate) => {
        setSelectedAffiliate(affiliate);
        try {
            const commissions = await affiliateService.getCommissionsByAffiliate(affiliate.id, userProfile.companyId);
            const pending = commissions.filter(c => c.status === 'pending');
            setPendingCommissions(pending);
            setShowPayModal(true);
        } catch (error) {
            toast.error('حدث خطأ في تحميل العمولات');
        }
    };

    const handlePayCommission = async () => {
        if (!selectedAffiliate || pendingCommissions.length === 0) return;
        setSubmitting(true);
        try {
            const totalAmount = pendingCommissions.reduce((sum, c) => sum + c.commissionAmount, 0);
            const commissionIds = pendingCommissions.map(c => c.id);

            await affiliateService.payCommission(
                selectedAffiliate.id,
                totalAmount,
                commissionIds,
                {
                    companyId: userProfile.companyId,
                    branchId: userProfile.branchId,
                    userId: userProfile.id,
                    userName: userProfile.name,
                    affiliateName: selectedAffiliate.name
                }
            );

            toast.success(`تم دفع ${totalAmount.toFixed(2)} ج.م كعمولة وتم تسجيلها في المصروفات`);
            setShowPayModal(false);
            fetchAffiliates();
        } catch (error) {
            console.error('Error paying commission:', error);
            toast.error('حدث خطأ أثناء دفع العمولة');
        }
        setSubmitting(false);
    };

    const formatCurrency = (val) => (val || 0).toFixed(2) + ' ج.م';

    if (loading) {
        return (
            <Container className="py-4 text-center">
                <Spinner animation="border" variant="primary" />
            </Container>
        );
    }

    return (
        <Container className="py-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h4 className="mb-0"><Megaphone size={22} className="me-2" />إدارة المسوقين</h4>
                {canManage && (
                    <Button variant="primary" onClick={() => setShowModal(true)}>
                        <Plus size={16} className="me-1" /> إضافة مسوق
                    </Button>
                )}
            </div>

            {affiliates.length === 0 ? (
                <div className="text-center text-muted py-5">
                    <Megaphone size={48} className="mb-3 opacity-50" />
                    <p>لا يوجد مسوقين حتى الآن</p>
                    {canManage && (
                        <Button variant="outline-primary" onClick={() => setShowModal(true)}>
                            إضافة أول مسوق
                        </Button>
                    )}
                </div>
            ) : (
                <div className="table-responsive">
                    <Table hover className="align-middle">
                        <thead>
                            <tr>
                                <th>الاسم</th>
                                <th>الموبايل</th>
                                <th>الحالة</th>
                                <th>الطلبات</th>
                                <th>العمولة المستحقة</th>
                                <th>المدفوع</th>
                                <th>المتبقي</th>
                                <th>إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {affiliates.map(aff => {
                                const remaining = (aff.totalCommission || 0) - (aff.paidCommission || 0);
                                return (
                                    <tr key={aff.id}>
                                        <td className="fw-semibold">{aff.name}</td>
                                        <td>{aff.phone}</td>
                                        <td>
                                            <Badge bg={aff.status === 'active' ? 'success' : 'secondary'}>
                                                {aff.status === 'active' ? 'فعال' : 'معطل'}
                                            </Badge>
                                        </td>
                                        <td>{aff.totalOrders || 0}</td>
                                        <td>{formatCurrency(aff.totalCommission)}</td>
                                        <td>{formatCurrency(aff.paidCommission)}</td>
                                        <td className={remaining > 0 ? 'text-danger fw-bold' : ''}>
                                            {formatCurrency(remaining)}
                                        </td>
                                        <td>
                                            <div className="d-flex gap-1">
                                                <Button
                                                    size="sm"
                                                    variant="outline-primary"
                                                    title="نسخ رابط التتبع"
                                                    onClick={() => copyTrackingLink(aff.trackingToken)}
                                                >
                                                    <Copy size={14} />
                                                </Button>
                                                {canManage && (
                                                    <>
                                                        <Button
                                                            size="sm"
                                                            variant={aff.status === 'active' ? 'outline-warning' : 'outline-success'}
                                                            title={aff.status === 'active' ? 'تعطيل' : 'تفعيل'}
                                                            onClick={() => handleToggleStatus(aff)}
                                                        >
                                                            {aff.status === 'active' ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                                                        </Button>
                                                        {remaining > 0 && (
                                                            <Button
                                                                size="sm"
                                                                variant="outline-success"
                                                                title="دفع العمولة"
                                                                onClick={() => handleOpenPayModal(aff)}
                                                            >
                                                                <DollarSign size={14} />
                                                            </Button>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </Table>
                </div>
            )}

            {/* Add Affiliate Modal */}
            <Modal show={showModal} onHide={() => setShowModal(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>إضافة مسوق جديد</Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleSave}>
                    <Modal.Body>
                        <FloatingLabel label="اسم المسوق *" className="mb-3">
                            <Form.Control
                                type="text"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                required
                            />
                        </FloatingLabel>
                        <FloatingLabel label="رقم الموبايل *" className="mb-3">
                            <Form.Control
                                type="tel"
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                required
                            />
                        </FloatingLabel>
                        <FloatingLabel label="البريد الإلكتروني (اختياري)" className="mb-3">
                            <Form.Control
                                type="email"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            />
                        </FloatingLabel>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setShowModal(false)}>إلغاء</Button>
                        <Button variant="primary" type="submit" disabled={submitting}>
                            {submitting ? <Spinner size="sm" /> : 'حفظ'}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>

            {/* Pay Commission Modal */}
            <Modal show={showPayModal} onHide={() => setShowPayModal(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>دفع عمولة — {selectedAffiliate?.name}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {pendingCommissions.length === 0 ? (
                        <p className="text-muted text-center">لا توجد عمولات معلقة</p>
                    ) : (
                        <>
                            <Table size="sm" bordered>
                                <thead>
                                    <tr>
                                        <th>الطلب</th>
                                        <th>إجمالي الطلب</th>
                                        <th>النسبة</th>
                                        <th>العمولة</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {pendingCommissions.map(c => (
                                        <tr key={c.id}>
                                            <td>{c.orderId || '-'}</td>
                                            <td>{formatCurrency(c.orderTotal)}</td>
                                            <td>{c.commissionRate}%</td>
                                            <td className="fw-bold">{formatCurrency(c.commissionAmount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                            <div className="bg-light p-3 rounded text-center">
                                <strong>الإجمالي: </strong>
                                <span className="text-success fw-bold fs-5">
                                    {formatCurrency(pendingCommissions.reduce((s, c) => s + c.commissionAmount, 0))}
                                </span>
                            </div>
                            <p className="text-muted small mt-2 mb-0">
                                * سيتم تسجيل المبلغ تلقائياً في المصروفات بفئة "عمولات"
                            </p>
                        </>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowPayModal(false)}>إلغاء</Button>
                    {pendingCommissions.length > 0 && (
                        <Button variant="success" onClick={handlePayCommission} disabled={submitting}>
                            {submitting ? <Spinner size="sm" /> : 'تأكيد الدفع'}
                        </Button>
                    )}
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default AffiliateManagement;
