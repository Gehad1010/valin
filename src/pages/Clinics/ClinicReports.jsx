import React, { useState, useEffect } from 'react';
import { Container, Card, Row, Col, Table, Form, Badge, Button, Tabs, Tab } from 'react-bootstrap';
import { collection, query, where, getDocs, doc, getDoc, addDoc, deleteDoc, serverTimestamp, orderBy } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { BarChart3, TrendingUp, TrendingDown, Users, Activity, Filter, Download, MessageCircle, Gift, PhoneOff, ListFilter, CheckCircle2, RotateCcw, History } from 'lucide-react';
import { toast } from 'react-toastify';

const ClinicReports = () => {
    const { userProfile } = useAuth();
    const [loading, setLoading] = useState(false);

    // Date Filters (Default to current month)
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setDate(1);
        return d.toISOString().split('T')[0];
    });
    const [endDate, setEndDate] = useState(() => {
        return new Date().toISOString().split('T')[0];
    });

    // Data
    const [appointments, setAppointments] = useState([]);
    const [expenses, setExpenses] = useState([]);

    // Derived Stats
    const [doctorStats, setDoctorStats] = useState({});
    const [totals, setTotals] = useState({
        revenue: 0,
        expenses: 0,
        netProfit: 0,
        patients: 0,
        completedAppts: 0,
        cancelledAppts: 0,
        noShowAppts: 0
    });

    // Marketing Reports State
    const [clinicSettings, setClinicSettings] = useState(null);
    const [marketingLoading, setMarketingLoading] = useState(false);
    const [birthdayPatients, setBirthdayPatients] = useState([]);
    const [inactivePatients, setInactivePatients] = useState([]);
    const [marketingLogs, setMarketingLogs] = useState([]);
    const [msgBirthday, setMsgBirthday] = useState('كل عام وأنت بخير بمناسبة عيد ميلادك 🎉 يسعدنا تقديم كشف استشارة مجانية كهدية لك من عيادتنا.');
    const [msgInactive, setMsgInactive] = useState('مرحباً بك، لاحظنا مرور أكثر من 6 أشهر على آخر زيارة لك. ننصح بتحديث كشف النظارة الخاص بك للحفاظ على صحة عينيك.');

    useEffect(() => {
        if (userProfile?.clinicId) {
            fetchReportData();
            fetchClinicSettings();
            fetchMarketingData();
        }
    }, [userProfile, startDate, endDate]);

    const fetchClinicSettings = async () => {
        try {
            const docRef = doc(db, 'clinics', userProfile.clinicId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                setClinicSettings(docSnap.data());
            }
        } catch (error) {
            console.error("Error fetching clinic settings", error);
        }
    };

    const fetchMarketingData = async () => {
        setMarketingLoading(true);
        try {
            const patientsRef = collection(db, 'clinic_patients');
            const q = query(patientsRef, where('clinicId', '==', userProfile.clinicId));
            const snap = await getDocs(q);
            const allPatients = snap.docs.map(d => ({ id: d.id, ...d.data() }));

            // Fetch Marketing Logs (No orderBy to avoid index issues)
            const logsRef = collection(db, 'clinic_marketing_logs');
            const logsQ = query(logsRef, where('clinicId', '==', userProfile.clinicId));
            const logsSnap = await getDocs(logsQ);
            const rawLogs = logsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

            // Sort by sentAt desc in memory
            const logs = rawLogs.sort((a, b) => {
                const da = a.sentAt?.toDate ? a.sentAt.toDate() : new Date(a.sentAt || 0);
                const db = b.sentAt?.toDate ? b.sentAt.toDate() : new Date(b.sentAt || 0);
                return db - da; // Descending
            });
            setMarketingLogs(logs);

            const today = new Date();
            const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());

            // Range start: Beginning of this calendar week (Sunday)
            const weekStart = new Date(startOfToday);
            weekStart.setDate(startOfToday.getDate() - today.getDay());

            // Range end: Support a 10-day lookahead from the start of the week
            const endOfWeek = new Date(weekStart);
            endOfWeek.setDate(weekStart.getDate() + 10);

            const sixMonthsAgo = new Date(startOfToday);
            sixMonthsAgo.setMonth(startOfToday.getMonth() - 6);

            const bdays = [];
            const inactives = [];

            console.log(`[Clinic-Marketing] Total Patients for ${userProfile.clinicId}: ${allPatients.length}`);
            if (allPatients.length > 0) {
                console.log(`[Clinic-Marketing] First Patient sample fields:`, Object.keys(allPatients[0]));
            }

            allPatients.forEach(p => {
                const bDateValue = p.dob || p.birthDate;

                // Check Birthdays
                if (bDateValue) {
                    let bMonth, bDay;

                    try {
                        let dt = null;
                        if (bDateValue.toDate) {
                            dt = bDateValue.toDate();
                        } else if (typeof bDateValue === 'string') {
                            const clean = bDateValue.trim();
                            if (clean && clean !== 'null' && clean !== 'undefined') {
                                const parts = clean.split(/[-/.]/);
                                if (parts.length === 3) {
                                    const p0 = parseInt(parts[0], 10);
                                    const p1 = parseInt(parts[1], 10);
                                    const p2 = parseInt(parts[2], 10);
                                    if (p0 > 100) dt = new Date(p0, p1 - 1, p2);
                                    else if (p2 > 100) dt = new Date(p2, p1 - 1, p0);
                                    else dt = new Date(clean);
                                } else {
                                    dt = new Date(clean);
                                }
                            }
                        } else if (bDateValue instanceof Date) {
                            dt = bDateValue;
                        }

                        if (dt && !isNaN(dt.getTime())) {
                            bMonth = dt.getMonth();
                            bDay = dt.getDate();

                            const bDayThisYear = new Date(weekStart.getFullYear(), bMonth, bDay);
                            if (bDayThisYear < weekStart) {
                                bDayThisYear.setFullYear(weekStart.getFullYear() + 1);
                            }

                            if (bDayThisYear >= weekStart && bDayThisYear <= endOfWeek) {
                                console.log(`[Clinic-Marketing] Match: ${p.name} (${bDateValue}) -> Next Bday: ${bDayThisYear.toDateString()}`);
                                bdays.push({ ...p, parsedBdayObj: bDayThisYear });
                            }
                        }
                    } catch (e) {
                        console.error(`[Clinic-Marketing] Error for ${p.name}:`, e);
                    }
                }

                // Check Inactive (> 6 months)
                if (p.lastVisitDate) {
                    const lastVisit = p.lastVisitDate.toDate ? p.lastVisitDate.toDate() : new Date(p.lastVisitDate);
                    if (lastVisit < sixMonthsAgo) {
                        // Check if already sent in the last 180 days
                        const wasSent = logs.find(l => l.patientId === p.id && l.campaignType === 'inactive');
                        if (!wasSent) {
                            inactives.push(p);
                        }
                    }
                }
            });

            // Filter Birthdays against logs (last 330 days approx)
            const filteredBdays = bdays.filter(p => {
                const wasSent = logs.find(l => l.patientId === p.id && l.campaignType === 'birthday');
                if (!wasSent) return true;

                // If sent, check if it was almost a year ago to allow next year's message
                const sentAt = wasSent.sentAt?.toDate ? wasSent.sentAt.toDate() : new Date(wasSent.sentAt);
                const diffDays = (today - sentAt) / (1000 * 60 * 60 * 24);
                return diffDays > 330;
            });

            setBirthdayPatients(filteredBdays);
            setInactivePatients(inactives);

        } catch (error) {
            console.error("Error fetching marketing data:", error);
        }
        setMarketingLoading(false);
    };

    const fetchReportData = async () => {
        setLoading(true);
        try {
            // 1. Fetch Appointments within date range
            const apptsRef = collection(db, 'appointments');
            const apptsQ = query(
                apptsRef,
                where('clinicId', '==', userProfile.clinicId),
                where('date', '>=', startDate),
                where('date', '<=', endDate)
            );
            const apptsSnap = await getDocs(apptsQ);
            const fetchedAppts = apptsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

            // 2. Fetch Expenses within date range
            const expRef = collection(db, 'expenses');
            const expQ = query(
                expRef,
                where('clinicId', '==', userProfile.clinicId),
                where('date', '>=', startDate),
                where('date', '<=', endDate)
            );
            const expSnap = await getDocs(expQ);
            const fetchedExp = expSnap.docs.map(d => ({ id: d.id, ...d.data() }));

            setAppointments(fetchedAppts);
            setExpenses(fetchedExp);

            calculateMetrics(fetchedAppts, fetchedExp);

        } catch (error) {
            console.error("Error fetching report data:", error);
            toast.error("حدث خطأ أثناء تحميل التقارير");
        }
        setLoading(false);
    };

    const calculateMetrics = (appts, exps) => {
        // Init Totals
        let rev = 0;
        let expTotal = 0;
        let completed = 0;
        let cancelled = 0;
        let noShow = 0;

        // Init Doctor Stats map: { doctorId: { name, totalRevenue, totalAppointments, completedAppts, unpaidAppts } }
        let docMap = {};

        // Process Appointments
        appts.forEach(app => {
            const isPaid = app.paymentStatus === 'paid';
            const cost = parseFloat(app.cost) || 0;

            // Global Appts Stats
            if (app.status === 'completed') completed++;
            else if (app.status === 'cancelled') cancelled++;
            else if (app.status === 'no_show') noShow++;

            // Doctor Stats
            if (app.doctorId) {
                if (!docMap[app.doctorId]) {
                    docMap[app.doctorId] = {
                        name: app.doctorName || 'طبيب غير معروف',
                        totalRevenue: 0,
                        totalAppointments: 0,
                        completedAppts: 0,
                        unpaidCount: 0
                    };
                }

                docMap[app.doctorId].totalAppointments++;
                if (app.status === 'completed') docMap[app.doctorId].completedAppts++;

                if (isPaid) {
                    docMap[app.doctorId].totalRevenue += cost;
                    rev += cost; // Add to global revenue only if paid
                } else {
                    docMap[app.doctorId].unpaidCount++;
                }
            }
        });

        // Process Expenses
        exps.forEach(e => {
            expTotal += parseFloat(e.amount) || 0;
        });

        setDoctorStats(docMap);
        setTotals({
            revenue: rev,
            expenses: expTotal,
            netProfit: rev - expTotal,
            patients: appts.length, // total booked slots in that period
            completedAppts: completed,
            cancelledAppts: cancelled,
            noShowAppts: noShow
        });
    };

    const handleMarketingWhatsApp = (patient, type) => {
        let phone = String(patient.phone).replace(/\s/g, '');
        if (phone.startsWith('01') && phone.length === 11) {
            phone = '2' + phone;
        }

        const customMessage = type === 'birthday' ? msgBirthday : msgInactive;

        let message = `مرحباً بك ${patient.name}،\n\n`;
        message += `${customMessage}\n\n`;

        if (clinicSettings) {
            message += `🔹 نتشرف بزيارتك في: ${clinicSettings.name || 'العيادة'}\n`;
            if (clinicSettings.address) message += `🔹 العنوان: ${clinicSettings.address}\n`;
            if (clinicSettings.mapLink) message += `🔹 خريطة الموقع: ${clinicSettings.mapLink}\n`;
            if (clinicSettings.phone) message += `🔹 هاتف التواصل: ${clinicSettings.phone}\n`;
        }

        message += `\nبانتظارك، مع تمنياتنا لك بدوام الصحة والعافية.`;

        const encodedMessage = encodeURIComponent(message);
        const url = `https://wa.me/${phone}?text=${encodedMessage}`;
        window.open(url, '_blank');
    };

    const handleMarkAsSent = async (patient, type) => {
        try {
            await addDoc(collection(db, 'clinic_marketing_logs'), {
                clinicId: userProfile.clinicId,
                patientId: patient.id,
                patientName: patient.name,
                patientPhone: patient.phone,
                campaignType: type,
                message: type === 'birthday' ? msgBirthday : msgInactive,
                sentAt: serverTimestamp()
            });
            toast.success("تم نقل المريض للأرشيف بنجاح");
            fetchMarketingData();
        } catch (error) {
            console.error("Error logging marketing message:", error);
            toast.error("حدث خطأ أثناء أرشفة الرسالة");
        }
    };

    const handleDeleteLog = async (logId) => {
        if (!window.confirm("هل أنت متأكد من استرجاع هذا المريض للقائمة؟")) return;
        try {
            await deleteDoc(doc(db, 'clinic_marketing_logs', logId));
            toast.success("تم استرجاع المريض للقائمة");
            fetchMarketingData();
        } catch (error) {
            console.error("Error deleting log:", error);
            toast.error("حدث خطأ أثناء استرجاع المريض");
        }
    };

    const handlePrint = () => {
        window.print();
    };

    return (
        <Container fluid className="p-4">
            {/* Header & Filters */}
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3 print-hide">
                <h3 className="mb-0 d-flex align-items-center gap-2">
                    <BarChart3 size={28} className="text-primary" />
                    تقارير وأداء العيادة
                </h3>

                <div className="d-flex align-items-end gap-2 bg-white p-2 rounded shadow-sm border">
                    <Form.Group>
                        <Form.Label className="small text-muted mb-1"><Filter size={14} className="me-1" />من تاريخ</Form.Label>
                        <Form.Control
                            type="date"
                            size="sm"
                            value={startDate}
                            onChange={e => setStartDate(e.target.value)}
                        />
                    </Form.Group>
                    <Form.Group>
                        <Form.Label className="small text-muted mb-1">إلى تاريخ</Form.Label>
                        <Form.Control
                            type="date"
                            size="sm"
                            value={endDate}
                            onChange={e => setEndDate(e.target.value)}
                        />
                    </Form.Group>
                    <Button variant="outline-primary" size="sm" className="mb-0 h-100" onClick={handlePrint} title="طباعة التقرير">
                        <Download size={18} />
                    </Button>
                </div>
            </div>

            {loading ? (
                <div className="text-center p-5">جاري تحليل البيانات...</div>
            ) : (
                <Tabs defaultActiveKey="performance" id="clinic-reports-tabs" className="mb-4">
                    <Tab eventKey="performance" title={<><Activity size={18} className="me-2 mb-1" />تقارير الأداء</>}>
                        {/* Print Header (Visible only on print) */}
                        <div className="d-none print-show mb-4 text-center">
                            <h2>تقرير العيادة الشامل</h2>
                            <p className="text-muted">الفترة من: {startDate} إلى: {endDate}</p>
                            <hr />
                        </div>

                        {/* KPI Cards */}
                        <Row className="mb-4 g-3">
                            <Col xs={6} md={3}>
                                <Card className="shadow-sm border-0 border-start border-4 border-success h-100">
                                    <Card.Body>
                                        <div className="d-flex justify-content-between align-items-start">
                                            <div>
                                                <div className="text-muted small mb-1">إجمالي الإيرادات</div>
                                                <h4 className="text-success fw-bold mb-0">{totals.revenue.toLocaleString()} ج.م</h4>
                                            </div>
                                            <TrendingUp size={24} className="text-success opacity-50" />
                                        </div>
                                        <div className="mt-2 small text-muted">الكشوفات المدفوعة فقط</div>
                                    </Card.Body>
                                </Card>
                            </Col>
                            <Col xs={6} md={3}>
                                <Card className="shadow-sm border-0 border-start border-4 border-danger h-100">
                                    <Card.Body>
                                        <div className="d-flex justify-content-between align-items-start">
                                            <div>
                                                <div className="text-muted small mb-1">إجمالي المصروفات</div>
                                                <h4 className="text-danger fw-bold mb-0">{totals.expenses.toLocaleString()} ج.م</h4>
                                            </div>
                                            <TrendingDown size={24} className="text-danger opacity-50" />
                                        </div>
                                        <div className="mt-2 small text-muted">{expenses.length} عملية صرف مستجلة</div>
                                    </Card.Body>
                                </Card>
                            </Col>
                            <Col xs={6} md={3}>
                                <Card className={`shadow-sm border-0 border-start border-4 h-100 ${totals.netProfit >= 0 ? 'border-primary' : 'border-danger'}`}>
                                    <Card.Body>
                                        <div className="d-flex justify-content-between align-items-start">
                                            <div>
                                                <div className="text-muted small mb-1">صافي الربح</div>
                                                <h4 className={`fw-bold mb-0 ${totals.netProfit >= 0 ? 'text-primary' : 'text-danger'}`}>
                                                    {totals.netProfit.toLocaleString()} ج.م
                                                </h4>
                                            </div>
                                            <Activity size={24} className={`${totals.netProfit >= 0 ? 'text-primary' : 'text-danger'} opacity-50`} />
                                        </div>
                                        <div className="mt-2 small text-muted">الإيرادات ناقص المصروفات</div>
                                    </Card.Body>
                                </Card>
                            </Col>
                            <Col xs={6} md={3}>
                                <Card className="shadow-sm border-0 border-start border-4 border-info h-100">
                                    <Card.Body>
                                        <div className="d-flex justify-content-between align-items-start">
                                            <div>
                                                <div className="text-muted small mb-1">إجمالي الحجوزات</div>
                                                <h4 className="text-info fw-bold mb-0">{totals.patients}</h4>
                                            </div>
                                            <Users size={24} className="text-info opacity-50" />
                                        </div>
                                        <div className="mt-2 small">
                                            <Badge bg="success" className="me-1">مكتمل: {totals.completedAppts}</Badge>
                                            <Badge bg="danger">ملغى: {totals.cancelledAppts}</Badge>
                                        </div>
                                    </Card.Body>
                                </Card>
                            </Col>
                        </Row>

                        {/* Detailed Reports Section */}
                        <Row className="g-4">
                            {/* Doctor Performance Table */}
                            <Col md={8}>
                                <Card className="shadow-sm border-0 h-100">
                                    <Card.Header className="bg-white py-3 border-bottom d-flex align-items-center">
                                        <Activity size={20} className="me-2 text-primary" />
                                        <h6 className="mb-0 fw-bold">أداء الأطباء (Revenue by Doctor)</h6>
                                    </Card.Header>
                                    <Card.Body className="p-0">
                                        <div className="table-responsive">
                                            <Table hover className="mb-0 align-middle">
                                                <thead className="table-light">
                                                    <tr>
                                                        <th>اسم الطبيب</th>
                                                        <th className="text-center">إجمالي الحجوزات</th>
                                                        <th className="text-center">الكشوفات المكتملة</th>
                                                        <th className="text-center">كشوفات لم تُدفع</th>
                                                        <th className="text-end">الإيراد المُحصل (ج.م)</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {Object.entries(doctorStats).length > 0 ? (
                                                        Object.entries(doctorStats)
                                                            .sort(([, a], [, b]) => b.totalRevenue - a.totalRevenue)
                                                            .map(([docId, stats]) => (
                                                                <tr key={docId}>
                                                                    <td className="fw-bold">{stats.name}</td>
                                                                    <td className="text-center">{stats.totalAppointments}</td>
                                                                    <td className="text-center text-success">{stats.completedAppts}</td>
                                                                    <td className="text-center">
                                                                        {stats.unpaidCount > 0 ? (
                                                                            <Badge bg="warning" text="dark">{stats.unpaidCount}</Badge>
                                                                        ) : (
                                                                            <span className="text-muted">-</span>
                                                                        )}
                                                                    </td>
                                                                    <td className="text-end fw-bold text-primary">
                                                                        {stats.totalRevenue.toLocaleString()}
                                                                    </td>
                                                                </tr>
                                                            ))
                                                    ) : (
                                                        <tr>
                                                            <td colSpan="5" className="text-center py-5 text-muted">
                                                                لا توجد بيانات أطباء في هذه الفترة
                                                            </td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </Table>
                                        </div>
                                    </Card.Body>
                                </Card>
                            </Col>

                            {/* Status Breakdown (Mini visual) */}
                            <Col md={4}>
                                <Card className="shadow-sm border-0 h-100">
                                    <Card.Header className="bg-white py-3 border-bottom d-flex align-items-center">
                                        <Users size={20} className="me-2 text-primary" />
                                        <h6 className="mb-0 fw-bold">حالة المواعيد (Appointments)</h6>
                                    </Card.Header>
                                    <Card.Body>
                                        {totals.patients > 0 ? (
                                            <div className="d-flex flex-column gap-3 h-100 justify-content-center">
                                                <div>
                                                    <div className="d-flex justify-content-between mb-1 small fw-bold">
                                                        <span className="text-success">مكتملة ({totals.completedAppts})</span>
                                                        <span>{Math.round((totals.completedAppts / totals.patients) * 100)}%</span>
                                                    </div>
                                                    <div className="progress" style={{ height: '8px' }}>
                                                        <div className="progress-bar bg-success" style={{ width: `${(totals.completedAppts / totals.patients) * 100}%` }}></div>
                                                    </div>
                                                </div>

                                                <div>
                                                    <div className="d-flex justify-content-between mb-1 small fw-bold">
                                                        <span className="text-warning text-dark">لم يحضر ({totals.noShowAppts})</span>
                                                        <span>{Math.round((totals.noShowAppts / totals.patients) * 100)}%</span>
                                                    </div>
                                                    <div className="progress" style={{ height: '8px' }}>
                                                        <div className="progress-bar bg-warning" style={{ width: `${(totals.noShowAppts / totals.patients) * 100}%` }}></div>
                                                    </div>
                                                </div>

                                                <div>
                                                    <div className="d-flex justify-content-between mb-1 small fw-bold">
                                                        <span className="text-danger">ملغاة ({totals.cancelledAppts})</span>
                                                        <span>{Math.round((totals.cancelledAppts / totals.patients) * 100)}%</span>
                                                    </div>
                                                    <div className="progress" style={{ height: '8px' }}>
                                                        <div className="progress-bar bg-danger" style={{ width: `${(totals.cancelledAppts / totals.patients) * 100}%` }}></div>
                                                    </div>
                                                </div>

                                                <div className="mt-4 p-3 bg-light rounded text-center border">
                                                    <div className="text-muted small">إجمالي المواعيد المحجوزة</div>
                                                    <h3 className="mb-0 fw-bold">{totals.patients}</h3>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="text-center py-5 text-muted">
                                                لا توجد مواعيد في هذه الفترة
                                            </div>
                                        )}
                                    </Card.Body>
                                </Card>
                            </Col>
                        </Row>
                    </Tab>

                    <Tab eventKey="marketing" title={<><MessageCircle size={18} className="me-2 mb-1" />تقارير التسويق الذكي</>}>
                        {marketingLoading ? (
                            <div className="text-center p-5">جاري تحليل بيانات المرضى...</div>
                        ) : (
                            <Row className="g-4 mt-2">
                                {/* Birthdays Report */}
                                <Col md={6}>
                                    <Card className="shadow-sm border-0 border-top border-4 border-warning h-100">
                                        <Card.Header className="bg-white py-3 border-bottom d-flex align-items-center justify-content-between">
                                            <div className="d-flex align-items-center gap-2">
                                                <Gift size={22} className="text-warning" />
                                                <h6 className="mb-0 fw-bold">أعياد ميلاد هذا الأسبوع</h6>
                                                <Badge bg="warning" text="dark" pill className="ms-2">{birthdayPatients.length}</Badge>
                                            </div>
                                        </Card.Header>
                                        <Card.Body className="d-flex flex-column">
                                            <Form.Group className="mb-3">
                                                <Form.Label className="small fw-bold text-muted">النص التسويقي للرسالة المرفقة:</Form.Label>
                                                <Form.Control
                                                    as="textarea"
                                                    rows={3}
                                                    value={msgBirthday}
                                                    onChange={e => setMsgBirthday(e.target.value)}
                                                    className="bg-light border-0"
                                                />
                                            </Form.Group>

                                            <div className="flex-grow-1 overflow-auto" style={{ maxHeight: '400px' }}>
                                                {birthdayPatients.length > 0 ? (
                                                    <Table hover size="sm" className="align-middle mb-0">
                                                        <tbody>
                                                            {birthdayPatients.map(p => (
                                                                <tr key={p.id}>
                                                                    <td>
                                                                        <div className="fw-bold fs-6">{p.name}</div>
                                                                        <div className="small text-muted">{new Date(p.birthDate).toLocaleDateString('ar-EG', { month: 'long', day: 'numeric' })}</div>
                                                                    </td>
                                                                    <td className="text-end">
                                                                        <div className="d-flex gap-1 justify-content-end">
                                                                            <Button variant="success" size="sm" className="d-flex align-items-center gap-1 fw-bold" onClick={() => handleMarketingWhatsApp(p, 'birthday')}>
                                                                                <MessageCircle size={16} /> واتساب
                                                                            </Button>
                                                                            <Button variant="outline-primary" size="sm" onClick={() => handleMarkAsSent(p, 'birthday')} title="تم الإرسال - نقل للأرشيف">
                                                                                <CheckCircle2 size={16} />
                                                                            </Button>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </Table>
                                                ) : (
                                                    <div className="text-center py-5 text-muted h-100 d-flex flex-column justify-content-center">
                                                        <Gift size={40} className="mx-auto mb-3 opacity-25" />
                                                        <p>لا توجد أعياد ميلاد مسجلة حالياً.</p>
                                                    </div>
                                                )}
                                            </div>
                                        </Card.Body>
                                    </Card>
                                </Col>

                                {/* Inactive Patients Report */}
                                <Col md={6}>
                                    <Card className="shadow-sm border-0 border-top border-4 border-info h-100">
                                        <Card.Header className="bg-white py-3 border-bottom d-flex align-items-center justify-content-between">
                                            <div className="d-flex align-items-center gap-2">
                                                <PhoneOff size={22} className="text-info" />
                                                <h6 className="mb-0 fw-bold">انقطاع الزيارة لأكثر من 6 أشهر</h6>
                                                <Badge bg="info" pill className="ms-2">{inactivePatients.length}</Badge>
                                            </div>
                                        </Card.Header>
                                        <Card.Body className="d-flex flex-column">
                                            <Form.Group className="mb-3">
                                                <Form.Label className="small fw-bold text-muted">النص التسويقي للرسالة المرفقة (تذكير بالفحص):</Form.Label>
                                                <Form.Control
                                                    as="textarea"
                                                    rows={3}
                                                    value={msgInactive}
                                                    onChange={e => setMsgInactive(e.target.value)}
                                                    className="bg-light border-0"
                                                />
                                            </Form.Group>

                                            <div className="flex-grow-1 overflow-auto" style={{ maxHeight: '400px' }}>
                                                {inactivePatients.length > 0 ? (
                                                    <Table hover size="sm" className="align-middle mb-0">
                                                        <tbody>
                                                            {inactivePatients.map(p => (
                                                                <tr key={p.id}>
                                                                    <td>
                                                                        <div className="fw-bold fs-6">{p.name}</div>
                                                                        <div className="small text-danger">آخر زيارة: {p.lastVisitDate?.toDate ? p.lastVisitDate.toDate().toLocaleDateString('ar-EG') : new Date(p.lastVisitDate).toLocaleDateString('ar-EG')}</div>
                                                                    </td>
                                                                    <td className="text-end">
                                                                        <div className="d-flex gap-1 justify-content-end">
                                                                            <Button variant="success" size="sm" className="d-flex align-items-center gap-1 fw-bold" onClick={() => handleMarketingWhatsApp(p, 'inactive')}>
                                                                                <MessageCircle size={16} /> واتساب
                                                                            </Button>
                                                                            <Button variant="outline-primary" size="sm" onClick={() => handleMarkAsSent(p, 'inactive')} title="تم الإرسال - نقل للأرشيف">
                                                                                <CheckCircle2 size={16} />
                                                                            </Button>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </Table>
                                                ) : (
                                                    <div className="text-center py-5 text-muted h-100 d-flex flex-column justify-content-center">
                                                        <ListFilter size={40} className="mx-auto mb-3 opacity-25" />
                                                        <p>جميع مرضاك زاروا العيادة خلال الستة أشهر الماضية.</p>
                                                    </div>
                                                )}
                                            </div>
                                        </Card.Body>
                                    </Card>
                                </Col>

                                {/* Sent Archive / History */}
                                <Col md={12}>
                                    <Card className="shadow-sm border-0 border-top border-4 border-success mt-2">
                                        <Card.Header className="bg-white py-3 border-bottom d-flex align-items-center justify-content-between">
                                            <div className="d-flex align-items-center gap-2">
                                                <History size={22} className="text-success" />
                                                <h6 className="mb-0 fw-bold">سجل الرسائل المرسلة (الأرشيف)</h6>
                                                <Badge bg="success" pill className="ms-2">{marketingLogs.length}</Badge>
                                            </div>
                                            <Button variant="outline-secondary" size="sm" onClick={fetchMarketingData}>تحديث البيانات</Button>
                                        </Card.Header>
                                        <Card.Body className="p-0">
                                            <div className="table-responsive" style={{ maxHeight: '400px' }}>
                                                <Table hover className="align-middle mb-0">
                                                    <thead className="table-light">
                                                        <tr>
                                                            <th>اسم المريض</th>
                                                            <th>النوع</th>
                                                            <th>تاريخ الإرسال</th>
                                                            <th>الرسالة</th>
                                                            <th className="text-center">إجراءات</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {marketingLogs.length > 0 ? (
                                                            marketingLogs.map(log => (
                                                                <tr key={log.id}>
                                                                    <td>
                                                                        <div className="fw-bold">{log.patientName}</div>
                                                                        <div className="small text-muted">{log.patientPhone}</div>
                                                                    </td>
                                                                    <td>
                                                                        {log.campaignType === 'birthday' ? (
                                                                            <Badge bg="warning" text="dark">عيد ميلاد</Badge>
                                                                        ) : (
                                                                            <Badge bg="info">فحص دوري</Badge>
                                                                        )}
                                                                    </td>
                                                                    <td className="small">
                                                                        {log.sentAt?.toDate ? log.sentAt.toDate().toLocaleString('ar-EG') : new Date(log.sentAt).toLocaleString('ar-EG')}
                                                                    </td>
                                                                    <td>
                                                                        <div className="small text-muted text-truncate" style={{ maxWidth: '200px' }} title={log.message}>
                                                                            {log.message}
                                                                        </div>
                                                                    </td>
                                                                    <td className="text-center">
                                                                        <Button variant="outline-danger" size="sm" className="d-flex align-items-center gap-1 mx-auto" onClick={() => handleDeleteLog(log.id)}>
                                                                            <RotateCcw size={14} /> استرجاع
                                                                        </Button>
                                                                    </td>
                                                                </tr>
                                                            ))
                                                        ) : (
                                                            <tr>
                                                                <td colSpan="5" className="text-center py-5 text-muted">
                                                                    لم يتم تسجيل أي رسائل مرسلة بعد.
                                                                </td>
                                                            </tr>
                                                        )}
                                                    </tbody>
                                                </Table>
                                            </div>
                                        </Card.Body>
                                    </Card>
                                </Col>
                            </Row>
                        )}
                    </Tab>
                </Tabs>
            )}

            <style>{`
                @media print {
                    .print-hide { display: none !important; }
                    .print-show { display: block !important; }
                    body { background-color: white !important; }
                    .card { border: 1px solid #ddd !important; box-shadow: none !important; }
                    .bg-light { background-color: transparent !important; }
                }
            `}</style>
        </Container>
    );
};

export default ClinicReports;
