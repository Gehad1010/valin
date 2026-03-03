import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container, Row, Col, Card, Table, Button, Badge, Modal, Form, Spinner, ListGroup } from 'react-bootstrap';
import { dbService } from '../../services/db';
import { useAuth } from '../../context/AuthContext';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { ArrowRight, Printer, CheckCircle, CreditCard, Camera, Image as ImageIcon, Upload, Loader, Download, MessageCircle, Link as LinkIcon } from 'lucide-react';
import { toast } from 'react-toastify';
import { prizmaService } from '../../services/prizmaService';
import PrescriptionDisplay from '../../components/Sales/PrescriptionDisplay';

const OrderDetails = () => {
    const { orderId } = useParams();
    const { userProfile } = useAuth();
    const navigate = useNavigate();
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);

    // Payment Modal State
    const [showPayModal, setShowPayModal] = useState(false);
    const [paymentAmount, setPaymentAmount] = useState('');
    const [updating, setUpdating] = useState(false);

    // Image Upload State
    const [uploadingImage, setUploadingImage] = useState(false);
    const [showImageModal, setShowImageModal] = useState({ show: false, url: '' });
    const fileInputRef = React.useRef(null);

    useEffect(() => {
        if (userProfile?.companyId && orderId) {
            fetchOrder();
        }
    }, [orderId, userProfile]);

    const fetchOrder = async () => {
        setLoading(true);
        try {
            const docRef = doc(db, 'orders', orderId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                setOrder({ id: docSnap.id, ...docSnap.data() });
            }
        } catch (error) {
            console.error("Error fetching order:", error);
        }
        setLoading(false);
    };

    const handleAddPayment = async () => {
        if (!paymentAmount || isNaN(paymentAmount) || Number(paymentAmount) <= 0) return;

        const amount = Number(paymentAmount);
        // Validation: Prevent Overpayment
        if (amount > order.financials.remaining) {
            alert(`خطأ: المبلغ المدفوع (${amount}) أكبر من المتبقي (${order.financials.remaining})`);
            return;
        }

        setUpdating(true);
        try {
            const newDeposit = (order.financials.deposit || 0) + amount;
            const newRemaining = (order.financials.total || 0) - newDeposit;

            // Update in Firestore
            await dbService.update('orders', orderId, {
                financials: {
                    ...order.financials,
                    deposit: newDeposit,
                    remaining: newRemaining
                },
                paymentHistory: [
                    ...(order.paymentHistory || []),
                    { date: new Date(), amount: amount, type: 'partial_payment' }
                ]
            });

            // Update Local State
            setOrder(prev => ({
                ...prev,
                financials: {
                    ...prev.financials,
                    deposit: newDeposit,
                    remaining: newRemaining
                }
            }));

            // Process Prizma Commission if fully paid now
            if (newRemaining === 0) {
                try {
                    const tempOrder = {
                        ...order,
                        financials: {
                            ...order.financials,
                            deposit: newDeposit,
                            remaining: newRemaining
                        }
                    };
                    await prizmaService.processCommission(tempOrder, userProfile);
                } catch (err) {
                    console.error("Prizma commission failed:", err);
                }
            }

            setShowPayModal(false);
            setPaymentAmount('');

            // Open Receipt for this payment
            window.open(`/print-receipt/${orderId}?amount=${amount}`, '_blank');

        } catch (error) {
            console.error("Error updating payment:", error);
            alert("حدث خطأ أثناء التحديث");
        }
        setUpdating(false);
    };

    const handleDeliverOrder = async () => {
        if (!window.confirm("هل أنت متأكد من تسليم الطلب للعميل؟")) return;
        setUpdating(true);
        try {
            await dbService.update('orders', orderId, {
                status: 'delivered',
                deliveredAt: new Date()
            });
            setOrder(prev => ({ ...prev, status: 'delivered' }));
        } catch (error) {
            console.error("Delivery Error:", error);
        }
        setUpdating(false);
    };

    const handleImageUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploadingImage(true);
        const toastId = toast.loading("جاري ضغط ورفع الصورة...");
        try {
            const uploaderName = userProfile?.name || 'مستخدم النظام';
            const uploadedImage = await dbService.uploadOrderImage(file, orderId, uploaderName);

            // Update order doc array
            const currentImages = order.images || [];
            const newImages = [...currentImages, uploadedImage];

            await dbService.update('orders', orderId, {
                images: newImages
            });

            setOrder(prev => ({ ...prev, images: newImages }));
            toast.update(toastId, { render: "تم رفع الصورة بنجاح ودمجها بالسجل", type: "success", isLoading: false, autoClose: 3000 });
        } catch (error) {
            console.error("Image upload error:", error);
            toast.update(toastId, { render: "حدث خطأ أثناء رفع الصورة", type: "error", isLoading: false, autoClose: 3000 });
        }
        setUploadingImage(false);
        // reset input so same file can be selected again
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleSendWhatsAppSync = () => {
        if (!order || !order.customer?.phone) {
            toast.error("لا يوجد رقم هاتف مسجل للعميل.");
            return;
        }

        const phone = order.customer.phone.replace(/\D/g, ''); // Extract digits
        let formattedPhone = phone;
        // Basic Egyptian formatting assumption, adjust if needed
        if (formattedPhone.startsWith('01')) formattedPhone = '+2' + formattedPhone;
        else if (formattedPhone.length === 10) formattedPhone = '+20' + formattedPhone;

        // Construct Link
        const baseUrl = window.location.origin;
        const trackingLink = `${baseUrl}/track/${order.trackingToken || orderId}`;

        const message = `أهلاً بك في صفحة تتبع طلبك من مركزنا 👓✨\n\nلرؤية حالة طلبك (رقم: ${order.orderId || orderId})، الفاتورة والصور الخاصة بك في أي وقت، اضغط على الرابط الآمن التالي:\n\n🔗 ${trackingLink}\n\nشكراً لثقتكم بنا!`;

        const waUrl = `https://wa.me/${formattedPhone.replace('+', '')}?text=${encodeURIComponent(message)}`;
        window.open(waUrl, '_blank');
    };

    // Combine Historical Events for Timeline
    const generateTimeline = () => {
        if (!order) return [];
        let events = [];

        // 1. Order Creation
        if (order.orderDate) {
            events.push({
                date: order.orderDate.toDate ? order.orderDate.toDate() : new Date(order.orderDate),
                title: 'إنشاء الطلب',
                desc: `بواسطة: ${order.salesman || 'النظام'}`,
                type: 'created',
                icon: <CheckCircle size={16} />,
                color: 'primary'
            });
        }

        // 2. Payments
        if (order.financials?.deposit > 0 && !order.paymentHistory?.length) {
            const initDate = order.orderDate?.toDate ? order.orderDate.toDate() : new Date(order.orderDate);
            events.push({
                date: initDate,
                title: 'دفعة أولى (عربون)',
                desc: `${order.financials.deposit} ج.م`,
                type: 'payment',
                icon: <CreditCard size={16} />,
                color: 'success'
            });
        }
        if (order.paymentHistory) {
            order.paymentHistory.forEach(pmt => {
                events.push({
                    date: pmt.date?.toDate ? pmt.date.toDate() : new Date(pmt.date),
                    title: 'دفعة نقدية',
                    desc: `${pmt.amount} ج.م`,
                    type: 'payment',
                    icon: <CreditCard size={16} />,
                    color: 'success'
                });
            });
        }

        // 3. Lab Status Updates
        if (order.lab_status === 'sent') {
            const assumedDate = order.updatedAt?.toDate ? order.updatedAt.toDate() : new Date(); // Fallback date
            events.push({
                date: assumedDate,
                title: 'قيد التنفيذ',
                desc: 'تم إرسال الطلب للمعمل',
                type: 'lab',
                icon: <Loader size={16} />,
                color: 'warning'
            });
        } else if (order.lab_status === 'received') {
            const assumedDate = order.updatedAt?.toDate ? order.updatedAt.toDate() : new Date();
            events.push({
                date: assumedDate,
                title: 'جاهز للتسليم',
                desc: 'تم استلام النظارة من المعمل',
                type: 'lab',
                icon: <CheckCircle size={16} />,
                color: 'info'
            });
        }

        if (order.status === 'delivered' && order.deliveredAt) {
            events.push({
                date: order.deliveredAt?.toDate ? order.deliveredAt.toDate() : new Date(order.deliveredAt),
                title: 'مكتمل (مُسلم)',
                desc: 'تم تسليم النظارة للعميل',
                type: 'delivery',
                icon: <CheckCircle size={16} />,
                color: 'dark'
            });
        }

        // 4. Images
        if (order.images && order.images.length > 0) {
            order.images.forEach(img => {
                const imgDate = img.uploadedAt?.toDate ? img.uploadedAt.toDate() : new Date(img.uploadedAt);
                events.push({
                    date: imgDate,
                    title: 'مرفق مصور',
                    desc: `بواسطة: ${img.uploaderName || 'النظام'}`,
                    type: 'image',
                    imageDetails: img,
                    icon: <Camera size={16} />,
                    color: 'secondary'
                });
            });
        }

        // Sort events chronologically (newest first)
        events.sort((a, b) => b.date - a.date);
        return events;
    };

    const timelineEvents = generateTimeline();

    if (loading) return <div className="text-center p-5"><Spinner animation="border" /></div>;
    if (!order) return <div className="text-center p-5">الطلب غير موجود</div>;

    return (
        <Container fluid className="p-4">
            <Button variant="link" className="mb-3 text-decoration-none p-0 fw-bold" onClick={() => navigate('/orders')}>
                <ArrowRight size={18} className="me-2" />
                عودة لقائمة الطلبات
            </Button>

            <div className="d-flex justify-content-between align-items-start mb-4">
                <div>
                    <h4 className="fw-bold mb-1">تفاصيل الطلب: {order.orderId || order.id}</h4>
                    <span className="text-muted">تاريخ الطلب: {order.orderDate?.toDate().toLocaleDateString('en-GB')}</span>
                    {order.trackingToken && (
                        <div className="mt-2 text-primary" style={{ fontSize: '0.85rem' }}>
                            <LinkIcon size={14} className="me-1" />
                            <span className="text-decoration-underline" style={{ cursor: 'pointer' }} onClick={() => {
                                navigator.clipboard.writeText(`${window.location.origin}/track/${order.trackingToken}`);
                                toast.success("تم نسخ رابط التتبع السري");
                            }}>
                                نسخ رابط التتبع للعميل
                            </span>
                        </div>
                    )}
                </div>
                <div className="d-flex gap-2">
                    <Button variant="success" className="bg-success text-white px-3 fw-bold" onClick={handleSendWhatsAppSync} disabled={!order.trackingToken}>
                        <MessageCircle size={18} className="me-2" />
                        إرسال رابط التتبع واتساب
                    </Button>
                    <Button variant="outline-dark" onClick={() => window.open(`/print-order/${order.id}`, '_blank')}>
                        <Printer size={18} className="me-2" />
                        طباعة
                    </Button>

                    {order.status === 'ready' && (
                        <Button variant="outline-warning" onClick={async () => {
                            if (!window.confirm("إعادة الطلب لمرحلة التشغيل / المعمل؟")) return;
                            setUpdating(true);
                            try {
                                await dbService.update('orders', orderId, {
                                    status: 'in_lab',
                                    lab_status: 'sent'
                                });
                                setOrder(prev => ({ ...prev, status: 'in_lab', lab_status: 'sent' }));
                            } catch (error) {
                                console.error("Rollback Error:", error);
                            }
                            setUpdating(false);
                        }} disabled={updating}>
                            إعادة للتشغيل
                        </Button>
                    )}

                    {order.status !== 'delivered' && (
                        <Button variant="success" onClick={handleDeliverOrder} disabled={updating}>
                            <CheckCircle size={18} className="me-2" />
                            تسليم الطلب
                        </Button>
                    )}
                </div>
            </div>

            <Row className="g-4">
                {/* Customer & Prescription Info */}
                <Col md={8}>
                    <Card className="shadow-sm mb-4 border-0">
                        <Card.Header className="bg-white fw-bold">بيانات العميل والقياسات</Card.Header>
                        <Card.Body>
                            <Row className="mb-3">
                                <Col sm={6}><strong>الاسم:</strong> {order.customer?.name}</Col>
                                <Col sm={6}><strong>الهاتف:</strong> {order.customer?.phone}</Col>
                            </Row>

                            {order.prescription && (
                                <div className="mt-3">
                                    <PrescriptionDisplay rx={order.prescription} />
                                </div>
                            )}
                        </Card.Body>
                    </Card>

                    <Card className="shadow-sm border-0">
                        <Card.Header className="bg-white fw-bold">المنتجات</Card.Header>
                        <Card.Body className="p-0">
                            <Table hover className="mb-0">
                                <thead className="table-light">
                                    <tr>
                                        <th>المنتج</th>
                                        <th>الكمية</th>
                                        <th>السعر</th>
                                        <th>الإجمالي</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {order.items?.map((item, idx) => (
                                        <tr key={idx}>
                                            <td>{item.name}</td>
                                            <td>{item.qty}</td>
                                            <td>{item.price}</td>
                                            <td>{item.qty * item.price}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        </Card.Body>
                    </Card>
                </Col>

                {/* Financials Side Panel */}
                <Col md={4}>
                    <Card className="shadow-sm border-0 mb-4">
                        <Card.Header className="bg-white fw-bold text-center">الحسابات</Card.Header>
                        <Card.Body>
                            <div className="d-flex justify-content-between mb-2">
                                <span className="text-muted">الإجمالي الأصلي:</span>
                                <span className="fw-bold fs-5">{order.financials?.grossTotal || order.financials?.total} ج.م</span>
                            </div>

                            {(order.couponDiscount > 0 || order.prizmaDiscount > 0) && (
                                <div className="d-flex justify-content-between mb-2 text-danger">
                                    <span>الخصم المطبق:</span>
                                    <span className="fw-bold fs-6">
                                        - {(order.couponDiscount || 0) + (order.prizmaDiscount || 0)} ج.م
                                    </span>
                                </div>
                            )}

                            <div className="d-flex justify-content-between mb-2">
                                <span className="text-muted">الإجمالي بعد الخصم:</span>
                                <span className="fw-bold fs-5">{order.financials?.total} ج.م</span>
                            </div>
                            <div className="d-flex justify-content-between mb-2">
                                <span className="text-success">المدفوع (عربون):</span>
                                <span className="fw-bold text-success">{order.financials?.deposit} ج.م</span>
                            </div>
                            <hr />
                            <div className="d-flex justify-content-between mb-4">
                                <span className="text-danger fw-bold">المتبقي:</span>
                                <span className="fw-bold text-danger fs-4">{order.financials?.remaining} ج.م</span>
                            </div>

                            <Card className="shadow-sm border-0 mb-4">
                                <Card.Header className="bg-white fw-bold text-center">الإجراءات و المرفقات</Card.Header>
                                <Card.Body className="d-flex flex-column gap-2">
                                    {order.financials?.remaining > 0 ? (
                                        <Button
                                            variant="primary"
                                            className="w-100 py-2 d-flex justify-content-center align-items-center"
                                            onClick={() => setShowPayModal(true)}
                                            disabled={updating || uploadingImage}
                                        >
                                            <CreditCard size={18} className="me-2" />
                                            إضافة دفعة / سداد
                                        </Button>
                                    ) : (
                                        <div className="alert alert-success text-center m-0 py-2">
                                            <CheckCircle size={18} className="me-2" />
                                            مدفوع بالكامل
                                        </div>
                                    )}

                                    <div className="position-relative mt-2">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            capture="environment"
                                            className="d-none"
                                            ref={fileInputRef}
                                            onChange={handleImageUpload}
                                        />
                                        <Button
                                            variant="outline-secondary"
                                            className="w-100 py-2 d-flex justify-content-center align-items-center"
                                            onClick={() => fileInputRef.current?.click()}
                                            disabled={uploadingImage}
                                        >
                                            {uploadingImage ? (
                                                <><Spinner size="sm" className="me-2" /> جاري الضغط والرفع...</>
                                            ) : (
                                                <><Camera size={18} className="me-2" /> تصوير / رفع إرفاق بالطلب</>
                                            )}
                                        </Button>
                                    </div>
                                </Card.Body>
                            </Card>

                            <Card className="shadow-sm border-0 timeline-card">
                                <Card.Header className="bg-white fw-bold text-center d-flex align-items-center justify-content-center">
                                    السجل الزمني والمرفقات (Timeline)
                                </Card.Header>
                                <Card.Body className="p-0">
                                    {timelineEvents.length === 0 ? (
                                        <div className="text-center p-4 text-muted border-bottom">لا توجد سجلات بعد</div>
                                    ) : (
                                        <div className="timeline bg-white p-3 border-start border-3 border-light ms-3 mt-2 mb-2">
                                            {timelineEvents.map((evt, idx) => (
                                                <div key={idx} className="timeline-item position-relative mb-4 ps-4">
                                                    {/* Line marker icon */}
                                                    <div className={`timeline-icon position-absolute bg-${evt.color} text-white rounded-circle d-flex align-items-center justify-content-center shadow-sm`}
                                                        style={{ width: '32px', height: '32px', left: '-17px', top: '0', zIndex: 1 }}>
                                                        {evt.icon}
                                                    </div>

                                                    <div className="d-flex justify-content-between align-items-start bg-light p-2 rounded border">
                                                        <div>
                                                            <h6 className="mb-1 fw-bold text-dark" style={{ fontSize: '0.95rem' }}>{evt.title}</h6>
                                                            <small className="text-muted d-block lh-sm">{evt.desc}</small>

                                                            {evt.type === 'image' && evt.imageDetails?.url && (
                                                                <div
                                                                    className="mt-2 rounded overflow-hidden shadow-sm border border-secondary border-opacity-25"
                                                                    style={{ width: '80px', height: '80px', cursor: 'zoom-in', backgroundColor: '#f8f9fa' }}
                                                                    onClick={() => setShowImageModal({ show: true, url: evt.imageDetails.url })}
                                                                >
                                                                    <img
                                                                        src={evt.imageDetails.url}
                                                                        alt="مرفق الطلب"
                                                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                                    />
                                                                </div>
                                                            )}
                                                        </div>
                                                        <small className="text-secondary fw-bold" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                                                            {evt.date.toLocaleDateString('en-GB')}<br />
                                                            <span className="text-muted fw-normal">{evt.date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                                                        </small>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </Card.Body>
                            </Card>
                            <ListGroup variant="flush">
                                {(() => {
                                    const initialDeposit = (order.financials?.deposit || 0) - (order.paymentHistory?.reduce((sum, p) => sum + (Number(p.amount) || 0), 0) || 0);

                                    return (
                                        <>
                                            {initialDeposit > 0 && (
                                                <ListGroup.Item className="d-flex justify-content-between align-items-center px-3 py-2">
                                                    <div>
                                                        <small className="text-muted d-block" style={{ fontSize: '0.8rem' }}>
                                                            {order.orderDate?.toDate ? order.orderDate.toDate().toLocaleDateString('en-GB') : '---'}
                                                        </small>
                                                        <span style={{ fontSize: '0.9rem' }}>عربون (دفعة أولى)</span>
                                                    </div>
                                                    <span className="fw-bold text-success" style={{ fontSize: '0.9rem' }}>{initialDeposit} ج.م</span>
                                                </ListGroup.Item>
                                            )}
                                            {order.paymentHistory?.map((payment, idx) => (
                                                <ListGroup.Item key={idx} className="d-flex justify-content-between align-items-center px-3 py-2">
                                                    <div>
                                                        <small className="text-muted d-block" style={{ fontSize: '0.8rem' }}>
                                                            {payment.date?.toDate ? payment.date.toDate().toLocaleDateString('en-GB') : new Date(payment.date).toLocaleDateString('en-GB')}
                                                        </small>
                                                        <span style={{ fontSize: '0.9rem' }}>دفعة سداد</span>
                                                    </div>
                                                    <span className="fw-bold text-success" style={{ fontSize: '0.9rem' }}>{payment.amount} ج.م</span>
                                                </ListGroup.Item>
                                            ))}
                                            {initialDeposit <= 0 && (!order.paymentHistory || order.paymentHistory.length === 0) && (
                                                <ListGroup.Item className="text-center text-muted py-3" style={{ fontSize: '0.9rem' }}>
                                                    لا توجد مدفوعات مسجلة
                                                </ListGroup.Item>
                                            )}
                                        </>
                                    );
                                })()}
                            </ListGroup>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Full Screen Image Viewer Modal */}
            <Modal show={showImageModal.show} onHide={() => setShowImageModal({ show: false, url: '' })} centered size="xl" className="bg-dark bg-opacity-75">
                <Modal.Header closeButton closeVariant="white" className="border-0 bg-transparent position-absolute w-100" style={{ zIndex: 1055 }} />
                <Modal.Body className="p-0 text-center d-flex justify-content-center align-items-center bg-transparent" style={{ minHeight: '80vh' }}>
                    {showImageModal.url ? (
                        <div className="position-relative w-100 h-100 d-flex justify-content-center align-items-center">
                            <img src={showImageModal.url} alt="مرفق مكبر" style={{ maxWidth: '100%', maxHeight: '90vh', objectFit: 'contain' }} className="shadow-lg rounded" />
                            <Button
                                variant="dark"
                                className="position-absolute bottom-0 start-50 translate-middle-x mb-4 shadow text-white border-0 opacity-75"
                                onClick={() => window.open(showImageModal.url, '_blank')}
                            >
                                <Download size={18} className="me-2" />
                                تحميل الصورة الأصلية
                            </Button>
                        </div>
                    ) : (
                        <Spinner variant="light" animation="border" />
                    )}
                </Modal.Body>
            </Modal>

            {/* Pay Modal */}
            <Modal show={showPayModal} onHide={() => setShowPayModal(false)} centered dir="rtl">
                <Modal.Header closeButton>
                    <Modal.Title>إضافة دفعة نقدية</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Form.Group>
                        <Form.Label>المبلغ المدفوع الآن</Form.Label>
                        <Form.Control
                            type="number"
                            autoFocus
                            value={paymentAmount}
                            onChange={(e) => setPaymentAmount(e.target.value)}
                            min={0}
                            max={order.financials?.remaining}
                        />
                        <Form.Text className="text-muted">
                            المبلغ المتبقي حالياً: {order.financials?.remaining} ج.م
                        </Form.Text>
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowPayModal(false)}>إلغاء</Button>
                    <Button variant="success" onClick={handleAddPayment} disabled={!paymentAmount || updating}>
                        تأكيد السداد
                    </Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default OrderDetails;
