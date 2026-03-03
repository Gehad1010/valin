import React, { useState, useEffect } from 'react';
import { Container, Card, Row, Col, Table, Form, Button, Badge, Alert } from 'react-bootstrap';
import { collection, query, where, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Lock, DollarSign, Stethoscope, Banknote, CheckCircle } from 'lucide-react';
import { toast } from 'react-toastify';

const ClinicDailyClose = () => {
    const { userProfile } = useAuth();
    const [loading, setLoading] = useState(true);

    // Data States
    const [appointments, setAppointments] = useState([]);
    const [expenses, setExpenses] = useState([]);

    // Closing Form States
    const [actualCash, setActualCash] = useState('');
    const [notes, setNotes] = useState('');
    const [closing, setClosing] = useState(false);
    const [alreadyClosed, setAlreadyClosed] = useState(false);
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

    useEffect(() => {
        if (userProfile?.clinicId) {
            fetchDayData();
        }
    }, [userProfile, selectedDate]);

    const fetchDayData = async () => {
        setLoading(true);
        try {
            // Check if already closed
            const closingsQ = query(
                collection(db, 'clinic_daily_closings'),
                where('clinicId', '==', userProfile.clinicId),
                where('date', '==', selectedDate)
            );
            const closingsSnap = await getDocs(closingsQ);
            setAlreadyClosed(!closingsSnap.empty);

            // Fetch total appointments (Paid & Unpaid) for the day
            const qAppts = query(
                collection(db, 'appointments'),
                where('clinicId', '==', userProfile.clinicId),
                where('date', '==', selectedDate),
                where('status', 'in', ['scheduled', 'arrived', 'completed']) // exclude cancelled and no_show
            );
            const snapAppts = await getDocs(qAppts);
            const allAppts = snapAppts.docs.map(d => ({ id: d.id, ...d.data() }));
            setAppointments(allAppts);

            // Fetch clinic expenses module for the day
            const qExp = query(
                collection(db, 'expenses'),
                where('clinicId', '==', userProfile.clinicId),
                where('date', '==', selectedDate)
                // Assuming expenses for clinics usually have module: 'clinic' but clinicId is enough
            );
            const snapExp = await getDocs(qExp);
            const allExps = snapExp.docs.map(d => ({ id: d.id, ...d.data() }));
            setExpenses(allExps);

        } catch (error) {
            console.error("Error fetching daily clinic data:", error);
            toast.error("فشل جلب بيانات اليومية");
        }
        setLoading(false);
    };

    // --- Calculations ---
    const paidAppointments = appointments.filter(a => a.paymentStatus === 'paid');
    const unpaidAppointments = appointments.filter(a => a.paymentStatus === 'unpaid');

    const totalIncome = paidAppointments.reduce((sum, a) => sum + (parseFloat(a.cost) || 0), 0);
    const totalUnpaid = unpaidAppointments.reduce((sum, a) => sum + (parseFloat(a.cost) || 0), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);

    const expectedCash = totalIncome - totalExpenses;
    const cashDifference = actualCash ? parseFloat(actualCash) - expectedCash : 0;

    const handleClose = async () => {
        if (unpaidAppointments.length > 0 && !window.confirm(`يوجد (${unpaidAppointments.length}) كشوفات غير مدفوعة. هل أنت متأكد من تقفيل اليومية؟ لا يمكن إضافة مدخولات جديدة لليوم بعد التقفيل.`)) {
            return;
        }

        setClosing(true);
        try {
            await addDoc(collection(db, 'clinic_daily_closings'), {
                clinicId: userProfile.clinicId,
                branchId: userProfile.branchId || null,
                date: selectedDate,
                totalAppointments: appointments.length,
                totalIncome,
                totalUnpaid,
                totalExpenses,
                expectedCash,
                actualCash: parseFloat(actualCash) || 0,
                cashDifference,
                notes,
                closedBy: userProfile.name || 'مستخدم العيادة',
                createdAt: serverTimestamp(),
            });

            setAlreadyClosed(true);
            toast.success('تم تقفيل يومية العيادة بنجاح ✅');
        } catch (error) {
            console.error("Error closing clinic day:", error);
            toast.error('حدث خطأ أثناء التقفيل');
        }
        setClosing(false);
    };

    if (loading) return <div className="text-center p-5">جاري التحميل...</div>;

    return (
        <Container fluid className="p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
                <h3 className="mb-0 d-flex align-items-center">
                    <Lock size={24} className="me-2 text-primary" />
                    تقفيل العيادة اليومي
                </h3>
                <Form.Control
                    type="date"
                    value={selectedDate}
                    onChange={e => setSelectedDate(e.target.value)}
                    style={{ width: 200 }}
                />
            </div>

            {alreadyClosed && (
                <Alert variant="success" className="d-flex align-items-center mb-4">
                    <CheckCircle size={20} className="me-2" />
                    <strong>تم تقفيل يومية العيادة لهذا اليوم بالفعل. السجلات الموجودة للمراجعة فقط.</strong>
                </Alert>
            )}

            {/* Summary Cards */}
            <Row className="mb-4 g-3">
                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 border-start border-4 border-primary h-100">
                        <Card.Body className="text-center">
                            <div className="d-flex justify-content-center mb-2">
                                <Stethoscope size={24} className="text-primary" />
                            </div>
                            <div className="text-muted small mb-1">إجمالي الحجوزات</div>
                            <h3 className="text-primary fw-bold mb-0">{appointments.length}</h3>
                            <small className="text-muted">مريض</small>
                        </Card.Body>
                    </Card>
                </Col>
                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 border-start border-4 border-success h-100">
                        <Card.Body className="text-center">
                            <div className="d-flex justify-content-center mb-2">
                                <Banknote size={24} className="text-success" />
                            </div>
                            <div className="text-muted small mb-1">إيرادات הכشوفات (المدفوع)</div>
                            <h3 className="text-success fw-bold mb-0">{totalIncome.toLocaleString()} ج.م</h3>
                            <small className="text-muted">{paidAppointments.length} كشف مدفوع</small>
                        </Card.Body>
                    </Card>
                </Col>
                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 border-start border-4 border-warning h-100">
                        <Card.Body className="text-center">
                            <div className="d-flex justify-content-center mb-2">
                                <DollarSign size={24} className="text-warning" />
                            </div>
                            <div className="text-muted small mb-1">كشوفات لم تُدفع (آجل)</div>
                            <h3 className="text-warning fw-bold mb-0">{totalUnpaid.toLocaleString()} ج.م</h3>
                            <small className="text-muted">{unpaidAppointments.length} كشف</small>
                        </Card.Body>
                    </Card>
                </Col>
                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 border-start border-4 border-danger h-100 bg-light">
                        <Card.Body className="text-center">
                            <div className="d-flex justify-content-center mb-2">
                                <Banknote size={24} className="text-danger" />
                            </div>
                            <div className="text-muted small mb-1 bg-light">إجمالي المصروفات</div>
                            <h3 className="text-danger fw-bold mb-0">-{totalExpenses.toLocaleString()} ج.م</h3>
                            <small className="text-muted">{expenses.length} بند ومشتريات</small>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Reconcile Input Panel */}
            {!alreadyClosed && (
                <Card className="shadow-sm border-0 mb-4 bg-white">
                    <Card.Header className="bg-white border-bottom-0 pt-3">
                        <h5 className="mb-0 fw-bold">مطابقة خزنة العيادة</h5>
                    </Card.Header>
                    <Card.Body>
                        <Row className="align-items-end g-3">
                            <Col xs={6} md={3}>
                                <Form.Group>
                                    <Form.Label className="text-muted small fw-bold">المتوقع في الخزنة (الإيراد - المصروف)</Form.Label>
                                    <div className="p-2 bg-light rounded text-center border">
                                        <h4 className="mb-0 text-primary">{expectedCash.toLocaleString()} ج.م</h4>
                                    </div>
                                </Form.Group>
                            </Col>
                            <Col xs={6} md={3}>
                                <Form.Group>
                                    <Form.Label className="text-muted small fw-bold">المبلغ الفعلي الموجود بالدرج *</Form.Label>
                                    <Form.Control
                                        type="number"
                                        size="lg"
                                        value={actualCash}
                                        onChange={e => setActualCash(e.target.value)}
                                        placeholder="أدخل المبلغ بعد العد"
                                        autoFocus
                                    />
                                </Form.Group>
                            </Col>
                            <Col xs={6} md={2}>
                                <Form.Group>
                                    <Form.Label className="text-muted small fw-bold">الفرق (عجز/زيادة)</Form.Label>
                                    <Form.Control
                                        type="text"
                                        value={actualCash ? `${cashDifference >= 0 ? '+' : ''}${cashDifference.toLocaleString()}` : '-'}
                                        disabled
                                        className={`fw-bold text-center ${cashDifference > 0 ? 'text-success bg-success-subtle border-success' : cashDifference < 0 ? 'text-danger bg-danger-subtle border-danger' : 'bg-light'}`}
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={4} xs={6}>
                                <Form.Group>
                                    <Form.Label className="text-muted small fw-bold">ملاحظات إضافية (اختياري)</Form.Label>
                                    <Form.Control
                                        type="text"
                                        value={notes}
                                        onChange={e => setNotes(e.target.value)}
                                        placeholder="عجز بسبب... سُلفة لـ..."
                                    />
                                </Form.Group>
                            </Col>
                        </Row>
                        <div className="mt-4 text-end">
                            <Button
                                variant="danger"
                                size="lg"
                                onClick={handleClose}
                                disabled={closing || (appointments.length === 0 && expenses.length === 0)}
                                className="px-5 shadow-sm"
                            >
                                <Lock size={18} className="me-2" />
                                {closing ? 'جاري التقفيل...' : 'اعتماد التقفيل وإغلاق اليومية'}
                            </Button>
                        </div>
                    </Card.Body>
                </Card>
            )}

            <Row className="g-4">
                {/* Paid Income Breakdown */}
                <Col md={7}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Header className="bg-white d-flex justify-content-between align-items-center py-3">
                            <h6 className="mb-0 fw-bold text-success">إيرادات الكشوفات ({paidAppointments.length})</h6>
                            <h6 className="mb-0 fw-bold text-success">{totalIncome.toLocaleString()} ج.م</h6>
                        </Card.Header>
                        <Card.Body className="p-0">
                            <div className="table-responsive">
                                <Table hover className="mb-0 align-middle">
                                    <thead className="table-light">
                                        <tr>
                                            <th>الاسم</th>
                                            <th>نوع الحجز</th>
                                            <th>الطبيب</th>
                                            <th>المبلغ كاش</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paidAppointments.length > 0 ? paidAppointments.map(app => (
                                            <tr key={app.id}>
                                                <td className="fw-bold">{app.patientName}</td>
                                                <td><Badge bg="light" text="dark" className="border">{app.type || 'عادي'}</Badge></td>
                                                <td className="text-muted small">{app.doctorName || '-'}</td>
                                                <td className="text-success fw-bold">+{app.cost}</td>
                                            </tr>
                                        )) : (
                                            <tr><td colSpan="4" className="text-center py-4 text-muted">لا يوجد إيرادات</td></tr>
                                        )}
                                    </tbody>
                                </Table>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>

                {/* Expenses Breakdown */}
                <Col md={5}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Header className="bg-white d-flex justify-content-between align-items-center py-3">
                            <h6 className="mb-0 fw-bold text-danger">المصروفات والسلف ({expenses.length})</h6>
                            <h6 className="mb-0 fw-bold text-danger">-{totalExpenses.toLocaleString()} ج.م</h6>
                        </Card.Header>
                        <Card.Body className="p-0">
                            <div className="table-responsive">
                                <Table hover className="mb-0 align-middle">
                                    <thead className="table-light">
                                        <tr>
                                            <th>التصنيف</th>
                                            <th>البيان</th>
                                            <th>المبلغ مسحوب</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {expenses.length > 0 ? expenses.map(exp => (
                                            <tr key={exp.id}>
                                                <td><Badge bg="secondary">{exp.category}</Badge></td>
                                                <td className="text-muted small">{exp.description || '-'}</td>
                                                <td className="text-danger fw-bold">-{parseFloat(exp.amount).toLocaleString()}</td>
                                            </tr>
                                        )) : (
                                            <tr><td colSpan="3" className="text-center py-4 text-muted">لم يتم تسجيل أي مصاريف اليوم</td></tr>
                                        )}
                                    </tbody>
                                </Table>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

        </Container>
    );
};

export default ClinicDailyClose;
