import React, { useState, useEffect } from 'react';
import { Container, Table, Button, Modal, Form, Badge, FloatingLabel, Spinner } from 'react-bootstrap';
import { Plus, Ticket, ToggleLeft, ToggleRight, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { affiliateService } from '../../services/affiliateService';
import { PERMISSIONS } from '../../constants/permissions';
import { toast } from 'react-toastify';

const CouponManagement = () => {
    const { userProfile, hasPermission } = useAuth();
    const [coupons, setCoupons] = useState([]);
    const [affiliates, setAffiliates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        code: '',
        affiliateId: '',
        discountType: 'percentage',
        discountValue: '',
        commissionRate: '',
        maxUsage: '',
        expiryDate: '',
        isPartner: false,
        partnerDurationMonths: 12,
        subsequentCommissionType: 'percentage',
        subsequentCommissionRate: ''
    });

    const canManage = hasPermission(PERMISSIONS.MANAGE_MARKETING);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [couponsData, affiliatesData] = await Promise.all([
                affiliateService.getCouponsByCompany(userProfile.companyId),
                affiliateService.getAffiliatesByCompany(userProfile.companyId)
            ]);
            setCoupons(couponsData);
            setAffiliates(affiliatesData);
        } catch (error) {
            console.error('Error fetching data:', error);
            toast.error('حدث خطأ في تحميل البيانات');
        }
        setLoading(false);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!formData.code || !formData.affiliateId || !formData.discountValue || !formData.commissionRate) {
            toast.error('يرجى ملء جميع الحقول المطلوبة');
            return;
        }
        setSubmitting(true);
        try {
            const dataToSave = {
                code: formData.code.toUpperCase().trim(),
                affiliateId: formData.affiliateId,
                discountType: formData.discountType,
                discountValue: parseFloat(formData.discountValue),
                commissionRate: parseFloat(formData.commissionRate),
                maxUsage: formData.maxUsage ? parseInt(formData.maxUsage) : null,
                expiryDate: formData.expiryDate || null,
                companyId: userProfile.companyId,
                isPartner: formData.isPartner,
                partnerDurationMonths: formData.isPartner ? parseInt(formData.partnerDurationMonths) : 0,
                subsequentCommissionType: formData.subsequentCommissionType,
                subsequentCommissionRate: formData.isPartner && formData.subsequentCommissionRate ? parseFloat(formData.subsequentCommissionRate) : 0
            };

            if (editingId) {
                await affiliateService.updateCoupon(editingId, dataToSave);
                toast.success('تم تحديث الكوبون بنجاح');
            } else {
                await affiliateService.createCoupon(dataToSave);
                toast.success('تم إنشاء الكوبون بنجاح');
            }

            closeModal();
            fetchData();
        } catch (error) {
            console.error('Error saving coupon:', error);
            toast.error('حدث خطأ أثناء الحفظ');
        }
        setSubmitting(false);
    };

    const handleEdit = (coupon) => {
        const expiry = coupon.expiryDate?.toDate
            ? coupon.expiryDate.toDate().toISOString().split('T')[0]
            : (coupon.expiryDate ? new Date(coupon.expiryDate).toISOString().split('T')[0] : '');

        setFormData({
            code: coupon.code || '',
            affiliateId: coupon.affiliateId || '',
            discountType: coupon.discountType || 'percentage',
            discountValue: coupon.discountValue || '',
            commissionRate: coupon.commissionRate || '',
            maxUsage: coupon.maxUsage || '',
            expiryDate: expiry,
            isPartner: coupon.isPartner || false,
            partnerDurationMonths: coupon.partnerDurationMonths || 12,
            subsequentCommissionType: coupon.subsequentCommissionType || 'percentage',
            subsequentCommissionRate: coupon.subsequentCommissionRate || ''
        });
        setEditingId(coupon.id);
        setShowModal(true);
    };

    const handleDelete = async (coupon) => {
        if (window.confirm(`هل أنت متأكد من حذف الكوبون '${coupon.code}'؟`)) {
            try {
                await affiliateService.deleteCoupon(coupon.id);
                toast.success('تم حذف الكوبون بنجاح');
                fetchData();
            } catch (error) {
                console.error('Error deleting coupon:', error);
                toast.error('حدث خطأ أثناء الحذف');
            }
        }
    };

    const closeModal = () => {
        setShowModal(false);
        setEditingId(null);
        setFormData({ code: '', affiliateId: '', discountType: 'percentage', discountValue: '', commissionRate: '', maxUsage: '', expiryDate: '', isPartner: false, partnerDurationMonths: 12, subsequentCommissionType: 'percentage', subsequentCommissionRate: '' });
    };

    const handleToggle = async (coupon) => {
        try {
            await affiliateService.toggleCouponStatus(coupon.id, coupon.isActive);
            toast.success(coupon.isActive ? 'تم تعطيل الكوبون' : 'تم تفعيل الكوبون');
            fetchData();
        } catch (error) {
            toast.error('حدث خطأ');
        }
    };

    const getAffiliateName = (id) => {
        const aff = affiliates.find(a => a.id === id);
        return aff ? aff.name : '-';
    };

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
                <h4 className="mb-0"><Ticket size={22} className="me-2" />إدارة الكوبونات</h4>
                {canManage && (
                    <Button variant="primary" onClick={() => { setEditingId(null); setShowModal(true); }} disabled={affiliates.length === 0}>
                        <Plus size={16} className="me-1" /> إنشاء كوبون
                    </Button>
                )}
            </div>

            {affiliates.length === 0 && (
                <div className="alert alert-info">
                    يجب إضافة مسوق أولاً قبل إنشاء كوبونات. اذهب إلى صفحة <strong>المسوقين</strong> لإضافة مسوق.
                </div>
            )}

            {coupons.length === 0 ? (
                <div className="text-center text-muted py-5">
                    <Ticket size={48} className="mb-3 opacity-50" />
                    <p>لا يوجد كوبونات حتى الآن</p>
                </div>
            ) : (
                <div className="table-responsive">
                    <Table hover className="align-middle">
                        <thead>
                            <tr>
                                <th>الكود</th>
                                <th>المسوق</th>
                                <th>الخصم</th>
                                <th>العمولة</th>
                                <th>الاستخدام</th>
                                <th>الحالة</th>
                                <th>إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {coupons.map(c => (
                                <tr key={c.id}>
                                    <td>
                                        <code className="bg-light px-2 py-1 rounded fw-bold">{c.code}</code>
                                    </td>
                                    <td>{getAffiliateName(c.affiliateId)}</td>
                                    <td>
                                        {c.discountType === 'percentage'
                                            ? `${c.discountValue}%`
                                            : `${c.discountValue} ج.م`}
                                    </td>
                                    <td>
                                        <div className="d-flex flex-column">
                                            <span>الأولى: {c.commissionRate}%</span>
                                            {c.isPartner && c.subsequentCommissionRate > 0 && (
                                                <span className="text-muted small">
                                                    التالية: {c.subsequentCommissionRate} {c.subsequentCommissionType === 'percentage' ? '%' : 'ج.م'}
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td>
                                        {c.usageCount || 0}
                                        {c.maxUsage ? ` / ${c.maxUsage}` : ''}
                                    </td>
                                    <td>
                                        <Badge bg={c.isActive ? 'success' : 'secondary'}>
                                            {c.isActive ? 'فعال' : 'معطل'}
                                        </Badge>
                                    </td>
                                    <td>
                                        {canManage && (
                                            <div className="d-flex gap-2 justify-content-center">
                                                <Button
                                                    size="sm"
                                                    variant={c.isActive ? 'outline-warning' : 'outline-success'}
                                                    onClick={() => handleToggle(c)}
                                                    title={c.isActive ? 'تعطيل' : 'تفعيل'}
                                                >
                                                    {c.isActive ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline-primary"
                                                    onClick={() => handleEdit(c)}
                                                    title="تعديل"
                                                >
                                                    <Pencil size={14} />
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline-danger"
                                                    onClick={() => handleDelete(c)}
                                                    title="حذف"
                                                >
                                                    <Trash2 size={14} />
                                                </Button>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </Table>
                </div>
            )}

            {/* Create / Edit Coupon Modal */}
            <Modal show={showModal} onHide={closeModal} centered>
                <Modal.Header closeButton>
                    <Modal.Title>{editingId ? 'تعديل الكوبون' : 'إنشاء كوبون جديد'}</Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleSave}>
                    <Modal.Body>
                        <FloatingLabel label="كود الكوبون *" className="mb-3">
                            <Form.Control
                                type="text"
                                value={formData.code}
                                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                                placeholder="مثال: AHMED10"
                                style={{ textTransform: 'uppercase' }}
                                required
                            />
                        </FloatingLabel>

                        <FloatingLabel label="المسوق *" className="mb-3">
                            <Form.Select
                                value={formData.affiliateId}
                                onChange={(e) => setFormData({ ...formData, affiliateId: e.target.value })}
                                required
                            >
                                <option value="">اختر المسوق</option>
                                {affiliates.filter(a => a.status === 'active').map(a => (
                                    <option key={a.id} value={a.id}>{a.name}</option>
                                ))}
                            </Form.Select>
                        </FloatingLabel>

                        <FloatingLabel label="نوع الخصم" className="mb-3">
                            <Form.Select
                                value={formData.discountType}
                                onChange={(e) => setFormData({ ...formData, discountType: e.target.value })}
                            >
                                <option value="percentage">نسبة مئوية (%)</option>
                                <option value="fixed">مبلغ ثابت (ج.م)</option>
                            </Form.Select>
                        </FloatingLabel>

                        <FloatingLabel
                            label={formData.discountType === 'percentage' ? 'نسبة الخصم للعميل (%) *' : 'قيمة الخصم للعميل (ج.م) *'}
                            className="mb-3"
                        >
                            <Form.Control
                                type="number"
                                step="0.1"
                                min="0"
                                max={formData.discountType === 'percentage' ? '100' : undefined}
                                value={formData.discountValue}
                                onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })}
                                required
                            />
                        </FloatingLabel>

                        <FloatingLabel label="نسبة العمولة للمسوق (%) *" className="mb-3">
                            <Form.Control
                                type="number"
                                step="0.1"
                                min="0"
                                max="100"
                                value={formData.commissionRate}
                                onChange={(e) => setFormData({ ...formData, commissionRate: e.target.value })}
                                required
                            />
                        </FloatingLabel>

                        <FloatingLabel label="الحد الأقصى للاستخدام (اختياري)" className="mb-3">
                            <Form.Control
                                type="number"
                                min="1"
                                value={formData.maxUsage}
                                onChange={(e) => setFormData({ ...formData, maxUsage: e.target.value })}
                            />
                        </FloatingLabel>

                        <FloatingLabel label="تاريخ الانتهاء (اختياري)" className="mb-3">
                            <Form.Control
                                type="date"
                                value={formData.expiryDate}
                                onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                            />
                        </FloatingLabel>

                        <hr className="my-3" />

                        <Form.Check
                            type="switch"
                            id="partner-switch"
                            label="تفعيل نظام الشراكة لهذا الكوبون (عمولات متكررة)"
                            checked={formData.isPartner}
                            onChange={(e) => setFormData({ ...formData, isPartner: e.target.checked })}
                            className="mb-3 fw-bold text-info"
                        />

                        {formData.isPartner && (
                            <div className="p-3 bg-light border border-info rounded mb-3">
                                <FloatingLabel label="مدة الارتباط (بالشهور)" className="mb-3">
                                    <Form.Select
                                        value={formData.partnerDurationMonths}
                                        onChange={e => setFormData({ ...formData, partnerDurationMonths: e.target.value })}
                                    >
                                        <option value="12">سنة واحدة (12 شهر)</option>
                                        <option value="24">سنتين (24 شهر)</option>
                                        <option value="36">3 سنوات (36 شهر)</option>
                                        <option value="60">5 سنوات (60 شهر)</option>
                                    </Form.Select>
                                </FloatingLabel>

                                <FloatingLabel label="نوع العمولة اللاحقة" className="mb-3">
                                    <Form.Select
                                        value={formData.subsequentCommissionType}
                                        onChange={e => setFormData({ ...formData, subsequentCommissionType: e.target.value })}
                                    >
                                        <option value="percentage">نسبة مئوية (%)</option>
                                        <option value="fixed">مبلغ ثابت (ج.م)</option>
                                    </Form.Select>
                                </FloatingLabel>

                                <FloatingLabel label="قيمة العمولة اللاحقة *" className="mb-3">
                                    <Form.Control
                                        type="number"
                                        step="0.1"
                                        min="0"
                                        value={formData.subsequentCommissionRate}
                                        onChange={e => setFormData({ ...formData, subsequentCommissionRate: e.target.value })}
                                        required={formData.isPartner}
                                    />
                                </FloatingLabel>
                            </div>
                        )}
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={closeModal}>إلغاء</Button>
                        <Button variant="primary" type="submit" disabled={submitting}>
                            {submitting ? <Spinner size="sm" /> : (editingId ? 'حفظ التغييرات' : 'إنشاء الكوبون')}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        </Container>
    );
};

export default CouponManagement;
