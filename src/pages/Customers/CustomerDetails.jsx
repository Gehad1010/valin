import React, { useState, useEffect } from 'react';
import { Container, Card, Row, Col, Table, Badge, Tabs, Tab, Alert } from 'react-bootstrap';
import { useParams, Link } from 'react-router-dom';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { User, Calendar, Phone, DollarSign, Activity, ShoppingBag, Gift, Bell, FileText } from 'lucide-react';
import PrescriptionDisplay from '../../components/Sales/PrescriptionDisplay';
import { format } from 'date-fns'; // Added for date formatting
import { toast } from 'react-toastify'; // Added for toast notifications

const formatDate = (dateField) => {
    if (!dateField) return 'N/A';
    try {
        const d = dateField.toDate ? dateField.toDate() : new Date(dateField);
        if (isNaN(d.getTime())) return 'N/A';
        return d.toLocaleDateString('ar-EG');
    } catch (e) { return 'N/A'; }
};

// Check if birthday is within the next 30 days
const isBirthdaySoon = (dob) => {
    if (!dob) return false;
    try {
        let dobDate = null;
        if (dob.toDate) {
            dobDate = dob.toDate();
        } else if (typeof dob === 'string') {
            const clean = dob.trim();
            if (clean && clean !== 'null' && clean !== 'undefined') {
                const parts = clean.split(/[-/.]/);
                if (parts.length === 3) {
                    const p0 = parseInt(parts[0], 10);
                    const p1 = parseInt(parts[1], 10);
                    const p2 = parseInt(parts[2], 10);
                    if (p0 > 100) dobDate = new Date(p0, p1 - 1, p2);
                    else if (p2 > 100) dobDate = new Date(p2, p1 - 1, p0);
                    else dobDate = new Date(clean);
                } else {
                    dobDate = new Date(clean);
                }
            }
        } else if (dob instanceof Date) {
            dobDate = dob;
        }

        if (!dobDate || isNaN(dobDate.getTime())) return false;

        const today = new Date();
        const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const birthday = new Date(startOfToday.getFullYear(), dobDate.getMonth(), dobDate.getDate());

        // If birthday already passed this year, check next year
        if (birthday < startOfToday) {
            birthday.setFullYear(birthday.getFullYear() + 1);
        }

        const diffTime = birthday.getTime() - startOfToday.getTime();
        const daysUntil = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return daysUntil <= 30 ? daysUntil : false;
    } catch (e) { return false; }
};

// Calculate next exam due date (1 year from last order/exam)
const getNextExamDue = (orders) => {
    if (!orders || orders.length === 0) return null;
    try {
        const lastOrderDate = orders[0].orderDate?.toDate ? orders[0].orderDate.toDate() : new Date(orders[0].orderDate);
        if (isNaN(lastOrderDate.getTime())) return null;

        const nextExam = new Date(lastOrderDate);
        nextExam.setFullYear(nextExam.getFullYear() + 1);
        return nextExam;
    } catch (e) { return null; }
};

// Helper: translate medical condition IDs to labels
const getConditionLabel = (id) => {
    const labels = {
        cataract: 'كتاركت', glaucoma: 'جلوكوما', retinal_detachment: 'انفصال شبكي',
        high_eye_pressure: 'ضغط العين', diabetes: 'سكري 🩸', high_blood_pressure: 'ضغط دم ❤️',
        corrective_laser: 'ليزر تصحيحي', therapeutic_laser: 'ليزر علاجي',
        post_op_tear: 'تهتك', eye_blood_clot: 'تجلط', hi_miopia: 'Hi Miopia', hypermetropie: 'HyperMetropie'
    };
    return labels[id] || id;
};

const CustomerDetails = () => {
    const { customerId } = useParams();
    const { userProfile } = useAuth();
    const [customer, setCustomer] = useState(null);
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            if (!userProfile?.companyId) return;
            setLoading(true);
            try {
                const customerRef = doc(db, 'customers', customerId);
                const customerSnap = await getDoc(customerRef);

                if (customerSnap.exists()) {
                    setCustomer({ id: customerSnap.id, ...customerSnap.data() });

                    try {
                        const ordersQ = query(
                            collection(db, 'orders'),
                            where('companyId', '==', userProfile.companyId),
                            where('customerId', '==', customerId)
                        );
                        const ordersSnap = await getDocs(ordersQ);
                        const ordersData = ordersSnap.docs.map(d => ({ id: d.id, ...d.data() }));
                        ordersData.sort((a, b) => {
                            const dateA = a.orderDate?.toDate?.() || new Date(a.orderDate || 0);
                            const dateB = b.orderDate?.toDate?.() || new Date(b.orderDate || 0);
                            return dateB - dateA;
                        });
                        setOrders(ordersData);
                    } catch (orderError) {
                        console.error("Error fetching orders for customer:", orderError);
                        setOrders([]);
                    }
                }
            } catch (error) {
                console.error("Error fetching customer details:", error);
            }
            setLoading(false);
        };

        if (customerId && userProfile?.companyId) {
            fetchData();
        }
    }, [customerId, userProfile]);

    if (loading) return <div className="text-center p-5">جاري التحميل...</div>;
    if (!customer) return <div className="text-center p-5 text-danger">لم يتم العثور على العميل</div>;

    const totalSpent = orders.reduce((sum, order) => sum + (order.financials?.total || order.financials?.finalTotal || 0), 0);
    const lastVisit = orders.length > 0 ? formatDate(orders[0].orderDate) : 'N/A';

    // Follow-up calculations
    const birthdayDays = isBirthdaySoon(customer.dob || customer.birthDate);
    const nextExamDate = getNextExamDue(orders);
    const isExamOverdue = nextExamDate && nextExamDate < new Date();
    const isExamSoon = nextExamDate && !isExamOverdue && ((nextExamDate - new Date()) / (1000 * 60 * 60 * 24)) <= 30;

    return (
        <Container fluid className="p-4">
            {/* Follow-up Alerts */}
            {birthdayDays !== false && (
                <Alert variant="info" className="d-flex align-items-center mb-3">
                    <Gift size={20} className="me-2" />
                    <span>
                        🎂 <strong>عيد ميلاد قريب!</strong>{' '}
                        {birthdayDays === 0 ? 'اليوم عيد ميلاد العميل!' : `بعد ${birthdayDays} يوم`}
                    </span>
                </Alert>
            )}
            {isExamOverdue && (
                <Alert variant="danger" className="d-flex align-items-center mb-3">
                    <Bell size={20} className="me-2" />
                    <span>
                        ⚠️ <strong>موعد الفحص متأخر!</strong> كان من المفترض أن يكون في {formatDate(nextExamDate)}.
                        يُرجى التواصل مع العميل.
                    </span>
                </Alert>
            )}
            {isExamSoon && !isExamOverdue && (
                <Alert variant="warning" className="d-flex align-items-center mb-3">
                    <Bell size={20} className="me-2" />
                    <span>
                        🔔 <strong>موعد الفحص القادم:</strong> {formatDate(nextExamDate)}.
                        يُفضل تذكير العميل.
                    </span>
                </Alert>
            )}

            {/* Header */}
            <Row className="mb-4">
                <Col md={12}>
                    <Card className="shadow-sm border-0 bg-white">
                        <Card.Body className="p-4">
                            <div className="d-flex justify-content-between align-items-center">
                                <div className="d-flex align-items-center">
                                    <div className="bg-primary bg-opacity-10 p-3 rounded-circle me-3">
                                        <User size={32} className="text-primary" />
                                    </div>
                                    <div>
                                        <h2 className="mb-1">
                                            {customer.name}
                                            {birthdayDays !== false && <span className="ms-2" title="عيد ميلاد قريب">🎂</span>}
                                        </h2>
                                        <div className="d-flex align-items-center text-muted gap-3">
                                            <span><Phone size={16} className="me-1" />{customer.phone}</span>
                                            {(customer.dob || customer.birthDate) && (
                                                <span><Gift size={16} className="me-1" />{customer.dob || customer.birthDate}</span>
                                            )}
                                        </div>
                                        {/* Medical History Badges */}
                                        {customer.medicalHistory && customer.medicalHistory.length > 0 && (
                                            <div className="mt-2 d-flex gap-1 flex-wrap">
                                                {customer.medicalHistory.map(id => (
                                                    <Badge key={id} bg="danger" pill style={{ fontSize: 11, fontWeight: 500 }}>
                                                        <Activity size={12} className="me-1" />
                                                        {getConditionLabel(id)}
                                                    </Badge>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="text-end">
                                    <Badge bg="success" className="mb-2 p-2">عميل نشط</Badge>
                                    <div className="small text-muted">تاريخ التسجيل: {formatDate(customer.createdAt)}</div>
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Stats Cards */}
            <Row className="mb-4">
                <Col md={3}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Body className="d-flex align-items-center">
                            <div className="bg-warning bg-opacity-10 p-3 rounded me-3">
                                <ShoppingBag className="text-warning" size={24} />
                            </div>
                            <div>
                                <div className="text-muted small">عدد الطلبات</div>
                                <h4 className="mb-0">{orders.length}</h4>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Body className="d-flex align-items-center">
                            <div className="bg-success bg-opacity-10 p-3 rounded me-3">
                                <DollarSign className="text-success" size={24} />
                            </div>
                            <div>
                                <div className="text-muted small">إجمالي المشتريات</div>
                                <h4 className="mb-0">{totalSpent} ج.م</h4>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Body className="d-flex align-items-center">
                            <div className="bg-info bg-opacity-10 p-3 rounded me-3">
                                <Calendar className="text-info" size={24} />
                            </div>
                            <div>
                                <div className="text-muted small">آخر زيارة</div>
                                <h4 className="mb-0">{lastVisit}</h4>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}>
                    <Card className={`shadow-sm border-0 h-100 ${isExamOverdue ? 'border-danger' : ''}`}>
                        <Card.Body className="d-flex align-items-center">
                            <div className={`p-3 rounded me-3 ${isExamOverdue ? 'bg-danger bg-opacity-25' : isExamSoon ? 'bg-warning bg-opacity-10' : 'bg-danger bg-opacity-10'}`}>
                                <Activity className={isExamOverdue ? 'text-danger' : isExamSoon ? 'text-warning' : 'text-danger'} size={24} />
                            </div>
                            <div>
                                <div className="text-muted small">تاريخ الفحص القادم</div>
                                <h4 className={`mb-0 ${isExamOverdue ? 'text-danger' : isExamSoon ? 'text-warning' : ''}`}>
                                    {nextExamDate ? formatDate(nextExamDate) : '--/--/----'}
                                </h4>
                                {isExamOverdue && <small className="text-danger">متأخر!</small>}
                                {isExamSoon && <small className="text-warning">قريباً</small>}
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Content Tabs */}
            <Card className="shadow-sm border-0">
                <Card.Body>
                    <Tabs defaultActiveKey="orders" className="mb-3">
                        <Tab eventKey="orders" title="سجل الطلبات">
                            <Table hover responsive>
                                <thead className="bg-light">
                                    <tr>
                                        <th>رقم الطلب</th>
                                        <th>التاريخ</th>
                                        <th>قيمة الطلب</th>
                                        <th>الحالة</th>
                                        <th>الإجراءات</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {orders.map(order => (
                                        <tr key={order.id}>
                                            <td>{order.orderId || order.id.slice(0, 8)}</td>
                                            <td>{formatDate(order.orderDate)}</td>
                                            <td>{order.financials?.total || order.financials?.finalTotal} ج.م</td>
                                            <td>
                                                <Badge bg={order.status === 'delivered' ? 'success' : order.status === 'new' ? 'info' : 'warning'}>
                                                    {order.status === 'delivered' ? 'تم التسليم' : order.status === 'new' ? 'جديد' : 'قيد التنفيذ'}
                                                </Badge>
                                            </td>
                                            <td>
                                                <Link to={`/orders/${order.id}`} className="btn btn-sm btn-outline-primary">
                                                    عرض التفاصيل
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                    {orders.length === 0 && (
                                        <tr><td colSpan="5" className="text-center py-4">لا يوجد طلبات سابقة</td></tr>
                                    )}
                                </tbody>
                            </Table>
                        </Tab>
                        <Tab eventKey="prescriptions" title="سجل كشوفات النظر (RX)">
                            <div className="p-3">
                                {orders.filter(o => o.prescription && (o.prescription.OD?.sph || o.prescription.OS?.sph || o.prescription.OD?.cyl || o.prescription.OS?.cyl)).length > 0 ? (
                                    <div className="d-flex flex-column gap-4">
                                        {orders.filter(o => o.prescription && (o.prescription.OD?.sph || o.prescription.OS?.sph || o.prescription.OD?.cyl || o.prescription.OS?.cyl)).map((order, idx) => (
                                            <div key={idx} className="border rounded p-3 bg-light shadow-sm">
                                                <div className="d-flex justify-content-between mb-3 border-bottom pb-2">
                                                    <Badge bg="secondary" pill>تاريخ الوصفة: {order.orderDate ? format(order.orderDate.toDate(), 'dd/MM/yyyy') : 'غير متوفر'}</Badge>
                                                    <span className="text-muted small fw-bold">الطلب #{order.orderId || order.id.slice(-5)}</span>
                                                </div>
                                                <PrescriptionDisplay rx={order.prescription} />
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center text-muted p-5 bg-light rounded" style={{ border: '2px dashed #dee2e6' }}>
                                        <FileText size={48} className="mb-3 text-secondary opacity-50" />
                                        <h5>لا يوجد سجل كشوفات نظر</h5>
                                        <p className="mb-0 small">لم يتم تسجيل أي مقاسات نظر سابقة لهذا العميل</p>
                                    </div>
                                )}
                            </div>
                        </Tab>
                        <Tab eventKey="notes" title="ملاحظات ومتابعة">
                            <div className="text-center p-5 text-muted">
                                قريباً: إضافة ملاحظات خاصة وتنبيهات للمتابعة.
                            </div>
                        </Tab>
                    </Tabs>
                </Card.Body>
            </Card>
        </Container>
    );
};

export default CustomerDetails;
