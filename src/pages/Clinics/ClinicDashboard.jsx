import React, { useState, useEffect } from 'react';
import { Container, Card, Row, Col, Table, Badge, Button, ProgressBar, Alert } from 'react-bootstrap';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import {
    Users, Banknote, Scissors, ActivitySquare, AlertTriangle,
    Calendar, ArrowRight, Play, Eye, PlusCircle, CheckCircle, Clock
} from 'lucide-react';
import { toast } from 'react-toastify';

const ClinicDashboard = () => {
    const { userProfile } = useAuth();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);

    // Data States
    const [todayAppointments, setTodayAppointments] = useState([]);
    const [todayExpenses, setTodayExpenses] = useState([]);
    const [todayReferrals, setTodayReferrals] = useState([]);
    const [equipmentAlerts, setEquipmentAlerts] = useState([]);

    const todayStr = new Date().toISOString().split('T')[0];

    useEffect(() => {
        if (userProfile?.clinicId) {
            fetchDashboardData();
        }
    }, [userProfile]);

    const fetchDashboardData = async () => {
        setLoading(true);
        try {
            // 1. Fetch Today's Appointments
            const apptRef = collection(db, 'appointments');
            const apptQ = query(
                apptRef,
                where('clinicId', '==', userProfile.clinicId),
                where('date', '==', todayStr)
            );
            const apptSnap = await getDocs(apptQ);
            // Sort in memory by time to avoid required composite index initially
            const appts = apptSnap.docs
                .map(d => ({ id: d.id, ...d.data() }))
                .sort((a, b) => a.time.localeCompare(b.time));
            setTodayAppointments(appts);

            // 2. Fetch Today's Expenses
            const expRef = collection(db, 'expenses');
            const expQ = query(
                expRef,
                where('clinicId', '==', userProfile.clinicId),
                where('date', '==', todayStr)
            );
            const expSnap = await getDocs(expQ);
            setTodayExpenses(expSnap.docs.map(d => ({ id: d.id, ...d.data() })));

            // 3. Fetch Today's Referrals (created today)
            // Assuming referrals have a createdAt timestamp or date
            const refRef = collection(db, 'clinic_referrals');
            const refQ = query(
                refRef,
                where('clinicId', '==', userProfile.clinicId)
            );
            const refSnap = await getDocs(refQ);
            // Filter in memory for today based on createdAt to avoid index
            const startOfDay = new Date(todayStr); startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(todayStr); endOfDay.setHours(23, 59, 59, 999);
            const refs = refSnap.docs.map(d => ({ id: d.id, ...d.data() })).filter(r => {
                const rDate = r.createdAt?.toDate ? r.createdAt.toDate() : new Date(r.createdAt);
                return rDate >= startOfDay && rDate <= endOfDay;
            });
            setTodayReferrals(refs);

            // 4. Fetch Equipment for Alerts (maintenance due within 7 days)
            const equipRef = collection(db, 'clinic_equipment');
            const equipQ = query(equipRef, where('clinicId', '==', userProfile.clinicId));
            const equipSnap = await getDocs(equipQ);

            const todayDateObj = new Date(todayStr);
            const warningLimit = new Date();
            warningLimit.setDate(todayDateObj.getDate() + 7); // Show alerts for next 7 days

            const alerts = equipSnap.docs
                .map(d => ({ id: d.id, ...d.data() }))
                .filter(eq => {
                    if (!eq.nextMaintenanceDate) return false;
                    const nextDate = new Date(eq.nextMaintenanceDate);
                    return nextDate <= warningLimit; // Overdue or within 7 days
                });
            setEquipmentAlerts(alerts);

        } catch (error) {
            console.error("Error fetching dashboard data:", error);
            toast.error("حدث خطأ أثناء تحميل بيانات لوحة التحكم");
        }
        setLoading(false);
    };

    // Derived Metrics
    const paidAppointments = todayAppointments.filter(a => a.paymentStatus === 'paid');
    const income = paidAppointments.reduce((sum, a) => sum + (parseFloat(a.cost) || 0), 0);
    const totalExpenses = todayExpenses.reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);
    const netToday = income - totalExpenses;

    const waitingAppts = todayAppointments.filter(a => a.status === 'arrived');
    const completedAppts = todayAppointments.filter(a => a.status === 'completed');
    const scheduledAppts = todayAppointments.filter(a => a.status === 'scheduled');

    // Status Badge Helper
    const getStatusBadge = (status) => {
        switch (status) {
            case 'scheduled': return <Badge bg="secondary">مجدول</Badge>;
            case 'arrived': return <Badge bg="warning" text="dark">في الانتظار</Badge>;
            case 'completed': return <Badge bg="success">تم الكشف</Badge>;
            case 'cancelled': return <Badge bg="danger">ملغى</Badge>;
            case 'no_show': return <Badge bg="dark">لم يحضر</Badge>;
            default: return <Badge bg="light" text="dark">{status}</Badge>;
        }
    };

    const getEquipAlertStyle = (dateStr) => {
        const d = new Date(dateStr);
        const today = new Date(todayStr);
        if (d < today) return 'text-danger fw-bold'; // Overdue
        if (d.getTime() === today.getTime()) return 'text-warning fw-bold'; // Today
        return 'text-primary'; // Upcoming
    };

    if (loading) return <div className="text-center p-5">جاري التحميل...</div>;

    return (
        <Container fluid className="px-4 py-4">
            {/* Header */}
            <div className="d-flex justify-content-between align-items-end mb-4">
                <div>
                    <h2 className="fw-bold text-dark mb-1">الرئيسية (لوحة عمليات العيادة)</h2>
                    <p className="text-muted mb-0 d-flex align-items-center">
                        <Calendar size={16} className="me-2" />
                        تحديث مباشر لبيانات اليوم: {new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                    </p>
                </div>
                <div className="d-flex gap-2">
                    <Button variant="primary" onClick={() => navigate('/clinic/appointments')} className="d-flex align-items-center">
                        <PlusCircle size={18} className="me-2" />
                        حجز مريض جديد
                    </Button>
                </div>
            </div>

            {/* KPI Row */}
            <Row className="g-3 mb-4">
                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 bg-white h-100 rounded-4">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-start mb-2">
                                <div className="p-2 bg-primary bg-opacity-10 rounded-3">
                                    <Users size={24} className="text-primary" />
                                </div>
                                <h3 className="fw-bold mb-0 text-dark">{todayAppointments.length}</h3>
                            </div>
                            <h6 className="text-muted mb-2">حجوزات اليوم</h6>
                            <div className="d-flex justify-content-between small">
                                <span className="text-warning fw-bold">{waitingAppts.length} انتظار</span>
                                <span className="text-success fw-bold">{completedAppts.length} انتهى</span>
                            </div>
                            <ProgressBar className="mt-2" style={{ height: '4px' }}>
                                <ProgressBar variant="success" now={(completedAppts.length / (todayAppointments.length || 1)) * 100} key={1} />
                                <ProgressBar variant="warning" now={(waitingAppts.length / (todayAppointments.length || 1)) * 100} key={2} />
                            </ProgressBar>
                        </Card.Body>
                    </Card>
                </Col>

                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 bg-white h-100 rounded-4">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-start mb-2">
                                <div className="p-2 bg-success bg-opacity-10 rounded-3">
                                    <Banknote size={24} className="text-success" />
                                </div>
                                <div className="text-end">
                                    <h3 className={`fw-bold mb-0 ${netToday >= 0 ? 'text-success' : 'text-danger'}`}>
                                        {netToday > 0 ? '+' : ''}{netToday.toLocaleString()}
                                    </h3>
                                    <small className="text-muted">صافي اليوم</small>
                                </div>
                            </div>
                            <h6 className="text-muted mb-2">الحركة المالية</h6>
                            <div className="d-flex justify-content-between small">
                                <span className="text-success">+{income} (إيراد)</span>
                                <span className="text-danger">-{totalExpenses} (صرف)</span>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>

                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 bg-white h-100 rounded-4 cursor-pointer hover-card" onClick={() => navigate('/clinic/referrals')}>
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-start mb-2">
                                <div className="p-2 bg-info bg-opacity-10 rounded-3">
                                    <ArrowRight size={24} className="text-info" />
                                </div>
                                <h3 className="fw-bold mb-0 text-dark">{todayReferrals.length}</h3>
                            </div>
                            <h6 className="text-muted mb-0">حالات محولة للمركز</h6>
                            <small className="text-muted d-block mt-2">Prizma Link اليوم</small>
                        </Card.Body>
                    </Card>
                </Col>

                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 bg-white h-100 rounded-4">
                        <Card.Body className="d-flex flex-column h-100">
                            <h6 className="text-muted fw-bold mb-3 d-flex align-items-center">
                                <ActivitySquare size={16} className="me-2" />
                                إجراءات سريعة
                            </h6>
                            <div className="d-grid gap-2 mt-auto">
                                <Button variant="outline-danger" size="sm" className="text-start" onClick={() => navigate('/clinic/expenses')}>
                                    <Banknote size={16} className="me-2" /> تسجيل مصروف
                                </Button>
                                <Button variant="outline-dark" size="sm" className="text-start" onClick={() => navigate('/clinic/daily-close')}>
                                    <CheckCircle size={16} className="me-2" /> تقفيل اليومية
                                </Button>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Main Content Area */}
            <Row className="g-4">
                {/* Live Schedule Area (Left - 8 Cols) */}
                <Col lg={8}>
                    <Card className="shadow-sm border-0 rounded-4 h-100">
                        <Card.Header className="bg-white border-0 pt-4 pb-2 px-4 d-flex justify-content-between align-items-center">
                            <h5 className="fw-bold mb-0 text-dark d-flex align-items-center">
                                <Clock className="me-2 text-primary" size={20} />
                                جدول العيادة الحي (Live Schedule)
                            </h5>
                            <Badge bg="primary" pill>{todayAppointments.length} موعد</Badge>
                        </Card.Header>
                        <Card.Body className="px-4 pb-4">
                            <div className="table-responsive">
                                <Table hover className="align-middle mb-0">
                                    <thead className="table-light">
                                        <tr>
                                            <th className="rounded-start">الوقت</th>
                                            <th>اسم المريض</th>
                                            <th>النوع</th>
                                            <th>الطبيب</th>
                                            <th>الحالة</th>
                                            <th className="rounded-end text-end">إجراء</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {todayAppointments.length > 0 ? todayAppointments.map(app => (
                                            <tr key={app.id} className={app.status === 'arrived' ? 'table-warning' : app.status === 'completed' ? 'table-success opacity-75' : ''}>
                                                <td className="fw-bold">{app.time}</td>
                                                <td className="fw-bold">{app.patientName}</td>
                                                <td><Badge bg="light" text="dark" className="border">{app.type}</Badge></td>
                                                <td className="text-muted small">{app.doctorName || '-'}</td>
                                                <td>{getStatusBadge(app.status)}</td>
                                                <td className="text-end">
                                                    <div className="d-flex gap-1 justify-content-end">
                                                        <Button
                                                            variant="primary"
                                                            size="sm"
                                                            className="p-1 px-2"
                                                            title="بدء الكشف / فتح الملف"
                                                            onClick={() => navigate(`/clinic/patients/${app.patientId}`)}
                                                        >
                                                            <Play size={14} className="me-1" /> فحص
                                                        </Button>
                                                        <Button
                                                            variant="outline-secondary"
                                                            size="sm"
                                                            className="p-1"
                                                            title="تفاصيل الحجز"
                                                            onClick={() => navigate('/clinic/appointments')}
                                                        >
                                                            <Eye size={14} />
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        )) : (
                                            <tr>
                                                <td colSpan="6" className="text-center py-5">
                                                    <div className="text-muted mb-3 mt-3">
                                                        <Calendar size={48} className="opacity-25 mb-3" />
                                                        <h5>لا توجد حجوزات مسجلة لليوم</h5>
                                                        <p>بإمكانك إضافة مريض جديد من زر الإضافة بالأعلى</p>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </Table>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>

                {/* Alerts Area (Right - 4 Cols) */}
                <Col lg={4}>
                    <Card className="shadow-sm border-0 rounded-4 h-100">
                        <Card.Header className="bg-white border-0 pt-4 pb-2 px-4">
                            <h5 className="fw-bold mb-0 text-dark d-flex align-items-center">
                                <AlertTriangle className="me-2 text-danger" size={20} />
                                تنبيهات النظام والصيانة
                            </h5>
                        </Card.Header>
                        <Card.Body className="px-4">
                            {/* Unpaid Appointments Alert */}
                            {(scheduledAppts.length > 0 || waitingAppts.length > 0) && (
                                <Alert variant="primary" className="border-0 shadow-sm rounded-3">
                                    <div className="d-flex align-items-center">
                                        <Users className="me-3 opacity-75" size={24} />
                                        <div>
                                            <h6 className="fw-bold mb-1">حجوزات قائمة</h6>
                                            <p className="small mb-0">متبقي لديك {scheduledAppts.length + waitingAppts.length} من أصل {todayAppointments.length} كشف اليوم.</p>
                                        </div>
                                    </div>
                                </Alert>
                            )}

                            {/* Equipment Maintenance Alerts */}
                            <h6 className="fw-bold mb-3 mt-4 text-muted">صيانة الأجهزة (خلال ٧ أيام)</h6>
                            {equipmentAlerts.length > 0 ? (
                                <div className="d-flex flex-column gap-2">
                                    {equipmentAlerts.map(eq => (
                                        <div key={eq.id} className="p-3 border rounded-3 bg-light d-flex justify-content-between align-items-center">
                                            <div>
                                                <div className="fw-bold small mb-1">{eq.name}</div>
                                                <div className="small text-muted">{eq.brand || eq.serialNumber || 'بدون تفاصيل إضافية'}</div>
                                            </div>
                                            <div className={`small ${getEquipAlertStyle(eq.nextMaintenanceDate)}`}>
                                                {new Date(eq.nextMaintenanceDate).toLocaleDateString('ar-EG')}
                                            </div>
                                        </div>
                                    ))}
                                    <Button variant="link" size="sm" className="text-decoration-none mt-2" onClick={() => navigate('/clinic/equipment')}>
                                        إدارة الأجهزة &rarr;
                                    </Button>
                                </div>
                            ) : (
                                <div className="text-center p-4 border rounded-3 bg-light">
                                    <p className="text-muted small mb-0">لا توجد أجهزة تحتاج صيانة قريباً.</p>
                                </div>
                            )}

                            {/* System Status */}
                            <h6 className="fw-bold mb-3 mt-4 text-muted">حالة النظام</h6>
                            <div className="p-3 border rounded-3 border-success border-opacity-50 bg-success bg-opacity-10 d-flex align-items-center">
                                <CheckCircle className="text-success me-3" size={24} />
                                <div>
                                    <h6 className="fw-bold text-success mb-1">الربط يعمل (Prizma Link)</h6>
                                    <p className="small text-muted mb-0">يمكنك تحويل المرضى للمركز بسهولة.</p>
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            <style>{`
                .hover-card { transition: all 0.2s ease-in-out; }
                .hover-card:hover { transform: translateY(-3px); box-shadow: 0 .5rem 1rem rgba(0,0,0,.15)!important; }
                .cursor-pointer { cursor: pointer; }
            `}</style>
        </Container>
    );
};

export default ClinicDashboard;
