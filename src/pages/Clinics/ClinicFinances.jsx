import React, { useState, useEffect, useMemo } from 'react';
import { Container, Card, Table, Badge, Row, Col, Spinner, Form, Button } from 'react-bootstrap';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Banknote, TrendingUp, Clock, CheckCircle, Search, Filter } from 'lucide-react';
import { Link } from 'react-router-dom';

const ClinicFinances = () => {
    const { userProfile } = useAuth();
    const [commissions, setCommissions] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [selectedShop, setSelectedShop] = useState('');

    useEffect(() => {
        if (userProfile?.clinicId) {
            // Set default dates (e.g., first day of current month to today)
            const today = new Date();
            const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);

            // Format to YYYY-MM-DD for input fields
            setStartDate(firstDay.toISOString().split('T')[0]);
            setEndDate(today.toISOString().split('T')[0]);

            fetchCommissions();
        }
    }, [userProfile]);

    const fetchCommissions = async () => {
        setLoading(true);
        try {
            const q = query(
                collection(db, 'prizma_commissions'),
                where('clinicId', '==', userProfile.clinicId),
                orderBy('createdAt', 'desc')
            );

            const snap = await getDocs(q);
            const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            setCommissions(data);

        } catch (error) {
            console.error("Error fetching commissions:", error);
        }
        setLoading(false);
    };

    // Extract unique shops for filter
    const uniqueShops = useMemo(() => {
        const shops = new Set();
        commissions.forEach(c => {
            if (c.companyName) shops.add(c.companyName);
        });
        return Array.from(shops);
    }, [commissions]);

    // Apply filters and calculate stats
    const { filteredData, stats } = useMemo(() => {
        let filtered = [...commissions];

        // Date Filter
        if (startDate && endDate) {
            const start = new Date(startDate);
            start.setHours(0, 0, 0, 0);
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);

            filtered = filtered.filter(item => {
                const itemDate = item.createdAt?.toDate ? item.createdAt.toDate() : new Date();
                return itemDate >= start && itemDate <= end;
            });
        }

        // Shop Filter
        if (selectedShop) {
            filtered = filtered.filter(item => item.companyName === selectedShop);
        }

        // Calculate Stats
        let total = 0;
        let pending = 0;
        let paid = 0;

        filtered.forEach(item => {
            total += item.commissionAmount || 0;
            if (item.status === 'pending') {
                pending += item.commissionAmount || 0;
            } else if (item.status === 'paid') {
                paid += item.commissionAmount || 0;
            }
        });

        return { filteredData: filtered, stats: { totalEarned: total, pending, paid } };
    }, [commissions, startDate, endDate, selectedShop]);


    if (loading) {
        return <div className="text-center p-5"><Spinner animation="border" variant="primary" /></div>;
    }

    return (
        <Container fluid className="p-4" dir="rtl">
            <h3 className="mb-4 d-flex align-items-center">
                <Banknote size={24} className="me-2 text-primary" />
                عمولات المحلات (Prizma Link)
            </h3>

            {/* Filters Section */}
            <Card className="shadow-sm border-0 mb-4">
                <Card.Body>
                    <Row className="g-3 align-items-end">
                        <Col md={3}>
                            <Form.Group>
                                <Form.Label className="text-muted small mb-1"><Filter size={14} className="me-1" /> المحل البصري</Form.Label>
                                <Form.Select value={selectedShop} onChange={(e) => setSelectedShop(e.target.value)}>
                                    <option value="">كل المحلات</option>
                                    {uniqueShops.map((shop, idx) => (
                                        <option key={idx} value={shop}>{shop}</option>
                                    ))}
                                </Form.Select>
                            </Form.Group>
                        </Col>
                        <Col md={3}>
                            <Form.Group>
                                <Form.Label className="text-muted small mb-1">من تاريخ</Form.Label>
                                <Form.Control type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                            </Form.Group>
                        </Col>
                        <Col md={3}>
                            <Form.Group>
                                <Form.Label className="text-muted small mb-1">إلى تاريخ</Form.Label>
                                <Form.Control type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                            </Form.Group>
                        </Col>
                        <Col md={3}>
                            <Button variant="outline-secondary" className="w-100" onClick={() => {
                                setStartDate(''); setEndDate(''); setSelectedShop('');
                            }}>
                                عرض الكل المستمر
                            </Button>
                        </Col>
                    </Row>
                </Card.Body>
            </Card>

            <Row className="mb-4 g-3">
                <Col md={4}>
                    <Card className="shadow-sm border-0 border-end border-primary border-4 h-100">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <h6 className="text-muted mb-2">إجمالي العمولات المكتسبة</h6>
                                    <h3 className="mb-0 fw-bold">{stats.totalEarned.toFixed(2)} ج.م</h3>
                                </div>
                                <div className="bg-primary bg-opacity-10 p-3 rounded-circle text-primary">
                                    <TrendingUp size={24} />
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={4}>
                    <Card className="shadow-sm border-0 border-end border-warning border-4 h-100">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <h6 className="text-muted mb-2">رصيد معلق (غير مُحصل)</h6>
                                    <h3 className="mb-0 fw-bold">{stats.pending.toFixed(2)} ج.م</h3>
                                </div>
                                <div className="bg-warning bg-opacity-10 p-3 rounded-circle text-warning">
                                    <Clock size={24} />
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={4}>
                    <Card className="shadow-sm border-0 border-end border-success border-4 h-100">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <h6 className="text-muted mb-2">ما تم تحصيله فعلياً</h6>
                                    <h3 className="mb-0 fw-bold">{stats.paid.toFixed(2)} ج.م</h3>
                                </div>
                                <div className="bg-success bg-opacity-10 p-3 rounded-circle text-success">
                                    <CheckCircle size={24} />
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            <Card className="shadow-sm border-0">
                <Card.Header className="bg-white fw-bold py-3 d-flex justify-content-between align-items-center">
                    <span>جدول العمولات والإحالات الناجحة</span>
                    <Badge bg="primary" pill>{filteredData.length} عملية</Badge>
                </Card.Header>
                <Card.Body className="p-0">
                    <Table hover responsive className="mb-0 align-middle">
                        <thead className="table-light">
                            <tr>
                                <th>التاريخ</th>
                                <th>اسم العميل</th>
                                <th>اسم المحل</th>
                                <th>رقم الفاتورة</th>
                                <th>إجمالي الطلب</th>
                                <th>قيمة العمولة</th>
                                <th>حالة الدفع</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredData.length > 0 ? (
                                filteredData.map(comm => (
                                    <tr key={comm.id}>
                                        <td>
                                            {comm.createdAt?.toDate().toLocaleDateString('ar-EG')}
                                            <div className="text-muted small">{comm.createdAt?.toDate().toLocaleTimeString('ar-EG')}</div>
                                        </td>
                                        <td className="fw-bold">
                                            {comm.patientId ? (
                                                <Link to={`/clinic/patients/${comm.patientId}`} className="text-decoration-none text-primary">
                                                    {comm.patientName || '-'}
                                                </Link>
                                            ) : (
                                                comm.patientName || '-'
                                            )}
                                        </td>
                                        <td>
                                            <Badge bg="light" text="dark" className="border">
                                                {comm.companyName || 'محل بصريات'}
                                            </Badge>
                                        </td>
                                        <td className="text-muted">{comm.orderId}</td>
                                        <td>{comm.orderTotal} ج.م</td>
                                        <td className="fw-bold text-success">+{comm.commissionAmount} ج.م</td>
                                        <td>
                                            {comm.status === 'pending' ? (
                                                <Badge bg="warning" text="dark">معلق للإستلام</Badge>
                                            ) : (
                                                <Badge bg="success">تم التحصيل</Badge>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="7" className="text-center py-5 text-muted">
                                        لا توجد بيانات مطابقة للبحث أو لم يتم تسجيل أي عمولات خلال هذه الفترة.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </Card.Body>
            </Card>
        </Container>
    );
};

export default ClinicFinances;
