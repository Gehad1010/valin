import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Container, Card, Spinner, Button, Badge, ProgressBar, Form, Table } from 'react-bootstrap';
import { dbService } from '../../services/db';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Star, Camera, CheckCircle, Package, Truck, Award, Smile, MapPin, CreditCard, Loader, Building, Phone } from 'lucide-react';
import { toast } from 'react-toastify';

const CustomerTracking = () => {
    const { trackingToken } = useParams();
    const [order, setOrder] = useState(null);
    const [companyInfo, setCompanyInfo] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Review & Upload States
    const [rating, setRating] = useState(0);
    const [hoveredStar, setHoveredStar] = useState(0);
    const [feedback, setFeedback] = useState('');
    const [submittedReview, setSubmittedReview] = useState(false);
    const [showCoupon, setShowCoupon] = useState(false);

    // Selfie Upload
    const [uploadingImage, setUploadingImage] = useState(false);
    const fileInputRef = useRef(null);

    useEffect(() => {
        const fetchTrackingData = async () => {
            try {
                // Fetch masked order via db.js custom method
                const orderData = await dbService.getOrderByTrackingToken(trackingToken);

                if (!orderData) {
                    setError('عفواً، لم نتمكن من العثور على طلب بهذا الرابط. تأكد من صحة الرابط.');
                    setLoading(false);
                    return;
                }
                setOrder(orderData);

                // Fetch basic company info & tracking settings
                if (orderData.companyId) {
                    const compRef = doc(db, 'companies', orderData.companyId);
                    const compSnap = await getDoc(compRef);
                    if (compSnap.exists()) {
                        setCompanyInfo(compSnap.data());

                        // Check if reviewer already rated based on local order state (if tracked there)
                        if (orderData.customerReview) {
                            setRating(orderData.customerReview.rating || 0);
                            setSubmittedReview(true);
                        }
                    }
                }
            } catch (err) {
                console.error("Tracking error:", err);
                setError('حدث خطأ أثناء تحميل بيانات الطلب.');
            }
            setLoading(false);
        };

        if (trackingToken) fetchTrackingData();
    }, [trackingToken]);

    const getStepperData = () => {
        if (!order) return { step: 1, percent: 25 };

        if (order.status === 'delivered') return { step: 4, percent: 100 };
        if (order.status === 'ready' || order.lab_status === 'received') return { step: 3, percent: 75 };
        if (order.status === 'in_lab' || order.lab_status === 'sent') return { step: 2, percent: 50 };
        return { step: 1, percent: 25 }; // New / Pending
    };

    const handleRatingSubmit = async (stars) => {
        setRating(stars);
        setSubmittedReview(true);

        try {
            // Save rating to the order quietly
            await updateDoc(doc(db, 'orders', order.id), {
                customerReview: {
                    rating: stars,
                    date: new Date()
                }
            });
        } catch (err) {
            console.error(err);
        }
    };

    const handleFeedbackSubmit = async () => {
        try {
            if (feedback.trim()) {
                await updateDoc(doc(db, 'orders', order.id), {
                    'customerReview.feedback': feedback
                });
                toast.success('شكراً لك، تم إرسال ملاحظاتك وسنقوم بالعمل عليها.');
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleGoogleMapClick = () => {
        if (companyInfo?.customerTracking?.googleMapsUrl) {
            window.open(companyInfo.customerTracking.googleMapsUrl, '_blank');
            // Reveal coupon after clicking the link
            setTimeout(() => {
                setShowCoupon(true);
            }, 1500);
        }
    };

    const handleSelfieUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploadingImage(true);
        const toastId = toast.loading("جاري رفع صورتك الجميلة...");

        try {
            const uploadedImage = await dbService.uploadOrderImage(file, order.id, 'العميل');

            // Mark it as a customer review image
            uploadedImage.isCustomerUpload = true;

            const newImages = [...(order.images || []), uploadedImage];

            await updateDoc(doc(db, 'orders', order.id), {
                images: newImages
            });

            setOrder(prev => ({ ...prev, images: newImages }));
            toast.update(toastId, { render: "تم الرفع بنجاح! تبدو نظارتك رائعة 👓", type: "success", isLoading: false, autoClose: 4000 });
        } catch (error) {
            console.error("Selfie upload error:", error);
            toast.update(toastId, { render: "عفواً حدث خطأ أثناء الرفع", type: "error", isLoading: false, autoClose: 3000 });
        }
        setUploadingImage(false);
    };

    const generateTimeline = () => {
        if (!order) return [];
        let events = [];

        if (order.orderDate) {
            events.push({
                date: order.orderDate.toDate ? order.orderDate.toDate() : new Date(order.orderDate),
                title: 'إنشاء الطلب',
                desc: 'تم تسجيل الطلب بالنظام',
                type: 'created',
                icon: <CheckCircle size={14} />,
                color: 'primary'
            });
        }

        // Only show deposits if explicitly > 0, and if there are explicit payments in history, show them too.
        if (order.financials?.deposit > 0 && (!order.paymentHistory || order.paymentHistory.length === 0)) {
            const initDate = order.orderDate?.toDate ? order.orderDate.toDate() : new Date(order.orderDate);
            events.push({
                date: initDate,
                title: 'دفعة أولى (عربون)',
                desc: `${order.financials.deposit} ج.م`,
                type: 'payment',
                icon: <CreditCard size={14} />,
                color: 'success'
            });
        }

        if (order.paymentHistory) {
            // First calculate if there was an initial deposit BEFORE any payment history.
            // Deposit is considered the grand total paid so far in V1, so we subtract history.
            const totalHistoricalPayments = order.paymentHistory.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
            const initialDeposit = (order.financials?.deposit || 0) - totalHistoricalPayments;

            if (initialDeposit > 0) {
                const initDate = order.orderDate?.toDate ? order.orderDate.toDate() : new Date(order.orderDate);
                events.push({
                    date: initDate,
                    title: 'دفعة أولى (عربون)',
                    desc: `${initialDeposit} ج.م`,
                    type: 'payment',
                    icon: <CreditCard size={14} />,
                    color: 'success'
                });
            }

            order.paymentHistory.forEach(pmt => {
                const amount = Number(pmt.amount);
                if (amount > 0) {
                    events.push({
                        date: pmt.date?.toDate ? pmt.date.toDate() : new Date(pmt.date),
                        title: 'دفعة سداد',
                        desc: `${amount} ج.م`,
                        type: 'payment',
                        icon: <CreditCard size={14} />,
                        color: 'success'
                    });
                }
            });
        }

        if (order.lab_status === 'sent') {
            const assumedDate = order.updatedAt?.toDate ? order.updatedAt.toDate() : new Date();
            events.push({ date: assumedDate, title: 'قيد التنفيذ', desc: 'تم إرسال الطلب للمعمل للبدء في تجهيزه', type: 'lab', icon: <Loader size={14} />, color: 'warning' });
        } else if (order.lab_status === 'received') {
            const assumedDate = order.updatedAt?.toDate ? order.updatedAt.toDate() : new Date();
            events.push({ date: assumedDate, title: 'جاهز للاستلام', desc: 'تم استلام النظارة من المعمل وجاهزة للتسليم', type: 'lab', icon: <CheckCircle size={14} />, color: 'info' });
        }

        if (order.status === 'delivered' && order.deliveredAt) {
            events.push({ date: order.deliveredAt?.toDate ? order.deliveredAt.toDate() : new Date(order.deliveredAt), title: 'مكتمل (مُسلم)', desc: 'تم استلام النظارة بنجاح', type: 'delivery', icon: <Smile size={14} />, color: 'dark' });
        }

        if (order.images && order.images.length > 0) {
            order.images.forEach(img => {
                const imgDate = img.uploadedAt?.toDate ? img.uploadedAt.toDate() : new Date(img.uploadedAt);
                events.push({ date: imgDate, title: img.isCustomerUpload ? 'صورة العميل 📸' : 'تحديث مصور', desc: 'تم إرفاق صورة بالطلب', type: 'image', imageDetails: img, icon: <Camera size={14} />, color: 'secondary' });
            });
        }

        events.sort((a, b) => b.date - a.date);
        return events;
    };

    if (loading) return (
        <Container className="d-flex justify-content-center align-items-center vh-100 bg-light">
            <div className="text-center">
                <Spinner animation="grow" variant="primary" className="mb-3" />
                <h5 className="text-secondary fw-bold">جاري تحميل بيانات طلبك...</h5>
            </div>
        </Container>
    );

    if (error) return (
        <Container className="d-flex justify-content-center align-items-center vh-100 bg-light p-3">
            <Card className="text-center shadow-lg border-0 w-100" style={{ maxWidth: '400px' }}>
                <Card.Body className="p-4">
                    <div className="display-1 text-danger mb-3">😕</div>
                    <Card.Title className="fw-bold mb-3">{error}</Card.Title>
                    <Button variant="outline-secondary" onClick={() => window.location.reload()}>إعادة المحاولة</Button>
                </Card.Body>
            </Card>
        </Container>
    );

    const { step, percent } = getStepperData();
    const trackingConfig = companyInfo?.customerTracking || {};

    return (
        <div className="bg-light min-vh-100 pb-5" style={{ fontFamily: 'Tajawal, sans-serif' }} dir="rtl">
            {/* Header */}
            <div className="bg-primary text-white pt-4 pb-5 px-3 text-center position-relative shadow-sm" style={{ borderBottomLeftRadius: '30px', borderBottomRightRadius: '30px' }}>
                {companyInfo?.logoUrl && (
                    <img src={companyInfo.logoUrl} alt="Logo" style={{ height: '60px', width: 'auto', backgroundColor: 'white', padding: '5px', borderRadius: '10px' }} className="mb-3 shadow-sm mx-auto d-block" />
                )}
                <h4 className="fw-bold mb-1">{companyInfo?.name || 'تتبع الطلب'}</h4>
                <p className="opacity-75 mb-0" style={{ fontSize: '0.9rem' }}>مرحباً بك {order.customer?.name}</p>
            </div>

            <Container className="px-3" style={{ marginTop: '-25px', maxWidth: '500px' }}>
                {/* Status Card */}
                <Card className="shadow-sm border-0 mb-4 rounded-4 text-center overflow-hidden">
                    <Card.Body className="p-4">
                        <Badge bg="light" text="secondary" className="mb-3 rounded-pill px-3 py-2 border">
                            رقم الطلب: {order.orderId || order.id?.substring(0, 6)}
                        </Badge>

                        {/* Stepper Display */}
                        <div className="position-relative mb-4 mt-2">
                            <ProgressBar now={percent} style={{ height: '4px' }} className="position-absolute w-100 top-50 translate-middle-y z-0 opacity-50" />
                            <div className="d-flex justify-content-between position-relative z-1">
                                <span className={`bg-${step >= 1 ? 'primary' : 'white'} border border-${step >= 1 ? 'primary' : 'secondary'} rounded-circle d-flex align-items-center justify-content-center text-${step >= 1 ? 'white' : 'muted'}`} style={{ width: 35, height: 35, transition: '0.3s' }}>
                                    <Package size={18} />
                                </span>
                                <span className={`bg-${step >= 2 ? 'primary' : 'white'} border border-${step >= 2 ? 'primary' : 'secondary'} rounded-circle d-flex align-items-center justify-content-center text-${step >= 2 ? 'white' : 'muted'}`} style={{ width: 35, height: 35, transition: '0.3s' }}>
                                    <Truck size={18} />
                                </span>
                                <span className={`bg-${step >= 3 ? 'primary' : 'white'} border border-${step >= 3 ? 'primary' : 'secondary'} rounded-circle d-flex align-items-center justify-content-center text-${step >= 3 ? 'white' : 'muted'}`} style={{ width: 35, height: 35, transition: '0.3s' }}>
                                    <CheckCircle size={18} />
                                </span>
                                <span className={`bg-${step >= 4 ? 'success' : 'white'} border border-${step >= 4 ? 'success' : 'secondary'} rounded-circle d-flex align-items-center justify-content-center text-${step >= 4 ? 'white' : 'muted'}`} style={{ width: 35, height: 35, transition: '0.3s' }}>
                                    <Smile size={18} />
                                </span>
                            </div>
                        </div>
                        <div className="d-flex justify-content-between text-muted mt-2" style={{ fontSize: '0.75rem' }}>
                            <span className={step >= 1 ? 'text-primary fw-bold' : ''}>تم الاستلام</span>
                            <span className={step >= 2 ? 'text-primary fw-bold' : ''}>قيد التصنيع</span>
                            <span className={step >= 3 ? 'text-primary fw-bold' : ''}>جاهز</span>
                            <span className={step >= 4 ? 'text-success fw-bold' : ''}>تم التسليم</span>
                        </div>
                    </Card.Body>
                </Card>

                {/* Details Card - Masked Data only */}
                <Card className="shadow-sm border-0 mb-4 rounded-4">
                    <Card.Body className="p-4">
                        <h6 className="fw-bold text-secondary mb-3 border-bottom pb-2">الملخص المالي</h6>
                        <div className="d-flex justify-content-between mb-2" style={{ fontSize: '0.95rem' }}>
                            <span className="text-muted">إجمالي الفاتورة</span>
                            <span className="fw-bold">{order.financials?.total} ج.م</span>
                        </div>
                        <div className="d-flex justify-content-between mb-2" style={{ fontSize: '0.95rem' }}>
                            <span className="text-muted">المدفوع</span>
                            <span className="text-success fw-bold">
                                {(order.financials?.deposit || 0)} ج.م
                            </span>
                        </div>
                        <div className="d-flex justify-content-between pt-2 border-top mt-2">
                            <span className="fw-bold">المتبقي</span>
                            <span className="text-danger fw-bold fs-5">{order.financials?.remaining} ج.م</span>
                        </div>
                    </Card.Body>
                </Card>

                {/* Patient RX Card Detailed */}
                {order.prescription && (
                    <Card className="shadow-sm border-0 mb-4 rounded-4 overflow-hidden">
                        <Card.Header className="bg-white border-bottom-0 pt-4 pb-0 text-center">
                            <h6 className="fw-bold text-secondary mb-0">مقاس النظارة المسجل</h6>
                        </Card.Header>
                        <Card.Body className="p-3">
                            <div className="table-responsive px-2" style={{ direction: 'ltr' }}>
                                <Table bordered className="text-center align-middle mb-0 mx-auto" size="sm" style={{ borderCollapse: 'collapse', fontSize: '0.85rem', width: '100%', maxWidth: '350px' }}>
                                    <thead className="table-light">
                                        <tr>
                                            <th className="border-0 p-0" style={{ width: '25px' }}></th>
                                            <th className="text-secondary">Sph</th>
                                            <th className="text-secondary">Cyl</th>
                                            <th className="text-secondary">Axis</th>
                                            <th className="text-secondary">IPD</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr>
                                            <td className="fw-bold text-white bg-danger bg-opacity-75">R</td>
                                            <td className="fw-bold fs-6" dir="ltr">{order.prescription.OD?.sph || '0.00'}</td>
                                            <td className="fw-bold fs-6" dir="ltr">{order.prescription.OD?.cyl || '0.00'}</td>
                                            <td className="fw-bold fs-6" dir="ltr">{order.prescription.OD?.axis || '0'}</td>
                                            <td rowSpan="2" className="align-middle fw-bold bg-light">
                                                {order.prescription.pdFar || order.prescription.pd || '---'}
                                                <div className="text-muted" style={{ fontSize: '0.65rem' }}>Far</div>
                                                {(order.prescription.pdNear) && (
                                                    <><hr className="my-1 border-secondary" style={{ opacity: 0.2 }} />{order.prescription.pdNear}<div className="text-muted" style={{ fontSize: '0.65rem' }}>Near</div></>
                                                )}
                                            </td>
                                        </tr>
                                        <tr>
                                            <td className="fw-bold text-white bg-primary bg-opacity-75">L</td>
                                            <td className="fw-bold fs-6" dir="ltr">{order.prescription.OS?.sph || '0.00'}</td>
                                            <td className="fw-bold fs-6" dir="ltr">{order.prescription.OS?.cyl || '0.00'}</td>
                                            <td className="fw-bold fs-6" dir="ltr">{order.prescription.OS?.axis || '0'}</td>
                                        </tr>
                                    </tbody>
                                </Table>
                                {(order.prescription.OD?.add || order.prescription.OS?.add) && (
                                    <div className="mt-3 text-center text-muted border-top pt-2" style={{ fontSize: '0.85rem' }}>
                                        <Badge bg="primary" className="me-2 rounded-pill px-3 py-1 fw-normal" style={{ fontSize: '0.8rem' }}>إضافة القراءة (Add)</Badge>
                                        <strong className="ms-1 fs-6" dir="ltr">{order.prescription.OD?.add || order.prescription.OS?.add || '0.00'}</strong>
                                    </div>
                                )}
                            </div>
                        </Card.Body>
                    </Card>
                )}

                {/* Timeline Card */}
                <Card className="shadow-sm border-0 mb-4 rounded-4">
                    <Card.Body className="p-4">
                        <h6 className="fw-bold text-secondary mb-4 border-bottom pb-2">سجل الطلب والمعاملات</h6>
                        {generateTimeline().length === 0 ? (
                            <div className="text-center text-muted p-2" style={{ fontSize: '0.9rem' }}>لا توجد سجلات بعد</div>
                        ) : (
                            <div className="timeline-container position-relative ms-2 pe-3 mt-2" style={{ borderRight: '2px solid #e9ecef' }}>
                                {generateTimeline().map((evt, idx) => (
                                    <div key={idx} className="position-relative mb-4 pe-4 text-start" dir="rtl">
                                        {/* Icon Dot */}
                                        <div className={`position-absolute bg-${evt.color} text-white rounded-circle d-flex align-items-center justify-content-center shadow-sm`}
                                            style={{ width: '28px', height: '28px', right: '-15px', top: '0', zIndex: 1 }}>
                                            {evt.icon}
                                        </div>
                                        {/* Content */}
                                        <div className="bg-white border rounded-3 p-2 shadow-sm ms-1">
                                            <div className="d-flex justify-content-between align-items-start mb-1">
                                                <h6 className="mb-0 fw-bold text-dark" style={{ fontSize: '0.9rem' }}>{evt.title}</h6>
                                                <small className="text-secondary" style={{ fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                                                    {evt.date.toLocaleDateString('en-GB')}
                                                </small>
                                            </div>
                                            <p className="text-muted mb-0 lh-sm" style={{ fontSize: '0.85rem' }}>{evt.desc}</p>

                                            {evt.type === 'image' && evt.imageDetails?.url && (
                                                <div
                                                    className="mt-2 rounded overflow-hidden shadow-sm border"
                                                    style={{ width: '80px', height: '80px', cursor: 'zoom-in', backgroundColor: '#f8f9fa' }}
                                                    onClick={() => window.open(evt.imageDetails.url, '_blank')}
                                                >
                                                    <img
                                                        src={evt.imageDetails.url}
                                                        alt="مرفق"
                                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card.Body>
                </Card>

                {/* Delivered: Growth Hack Section! */}
                {step >= 4 && (
                    <Card className="shadow text-center border-0 mb-4 rounded-4 bg-white overflow-hidden" style={{ border: '2px solid #5ed19c' }}>
                        <div className="bg-success text-white py-2" style={{ fontSize: '0.9rem', fontWeight: 'bold' }}>
                            <Award size={16} className="me-1" /> كيف كانت تجربتك معنا؟
                        </div>
                        <Card.Body className="p-4">

                            {!submittedReview ? (
                                <>
                                    <p className="text-muted mb-3" style={{ fontSize: '0.9rem' }}>نسعى دائماً لتقديم الأفضل. قيم تجربتك لمساعدتنا على التطور.</p>
                                    <div className="d-flex justify-content-center gap-2 mb-3" dir="ltr">
                                        {[1, 2, 3, 4, 5].map((star) => (
                                            <Star
                                                key={star}
                                                size={32}
                                                color={(hoveredStar || rating) >= star ? "#ffc107" : "#e4e5e9"}
                                                fill={(hoveredStar || rating) >= star ? "#ffc107" : "transparent"}
                                                style={{ cursor: 'pointer', transition: '0.2s' }}
                                                onMouseEnter={() => setHoveredStar(star)}
                                                onMouseLeave={() => setHoveredStar(0)}
                                                onClick={() => handleRatingSubmit(star)}
                                            />
                                        ))}
                                    </div>
                                </>
                            ) : (
                                <div className="animate__animated animate__fadeIn">
                                    {rating >= 4 ? (
                                        <>
                                            {trackingConfig.googleMapsUrl ? (
                                                <>
                                                    <h5 className="text-success fw-bold mb-3">شكراً لتقييمك الرائع! 🎉</h5>
                                                    <p className="text-muted mb-3" style={{ fontSize: '0.9rem' }}>
                                                        رأيك يهمنا جداً! هل يمكنك مشاركة تجربتك على جوجل ماب{trackingConfig.reviewCouponCode ? ' وسنمنحك هدية فورية كشكر لك؟' : '؟'}
                                                    </p>
                                                    <Button variant="primary" size="lg" className="w-100 mb-3 fw-bold rounded-pill shadow-sm" onClick={handleGoogleMapClick}>
                                                        <MapPin size={18} className="me-2 text-warning" fill="#ffc107" />
                                                        تأكيد التقييم على جوجل
                                                    </Button>

                                                    {showCoupon && trackingConfig.reviewCouponCode && (
                                                        <div className="bg-light p-3 rounded-4 border border-success border-opacity-50 mt-3 animate__animated animate__zoomIn text-center">
                                                            <div className="text-success fw-bold mb-1"><Award size={18} className="me-1" /> هديتك جاهزة</div>
                                                            <div className="display-6 fw-bold text-dark" style={{ letterSpacing: '2px', fontFamily: 'monospace' }}>
                                                                {trackingConfig.reviewCouponCode}
                                                            </div>
                                                            <div className="text-muted mt-2" style={{ fontSize: '0.8rem' }}>
                                                                استخدم هذا الكود في زيارتك القادمة للحصول على
                                                                <span className="ms-1 fw-bold text-danger">
                                                                    {trackingConfig.reviewDiscountType === 'percentage'
                                                                        ? `خصم ${trackingConfig.reviewDiscountValue}%`
                                                                        : `خصم ${trackingConfig.reviewDiscountValue} ج.م`}
                                                                </span>!
                                                            </div>
                                                        </div>
                                                    )}

                                                    {showCoupon && !trackingConfig.reviewCouponCode && (
                                                        <div className="text-success fw-bold mt-3 animate__animated animate__fadeIn">
                                                            <CheckCircle size={24} className="mb-2" /><br />شكراً لمشاركتك التقييم!
                                                        </div>
                                                    )}
                                                </>
                                            ) : (
                                                <div className="text-success fw-bold mt-2"><CheckCircle size={24} className="mb-2" /><br />شكراً لتقييمك الإيجابي!</div>
                                            )}
                                        </>
                                    ) : (
                                        <div className="mt-2 text-start">
                                            <p className="text-muted fw-bold mb-2">نأسف لأن تجربتك لم تكن مثالية. ماذا يمكننا أن نحسن؟</p>
                                            <Form.Control as="textarea" rows={3} placeholder="اكتب ملاحظاتك هنا..." value={feedback} onChange={e => setFeedback(e.target.value)} className="mb-3" />
                                            <Button variant="dark" className="w-100" onClick={handleFeedbackSubmit}>إرسال الملاحظة</Button>
                                        </div>
                                    )}
                                </div>
                            )}

                        </Card.Body>
                    </Card>
                )}

                {/* Client Photo Upload Feature */}
                {step >= 3 && (
                    <Card className="shadow-sm border-0 mb-5 rounded-4 bg-primary bg-opacity-10 border border-primary border-opacity-25">
                        <Card.Body className="p-4 text-center">
                            <h6 className="fw-bold text-primary mb-2">شاركنا فرحتك! 📸</h6>
                            <p className="text-muted mb-4" style={{ fontSize: '0.85rem' }}>الآن وقد استلمت نظارتك، التقط سيلفي لتخبرنا بمدى أناقتك بها. (هذه الصورة سرية وتظهر لمدير الفرع فقط أو لمشاركتها بموافقتك).</p>

                            <input
                                type="file"
                                accept="image/*"
                                capture="user"
                                className="d-none"
                                ref={fileInputRef}
                                onChange={handleSelfieUpload}
                            />

                            <Button
                                variant="primary"
                                className="rounded-pill px-4 shadow-sm"
                                disabled={uploadingImage}
                                onClick={() => fileInputRef.current?.click()}
                            >
                                {uploadingImage ? <Spinner size="sm" className="me-2" /> : <Camera size={18} className="me-2" />}
                                {uploadingImage ? 'جاري الرفع...' : 'التقاط سيلفي بالنظارة'}
                            </Button>
                        </Card.Body>
                    </Card>
                )}

                {companyInfo && (
                    <div className="text-center mt-5 mb-4 opacity-75">
                        <h6 className="fw-bold text-primary mb-2"><Building size={16} className="me-1" /> {companyInfo.name || 'Prizma Optics'}</h6>
                        <div className="text-muted" style={{ fontSize: '0.85rem' }}>
                            {companyInfo.address && <div className="mb-1"><MapPin size={14} className="me-1" /> {companyInfo.address}</div>}
                            {companyInfo.phone && <div><Phone size={14} className="me-1" /> {companyInfo.phone}</div>}
                        </div>
                    </div>
                )}
            </Container>
        </div>
    );
};

export default CustomerTracking;
