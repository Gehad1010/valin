import React, { useState, useEffect } from 'react';
import { Container, Card, Row, Col, Form, Button, Alert, Modal } from 'react-bootstrap';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Star, Save, HelpCircle } from 'lucide-react';
import { toast } from 'react-toastify';

const CustomerTrackingSettings = () => {
    const { userProfile } = useAuth();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [showReviewHelp, setShowReviewHelp] = useState(false);

    const [customerTracking, setCustomerTracking] = useState({
        googleMapsUrl: '',
        reviewCouponCode: '',
        reviewDiscountValue: 0,
        reviewDiscountType: 'percentage',
    });

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchSettings();
        }
    }, [userProfile]);

    const fetchSettings = async () => {
        setLoading(true);
        try {
            const companyRef = doc(db, 'companies', userProfile.companyId);
            const companySnap = await getDoc(companyRef);
            if (companySnap.exists()) {
                const data = companySnap.data();
                if (data.customerTracking) {
                    setCustomerTracking(data.customerTracking);
                }
            }
        } catch (error) {
            console.error("Error fetching settings:", error);
        }
        setLoading(false);
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const companyRef = doc(db, 'companies', userProfile.companyId);
            await updateDoc(companyRef, {
                customerTracking: customerTracking,
                updatedAt: serverTimestamp(),
            });
            setSaved(true);
            toast.success('تم حفظ إعدادات العملاء بنجاح');
            setTimeout(() => setSaved(false), 3000);
        } catch (error) {
            console.error("Error saving settings:", error);
            toast.error('حدث خطأ أثناء الحفظ');
        }
        setSaving(false);
    };

    if (loading) return <div className="text-center p-5">جاري التحميل...</div>;

    return (
        <Container fluid className="p-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h3 className="mb-0">
                    <Star size={24} className="me-2 text-warning" />
                    واجهة العملاء والتقييمات
                </h3>
                <Button variant="primary" onClick={handleSave} disabled={saving}>
                    <Save size={18} className="me-2" />
                    {saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
                </Button>
            </div>

            {saved && <Alert variant="success" className="mb-3">✅ تم حفظ الإعدادات بنجاح</Alert>}

            <Card className="shadow-sm border-0 mt-3">
                <Card.Body>
                    <h5 className="mb-4 text-primary">إعدادات رابط تتبع الطلب ومكافآت التقييم</h5>
                    <p className="text-muted mb-4" style={{ fontSize: 14 }}>
                        هذه الإعدادات تتحكم في الصفحة التي يراها العميل عند الضغط على "رابط التتبع".
                        يمكنك تحفيز العملاء على ترك تقييم إيجابي 5 نجوم على خرائط جوجل مقابل منحهم كود خصم لزيارتهم القادمة.
                    </p>
                    <Row>
                        <Col md={12}>
                            <Form.Group className="mb-3">
                                <div className="d-flex align-items-center mb-2">
                                    <Form.Label className="fw-bold mb-0">رابط التقييم المباشر على خرائط جوجل</Form.Label>
                                    <Button variant="link" className="p-0 ms-2 text-decoration-none d-flex align-items-center" onClick={() => setShowReviewHelp(true)}>
                                        <HelpCircle size={16} className="me-1" />
                                        كيف أحصل على الرابط المباشر للتقييم؟
                                    </Button>
                                </div>
                                <Form.Control
                                    type="url"
                                    value={customerTracking.googleMapsUrl}
                                    onChange={e => setCustomerTracking(p => ({ ...p, googleMapsUrl: e.target.value }))}
                                    placeholder="https://g.page/r/..."
                                />
                                <Form.Text className="text-muted">للحصول على رابط يفتح شاشة التقييم مباشرة: اذهب لحسابك في Google My Business واضغط على "Ask for reviews" أو "الحصول على مزيد من المراجعات" وانسخ الرابط القصير.</Form.Text>
                            </Form.Group>
                        </Col>
                        <Col md={4}>
                            <Form.Group className="mb-3">
                                <Form.Label className="fw-bold">كود الخصم (مكافأة التقييم)</Form.Label>
                                <Form.Control
                                    type="text"
                                    value={customerTracking.reviewCouponCode}
                                    onChange={e => setCustomerTracking(p => ({ ...p, reviewCouponCode: e.target.value.toUpperCase() }))}
                                    placeholder="مثال: REVIEW5"
                                    style={{ textTransform: 'uppercase' }}
                                />
                                <Form.Text className="text-muted">يظهر للعميل كهدية فقط بعد ضغطه على رابط التقييم الخاص بجوجل.</Form.Text>
                            </Form.Group>
                        </Col>
                        <Col md={4}>
                            <Form.Group className="mb-3">
                                <Form.Label className="fw-bold">نوع الخصم</Form.Label>
                                <Form.Select
                                    value={customerTracking.reviewDiscountType}
                                    onChange={e => setCustomerTracking(p => ({ ...p, reviewDiscountType: e.target.value }))}
                                >
                                    <option value="percentage">نسبة مئوية (%)</option>
                                    <option value="fixed">مبلغ ثابت (ج.م)</option>
                                </Form.Select>
                            </Form.Group>
                        </Col>
                        <Col md={4}>
                            <Form.Group className="mb-3">
                                <Form.Label className="fw-bold">قيمة الخصم</Form.Label>
                                <Form.Control
                                    type="number"
                                    min={0}
                                    value={customerTracking.reviewDiscountValue}
                                    onChange={e => setCustomerTracking(p => ({ ...p, reviewDiscountValue: parseFloat(e.target.value) || 0 }))}
                                />
                            </Form.Group>
                        </Col>
                    </Row>
                </Card.Body>
            </Card>

            {/* Help Modal for Google Review Link */}
            <Modal show={showReviewHelp} onHide={() => setShowReviewHelp(false)} size="lg" centered dir="rtl">
                <Modal.Header closeButton>
                    <Modal.Title className="text-primary fw-bold">
                        <Star size={20} className="me-2 mb-1 text-warning" fill="#ffc107" />
                        كيفية الحصول على الرابط المباشر للتقييم
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body className="p-4">
                    <p className="lead mb-4" style={{ fontSize: '1.1rem' }}>
                        لكي يفتح الرابط للمبيعات أو العميل نافذة التقييم وإضافة 5 نجوم مباشرة (بدون الحاجة للبحث عن زر التقييم)، يرجى اتباع هذه الخطوات البسيطة من حسابك:
                    </p>

                    <Row className="mb-4">
                        <Col md={12}>
                            <div className="d-flex align-items-start mb-3">
                                <div className="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center me-3 shadow-sm" style={{ width: 35, height: 35, flexShrink: 0, fontWeight: 'bold' }}>1</div>
                                <div>
                                    <h6 className="fw-bold fs-5 mb-1">افتح صفحة محرك بحث جوجل (Google.com)</h6>
                                    <p className="text-muted mb-0">تأكد من أنك مسجل الدخول بنفس الإيميل (Gmail) الذي تدير به نشاطك التجاري على خرائط جوجل.</p>
                                </div>
                            </div>
                        </Col>
                    </Row>

                    <Row className="mb-4">
                        <Col md={12}>
                            <div className="d-flex align-items-start mb-3">
                                <div className="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center me-3 shadow-sm" style={{ width: 35, height: 35, flexShrink: 0, fontWeight: 'bold' }}>2</div>
                                <div>
                                    <h6 className="fw-bold fs-5 mb-1">ابحث عن اسم محلك، أو اكتب "نشاطي التجاري" (My Business)</h6>
                                    <p className="text-muted mb-0">ستظهر لك لوحة تحكم نشاطك التجاري مباشرة أعلى نتائج البحث.</p>
                                </div>
                            </div>
                        </Col>
                    </Row>

                    <Row className="mb-4">
                        <Col md={12}>
                            <div className="d-flex align-items-start mb-3">
                                <div className="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center me-3 shadow-sm" style={{ width: 35, height: 35, flexShrink: 0, fontWeight: 'bold' }}>3</div>
                                <div>
                                    <h6 className="fw-bold fs-5 mb-2">اضغط على زر "الحصول على مزيد من المراجعات" (Ask for reviews)</h6>
                                    <div className="bg-light p-3 rounded border text-center mb-2">
                                        <Button variant="outline-primary" className="fw-bold pointer-events-none rounded-pill px-4">
                                            <Star size={16} className="me-2" />
                                            الحصول على مزيد من المراجعات
                                        </Button>
                                    </div>
                                    <p className="text-muted mb-0">ستظهر لك نافذة تحتوي على الرابط القصير المباشر، قم بنسخه ولصقه في خانة الإعدادات هنا بالبرنامج.</p>
                                </div>
                            </div>
                        </Col>
                    </Row>

                    <div className="alert alert-warning border text-dark mb-0 d-flex align-items-center">
                        <HelpCircle size={24} className="me-3 text-warning border border-warning rounded-circle p-1" />
                        <div>
                            <strong>ملاحظة هامة:</strong>
                            <br />
                            <small>استخدام الرابط الطويل العادي المنسوخ من أعلى الشاشة (Google Maps) سيفتح خريطة المحل للعميل، ولن يفتح نافذة الـ 5 نجوم مباشرة.</small>
                        </div>
                    </div>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="primary" onClick={() => setShowReviewHelp(false)} className="px-4 fw-bold">
                        فهمت ذلك
                    </Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default CustomerTrackingSettings;
