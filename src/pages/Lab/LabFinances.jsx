import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Badge, Spinner, Table, Tabs, Tab } from 'react-bootstrap';
import { labService } from '../../services/labService';
import { dbService } from '../../services/db';
import { useAuth } from '../../context/AuthContext';
import { DollarSign, History, TrendingUp, AlertCircle, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'react-toastify';

const LabFinances = () => {
    const { userProfile } = useAuth();
    const [stats, setStats] = useState({
        balance: 0,
        totalEarned: 0,
        totalPaid: 0
    });
    const [payments, setPayments] = useState([]);
    const [unpaidOrders, setUnpaidOrders] = useState([]);
    const [settledOrders, setSettledOrders] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (userProfile?.labId) {
            fetchData();
        }
    }, [userProfile]);

    const fetchData = async () => {
        setLoading(true);
        try {
            // 1. Get current balance from Lab doc
            const labs = await labService.getLabs(userProfile.companyId);
            const myLab = labs.find(l => l.id === userProfile.labId);

            // 2. Get Payment History
            const paymentHistory = await labService.getLabPayments(userProfile.labId, userProfile.companyId);

            // 3. Instead of summing all orders dynamically, we use the canonical currentBalance
            // from the lab document to ensure 100% consistency with the Lab Ledger.
            const paid = paymentHistory.reduce((sum, p) => sum + (p.amount || 0), 0);
            const currentBalance = myLab?.currentBalance || 0;

            setStats({
                balance: currentBalance,
                totalEarned: currentBalance + paid, // Derived total earned based on balance + total paid
                totalPaid: paid
            });
            setPayments(paymentHistory);

            // Fetch orders for this lab
            const allOrders = await dbService.getAllByCompany('orders', userProfile.companyId);
            // Only consider orders that have a cost associated
            const labOrders = allOrders.filter(o =>
                o.lab_details?.labId === userProfile.labId &&
                (o.lab_details?.totalCost || 0) > 0
            );

            setUnpaidOrders(labOrders.filter(o => o.lab_details?.paymentStatus !== 'settled'));
            setSettledOrders(labOrders.filter(o => o.lab_details?.paymentStatus === 'settled'));
        } catch (error) {
            console.error("Error fetching lab finances:", error);
            toast.error("فشل تحميل البيانات المالية");
        }
        setLoading(false);
    };

    if (loading) return <div className="text-center p-5 mt-5"><Spinner animation="border" variant="primary" /></div>;

    return (
        <Container fluid className="p-4 bg-light min-vh-100" dir="rtl">
            <h4 className="mb-4 fw-bold">الحساب المالي للمعمل</h4>

            <Row className="g-3 mb-4">
                <Col md={4}>
                    <Card className="border-0 shadow-sm bg-primary text-white">
                        <Card.Body className="p-4">
                            <div className="d-flex justify-content-between align-items-center mb-3">
                                <div>
                                    <h6 className="opacity-75 mb-1">الرصيد المستحق لك</h6>
                                    <h2 className="mb-0 fw-bold">{stats.balance} ج.م</h2>
                                </div>
                                <div className="bg-white bg-opacity-20 p-3 rounded-circle">
                                    <AlertCircle size={28} />
                                </div>
                            </div>
                            <div className="small bg-white bg-opacity-10 p-2 rounded text-center">
                                هذا المبلغ يمثل إجمالي مديونية المحل طرفكم
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={4}>
                    <Card className="border-0 shadow-sm">
                        <Card.Body className="p-4">
                            <div className="d-flex justify-content-between align-items-center mb-3">
                                <div>
                                    <h6 className="text-muted mb-1">إجمالي ما تم كسبه</h6>
                                    <h2 className="mb-0 fw-bold text-success">{stats.totalEarned} ج.م</h2>
                                </div>
                                <div className="bg-success bg-opacity-10 p-3 rounded-circle text-success">
                                    <TrendingUp size={28} />
                                </div>
                            </div>
                            <div className="small text-muted">إجمالي تكاليف جميع الطلبات المنفذة</div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={4}>
                    <Card className="border-0 shadow-sm">
                        <Card.Body className="p-4">
                            <div className="d-flex justify-content-between align-items-center mb-3">
                                <div>
                                    <h6 className="text-muted mb-1">إجمالي ما تم استلامه</h6>
                                    <h2 className="mb-0 fw-bold text-info">{stats.totalPaid} ج.م</h2>
                                </div>
                                <div className="bg-info bg-opacity-10 p-3 rounded-circle text-info">
                                    <CheckCircle size={28} />
                                </div>
                            </div>
                            <div className="small text-muted">إجمالي الدفعات التي تم استلامها من المحل</div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            <Tabs defaultActiveKey="unpaid" className="mb-4 custom-tabs">
                <Tab eventKey="unpaid" title={`طلبات مستحقة (${unpaidOrders.length})`}>
                    <Card className="shadow-sm border-0">
                        <Card.Body className="p-0">
                            <Table hover responsive className="mb-0 align-middle">
                                <thead className="table-light">
                                    <tr>
                                        <th>الطلب / العميل</th>
                                        <th>التاريخ</th>
                                        <th>التكلفة الإجمالية</th>
                                        <th>المدفوع مسبقاً</th>
                                        <th>المتبقي المستحق</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {unpaidOrders.map(order => {
                                        const totalCost = order.lab_details?.totalCost || 0;
                                        const paid = order.lab_details?.paidAmount || 0;
                                        const remaining = totalCost - paid;

                                        return (
                                            <tr key={order.id}>
                                                <td>
                                                    <div className="fw-bold text-primary">#{order.orderId || order.id.slice(-6).toUpperCase()}</div>
                                                    <div className="text-muted small mt-1">{order.customer?.name || 'عميل غير مسجل'}</div>
                                                </td>
                                                <td>{format(new Date(order.createdAt?.toDate()), 'dd MMM yyyy')}</td>
                                                <td className="fw-bold">{totalCost} ج.م</td>
                                                <td className="text-success">{paid} ج.م</td>
                                                <td className="text-danger fw-bold">{remaining} ج.م</td>
                                            </tr>
                                        );
                                    })}
                                    {unpaidOrders.length === 0 && (
                                        <tr>
                                            <td colSpan="5" className="text-center py-5 text-muted">لا يوجد طلبات مستحقة لك</td>
                                        </tr>
                                    )}
                                </tbody>
                            </Table>
                        </Card.Body>
                    </Card>
                </Tab>

                <Tab eventKey="settled" title={`طلبات تمت تسويتها (${settledOrders.length})`}>
                    <Card className="shadow-sm border-0">
                        <Card.Body className="p-0">
                            <Table hover responsive className="mb-0 align-middle">
                                <thead className="table-light">
                                    <tr>
                                        <th>الطلب / العميل</th>
                                        <th>التاريخ</th>
                                        <th>التكلفة الإجمالية</th>
                                        <th>حالة الدفع</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {settledOrders.map(order => (
                                        <tr key={order.id}>
                                            <td>
                                                <div className="fw-bold text-primary">#{order.orderId || order.id.slice(-6).toUpperCase()}</div>
                                                <div className="text-muted small mt-1">{order.customer?.name || 'عميل غير مسجل'}</div>
                                            </td>
                                            <td>{format(new Date(order.createdAt?.toDate()), 'dd MMM yyyy')}</td>
                                            <td className="fw-bold">{order.lab_details?.totalCost || 0} ج.م</td>
                                            <td><Badge bg="success">تمت التسوية بالكامل</Badge></td>
                                        </tr>
                                    ))}
                                    {settledOrders.length === 0 && (
                                        <tr>
                                            <td colSpan="4" className="text-center py-5 text-muted">لا يوجد طلبات مسددة بالكامل</td>
                                        </tr>
                                    )}
                                </tbody>
                            </Table>
                        </Card.Body>
                    </Card>
                </Tab>

                <Tab eventKey="history" title="سجل المدفوعات المستلمة">
                    <Card className="shadow-sm border-0">
                        <Card.Body className="p-0">
                            <Table hover responsive className="mb-0 align-middle text-center">
                                <thead className="table-light">
                                    <tr>
                                        <th>التاريخ</th>
                                        <th>المبلغ</th>
                                        <th>ملاحظات</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {payments.map(pay => (
                                        <tr key={pay.id}>
                                            <td>{pay.date?.toDate ? format(pay.date.toDate(), 'dd MMM yyyy') : (pay.date || '-')}</td>
                                            <td className="fw-bold text-success">{pay.amount} ج.م</td>
                                            <td className="text-muted small">{pay.notes || 'سداد دفعة تحت الحساب'}</td>
                                        </tr>
                                    ))}
                                    {payments.length === 0 && (
                                        <tr>
                                            <td colSpan="3" className="py-5 text-muted">لا يوجد سجل مدفوعات متاح حالياً</td>
                                        </tr>
                                    )}
                                </tbody>
                            </Table>
                        </Card.Body>
                    </Card>
                </Tab>
            </Tabs>
        </Container>
    );
};

export default LabFinances;
