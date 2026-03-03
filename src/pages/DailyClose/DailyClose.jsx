import React, { useState, useEffect } from 'react';
import { Container, Card, Row, Col, Table, Form, Button, Badge, Alert } from 'react-bootstrap';
import { collection, query, where, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Lock, DollarSign, CreditCard, Banknote, ArrowRightLeft, CheckCircle } from 'lucide-react';
import { toast } from 'react-toastify';

const DailyClose = () => {
    const { userProfile } = useAuth();
    const [loading, setLoading] = useState(true);
    const [orders, setOrders] = useState([]);
    const [expenses, setExpenses] = useState([]);
    const [actualCash, setActualCash] = useState('');
    const [notes, setNotes] = useState('');
    const [closing, setClosing] = useState(false);
    const [alreadyClosed, setAlreadyClosed] = useState(false);
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchDayData();
        }
    }, [userProfile, selectedDate]);

    const fetchDayData = async () => {
        setLoading(true);
        try {
            // Check if already closed
            const closingsQ = query(
                collection(db, 'dailyClosings'),
                where('companyId', '==', userProfile.companyId),
                where('date', '==', selectedDate)
            );
            const closingsSnap = await getDocs(closingsQ);
            setAlreadyClosed(!closingsSnap.empty);

            // Fetch all orders for the day
            const allOrders = await fetchOrdersForDate(selectedDate);
            setOrders(allOrders);

            // Fetch expenses
            const allExpenses = await fetchExpensesForDate(selectedDate);
            setExpenses(allExpenses);
        } catch (error) {
            console.error("Error fetching daily data:", error);
        }
        setLoading(false);
    };

    const fetchOrdersForDate = async (dateStr) => {
        const startOfDay = new Date(dateStr);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(dateStr);
        endOfDay.setHours(23, 59, 59, 999);

        const ordersQ = query(
            collection(db, 'orders'),
            where('companyId', '==', userProfile.companyId)
        );
        const snap = await getDocs(ordersQ);
        return snap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .filter(order => {
                if (!order.orderDate) return false;
                const orderDate = order.orderDate.toDate ? order.orderDate.toDate() : new Date(order.orderDate);
                return orderDate >= startOfDay && orderDate <= endOfDay;
            });
    };

    const fetchExpensesForDate = async (dateStr) => {
        const expensesQ = query(
            collection(db, 'expenses'),
            where('companyId', '==', userProfile.companyId),
            where('date', '==', dateStr)
        );
        const snap = await getDocs(expensesQ);
        return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    };

    // Calculations
    const totalSales = orders.reduce((sum, o) => sum + (o.financials?.total || 0), 0);
    const totalDeposits = orders.reduce((sum, o) => sum + (o.financials?.deposit || 0), 0);
    const totalRemaining = orders.reduce((sum, o) => sum + (o.financials?.remaining || 0), 0);

    const cashOrders = orders.filter(o => o.financials?.paymentMethod === 'cash');
    const cardOrders = orders.filter(o => o.financials?.paymentMethod === 'card');
    const transferOrders = orders.filter(o => o.financials?.paymentMethod === 'transfer' || o.financials?.paymentMethod === 'instapay');

    const cashTotal = cashOrders.reduce((sum, o) => sum + (o.financials?.deposit || 0), 0);
    const cardTotal = cardOrders.reduce((sum, o) => sum + (o.financials?.deposit || 0), 0);
    const transferTotal = transferOrders.reduce((sum, o) => sum + (o.financials?.deposit || 0), 0);

    const totalExpenses = expenses.reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);

    const expectedCash = cashTotal - totalExpenses;
    const cashDifference = actualCash ? parseFloat(actualCash) - expectedCash : 0;

    const handleClose = async () => {
        setClosing(true);
        try {
            await addDoc(collection(db, 'dailyClosings'), {
                companyId: userProfile.companyId,
                date: selectedDate,
                orderCount: orders.length,
                totalSales,
                totalDeposits,
                totalRemaining,
                cashTotal,
                cardTotal,
                transferTotal,
                totalExpenses, // Save total expenses
                expectedCash,
                actualCash: parseFloat(actualCash) || 0,
                cashDifference,
                notes,
                closedBy: userProfile.name || 'Admin',
                createdAt: serverTimestamp(),
            });
            setAlreadyClosed(true);
            toast?.success?.('تم تقفيل اليومية بنجاح ✅');
        } catch (error) {
            console.error("Error closing day:", error);
            toast?.error?.('حدث خطأ أثناء التقفيل');
        }
        setClosing(false);
    };

    if (loading) return <div className="text-center p-5">جاري التحميل...</div>;

    return (
        <Container fluid className="p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
                <h3 className="mb-0">
                    <Lock size={24} className="me-2" />
                    تقفيل اليومية
                </h3>
                <Form.Control
                    type="date"
                    value={selectedDate}
                    onChange={e => setSelectedDate(e.target.value)}
                    style={{ width: 200 }}
                />
            </div>

            {alreadyClosed && (
                <Alert variant="success" className="d-flex align-items-center">
                    <CheckCircle size={20} className="me-2" />
                    <strong>تم تقفيل هذا اليوم بالفعل</strong>
                </Alert>
            )}

            {/* Summary Cards */}
            <Row className="mb-4 g-3">
                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 border-start border-4 border-success h-100">
                        <Card.Body className="text-center">
                            <div className="text-muted small mb-1">إجمالي المبيعات</div>
                            <h3 className="text-success fw-bold">{totalSales.toLocaleString()} ج.م</h3>
                            <small className="text-muted">{orders.length} طلب</small>
                        </Card.Body>
                    </Card>
                </Col>
                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 border-start border-4 border-primary h-100">
                        <Card.Body className="text-center">
                            <div className="text-muted small mb-1">المقبوضات (المدفوع)</div>
                            <h3 className="text-primary fw-bold">{totalDeposits.toLocaleString()} ج.م</h3>
                        </Card.Body>
                    </Card>
                </Col>
                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 border-start border-4 border-warning h-100">
                        <Card.Body className="text-center">
                            <div className="text-muted small mb-1">المتبقي (آجل)</div>
                            <h3 className="text-warning fw-bold">{totalRemaining.toLocaleString()} ج.م</h3>
                        </Card.Body>
                    </Card>
                </Col>
                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 border-start border-4 border-info h-100">
                        <Card.Body className="text-center">
                            <div className="text-muted small mb-1">المتوسط لكل طلب</div>
                            <h3 className="text-info fw-bold">
                                {orders.length > 0 ? Math.round(totalSales / orders.length).toLocaleString() : 0} ج.م
                            </h3>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Payment Breakdown */}
            <Row className="mb-4 g-3">
                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Body>
                            <div className="d-flex align-items-center mb-2">
                                <Banknote size={20} className="text-success me-2" />
                                <h6 className="mb-0">كاش</h6>
                            </div>
                            <h4>{cashTotal.toLocaleString()} ج.م</h4>
                            <small className="text-muted">{cashOrders.length} طلب</small>
                        </Card.Body>
                    </Card>
                </Col>
                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Body>
                            <div className="d-flex align-items-center mb-2">
                                <CreditCard size={20} className="text-primary me-2" />
                                <h6 className="mb-0">فيزا / بطاقة</h6>
                            </div>
                            <h4>{cardTotal.toLocaleString()} ج.م</h4>
                            <small className="text-muted">{cardOrders.length} طلب</small>
                        </Card.Body>
                    </Card>
                </Col>
                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Body>
                            <div className="d-flex align-items-center mb-2">
                                <ArrowRightLeft size={20} className="text-info me-2" />
                                <h6 className="mb-0">تحويل / انستاباي</h6>
                            </div>
                            <h4>{transferTotal.toLocaleString()} ج.م</h4>
                            <small className="text-muted">{transferOrders.length} طلب</small>
                        </Card.Body>
                    </Card>
                </Col>
                <Col xs={6} md={3}>
                    <Card className="shadow-sm border-0 h-100 bg-light">
                        <Card.Body>
                            <div className="d-flex align-items-center mb-2">
                                <Banknote size={20} className="text-danger me-2" />
                                <h6 className="mb-0 text-danger">مصروفات اليوم</h6>
                            </div>
                            <h4 className="text-danger">-{totalExpenses.toLocaleString()} ج.م</h4>
                            <small className="text-muted">{expenses.length} بند</small>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Cash Reconciliation */}
            {!alreadyClosed && (
                <Card className="shadow-sm border-0 mb-4">
                    <Card.Header className="bg-white"><h5 className="mb-0">مطابقة الخزنة</h5></Card.Header>
                    <Card.Body>
                        <Row className="align-items-end">
                            <Col xs={6} md={3}>
                                <Form.Group>
                                    <Form.Label>المتوقع في الخزنة (كاش)</Form.Label>
                                    <Form.Control type="text" value={`${expectedCash.toLocaleString()} ج.م`} disabled className="fw-bold" />
                                </Form.Group>
                            </Col>
                            <Col md={3}>
                                <Form.Group>
                                    <Form.Label>المبلغ الفعلي في الخزنة</Form.Label>
                                    <Form.Control
                                        type="number"
                                        value={actualCash}
                                        onChange={e => setActualCash(e.target.value)}
                                        placeholder="أدخل المبلغ الفعلي"
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={3}>
                                <Form.Group>
                                    <Form.Label>الفرق</Form.Label>
                                    <Form.Control
                                        type="text"
                                        value={actualCash ? `${cashDifference >= 0 ? '+' : ''}${cashDifference.toLocaleString()} ج.م` : '-'}
                                        disabled
                                        className={`fw-bold ${cashDifference > 0 ? 'text-success' : cashDifference < 0 ? 'text-danger' : ''}`}
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={3}>
                                <Form.Group>
                                    <Form.Label>ملاحظات</Form.Label>
                                    <Form.Control
                                        type="text"
                                        value={notes}
                                        onChange={e => setNotes(e.target.value)}
                                        placeholder="ملاحظات اختيارية"
                                    />
                                </Form.Group>
                            </Col>
                        </Row>
                        <div className="mt-4 text-end">
                            <Button
                                variant="danger"
                                size="lg"
                                onClick={handleClose}
                                disabled={closing}
                            >
                                <Lock size={18} className="me-2" />
                                {closing ? 'جاري التقفيل...' : 'تقفيل اليومية'}
                            </Button>
                        </div>
                    </Card.Body>
                </Card>
            )}

            {/* Expenses Detail Table */}
            <Card className="shadow-sm border-0 mb-4">
                <Card.Header className="bg-white">
                    <h5 className="mb-0 text-danger">مصروفات اليوم ({expenses.length})</h5>
                </Card.Header>
                <Card.Body className="p-0">
                    {/* Desktop Table */}
                    <div className="d-none d-md-block">
                        <Table hover responsive className="mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>التصنيف</th>
                                    <th>الوصف</th>
                                    <th>المبلغ (ج.م)</th>
                                    <th>بواسطة</th>
                                </tr>
                            </thead>
                            <tbody>
                                {expenses.map(expense => (
                                    <tr key={expense.id}>
                                        <td><Badge bg="secondary">{expense.category}</Badge></td>
                                        <td>{expense.description || '-'}</td>
                                        <td className="fw-bold text-danger">-{parseFloat(expense.amount).toLocaleString()}</td>
                                        <td>{expense.createdByName}</td>
                                    </tr>
                                ))}
                                {expenses.length === 0 && (
                                    <tr><td colSpan="4" className="text-center py-4 text-muted">لا توجد مصروفات لهذا اليوم</td></tr>
                                )}
                            </tbody>
                        </Table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="d-md-none p-2">
                        {expenses.length > 0 ? expenses.map(expense => (
                            <div key={expense.id} className="mobile-data-card">
                                <div className="mdc-header">
                                    <Badge bg="secondary">{expense.category}</Badge>
                                    <span className="fw-bold text-danger">-{parseFloat(expense.amount).toLocaleString()} ج.م</span>
                                </div>
                                {expense.description && <div className="text-muted small">{expense.description}</div>}
                                <div className="mdc-subtitle mt-1">{expense.createdByName}</div>
                            </div>
                        )) : (
                            <p className="text-center text-muted py-3">لا توجد مصروفات</p>
                        )}
                    </div>
                </Card.Body>
            </Card>

            {/* Orders Table */}
            <Card className="shadow-sm border-0">
                <Card.Header className="bg-white">
                    <h5 className="mb-0">طلبات اليوم ({orders.length})</h5>
                </Card.Header>
                <Card.Body className="p-0">
                    {/* Desktop Table */}
                    <div className="d-none d-md-block">
                        <Table hover responsive className="mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>رقم الطلب</th>
                                    <th>العميل</th>
                                    <th>الإجمالي</th>
                                    <th>المدفوع</th>
                                    <th>المتبقي</th>
                                    <th>طريقة الدفع</th>
                                </tr>
                            </thead>
                            <tbody>
                                {orders.map(order => (
                                    <tr key={order.id}>
                                        <td className="fw-bold">{order.orderId || order.id.slice(0, 8)}</td>
                                        <td>{order.customer?.name || '-'}</td>
                                        <td>{order.financials?.total || 0} ج.م</td>
                                        <td className="text-success">{order.financials?.deposit || 0} ج.م</td>
                                        <td className="text-warning">{order.financials?.remaining || 0} ج.م</td>
                                        <td>
                                            <Badge bg={
                                                order.financials?.paymentMethod === 'cash' ? 'success' :
                                                    order.financials?.paymentMethod === 'card' ? 'primary' : 'info'
                                            }>
                                                {order.financials?.paymentMethod === 'cash' ? 'كاش' :
                                                    order.financials?.paymentMethod === 'card' ? 'بطاقة' : 'تحويل'}
                                            </Badge>
                                        </td>
                                    </tr>
                                ))}
                                {orders.length === 0 && (
                                    <tr><td colSpan="6" className="text-center py-4 text-muted">لا توجد طلبات لهذا اليوم</td></tr>
                                )}
                            </tbody>
                        </Table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="d-md-none p-2">
                        {orders.length > 0 ? orders.map(order => (
                            <div key={order.id} className="mobile-data-card">
                                <div className="mdc-header">
                                    <div>
                                        <div className="mdc-title">{order.customer?.name || '-'}</div>
                                        <div className="mdc-subtitle">#{order.orderId || order.id.slice(0, 8)}</div>
                                    </div>
                                    <Badge bg={
                                        order.financials?.paymentMethod === 'cash' ? 'success' :
                                            order.financials?.paymentMethod === 'card' ? 'primary' : 'info'
                                    }>
                                        {order.financials?.paymentMethod === 'cash' ? 'كاش' :
                                            order.financials?.paymentMethod === 'card' ? 'بطاقة' : 'تحويل'}
                                    </Badge>
                                </div>
                                <div className="mdc-body">
                                    <div className="mdc-field">
                                        <span className="mdc-label">الإجمالي</span>
                                        <span className="mdc-value">{order.financials?.total || 0} ج.م</span>
                                    </div>
                                    <div className="mdc-field">
                                        <span className="mdc-label">المدفوع</span>
                                        <span className="mdc-value text-success">{order.financials?.deposit || 0}</span>
                                    </div>
                                    <div className="mdc-field">
                                        <span className="mdc-label">المتبقي</span>
                                        <span className="mdc-value text-warning">{order.financials?.remaining || 0}</span>
                                    </div>
                                </div>
                            </div>
                        )) : (
                            <p className="text-center text-muted py-3">لا توجد طلبات</p>
                        )}
                    </div>
                </Card.Body>
            </Card>
        </Container>
    );
};

export default DailyClose;
