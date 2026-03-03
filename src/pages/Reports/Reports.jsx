import React, { useState, useEffect } from 'react';
import { Container, Card, Row, Col, Table, Form, Button, Tabs, Tab, Badge } from 'react-bootstrap';
import { collection, query, where, getDocs, addDoc, deleteDoc, doc, serverTimestamp, orderBy } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { BarChart3, Download, Printer, Calendar, MessageCircle, CheckCircle2, RotateCcw, Gift, UserMinus } from 'lucide-react';
import { toast } from 'react-toastify';

const Reports = () => {
    const { userProfile } = useAuth();
    const [loading, setLoading] = useState(false);
    const [orders, setOrders] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [products, setProducts] = useState([]);
    const [expenses, setExpenses] = useState([]);
    const [totalShopCustomers, setTotalShopCustomers] = useState(0);
    const [customersWithBday, setCustomersWithBday] = useState(0);
    const [marketingLoading, setMarketingLoading] = useState(false);
    const [birthdayCustomers, setBirthdayCustomers] = useState([]);
    const [inactiveCustomers, setInactiveCustomers] = useState([]);
    const [marketingLogs, setMarketingLogs] = useState([]);
    const [msgBirthday, setMsgBirthday] = useState('كل عام وأنت بخير بمناسبة عيد ميلادك 🎉 يسعدنا تقديم خصم خاص لك من محلنا كهدية لك.');
    const [msgInactive, setMsgInactive] = useState('مرحباً بك، لاحظنا غيابك عنا منذ فترة. نحن في انتظارك بخصم خاص عند زيارتك القادمة للمحل.');

    const today = new Date();
    const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
    const [dateFrom, setDateFrom] = useState(firstOfMonth);
    const [dateTo, setDateTo] = useState(today.toISOString().split('T')[0]);

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchAllData();
            fetchMarketingData();
        }
    }, [userProfile]);

    const fetchAllData = async () => {
        setLoading(true);
        try {
            const [ordersSnap, customersSnap, productsSnap, expensesSnap] = await Promise.all([
                getDocs(query(collection(db, 'orders'), where('companyId', '==', userProfile.companyId))),
                getDocs(query(collection(db, 'customers'), where('companyId', '==', userProfile.companyId))),
                getDocs(query(collection(db, 'products'), where('companyId', '==', userProfile.companyId))),
                getDocs(query(collection(db, 'expenses'), where('companyId', '==', userProfile.companyId))),
            ]);
            setOrders(ordersSnap.docs.map(d => ({ id: d.id, ...d.data() })));
            setCustomers(customersSnap.docs.map(d => ({ id: d.id, ...d.data() })));
            setProducts(productsSnap.docs.map(d => ({ id: d.id, ...d.data() })));
            setExpenses(expensesSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (err) {
            console.error("Error fetching report data:", err);
        }
        setLoading(false);
    };

    const fetchMarketingData = async () => {
        if (!userProfile?.companyId) return;
        setMarketingLoading(true);
        try {
            // 1. Fetch Logs
            const logsSnap = await getDocs(query(collection(db, 'shop_marketing_logs'), where('companyId', '==', userProfile.companyId)));
            const logs = logsSnap.docs.map(d => ({ id: d.id, ...d.data() }))
                .sort((a, b) => (b.sentAt?.toDate?.() || 0) - (a.sentAt?.toDate?.() || 0));
            setMarketingLogs(logs);

            // 2. Fetch Customers and Orders
            const [custSnap, ordersSnap] = await Promise.all([
                getDocs(query(collection(db, 'customers'), where('companyId', '==', userProfile.companyId))),
                getDocs(query(collection(db, 'orders'), where('companyId', '==', userProfile.companyId)))
            ]);

            const allCustomers = custSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            const allOrders = ordersSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            setTotalShopCustomers(allCustomers.length);

            // Reference Dates
            const todayNow = new Date();
            const startOfToday = new Date(todayNow.getFullYear(), todayNow.getMonth(), todayNow.getDate());

            // Range start: Beginning of this calendar week (Sunday)
            const weekStart = new Date(startOfToday);
            weekStart.setDate(startOfToday.getDate() - startOfToday.getDay());

            // Range end: Support a 10-day lookahead from the start of the week
            const endOfWeek = new Date(weekStart);
            endOfWeek.setDate(weekStart.getDate() + 10);
            const sixMonthsAgo = new Date(startOfToday);
            sixMonthsAgo.setMonth(startOfToday.getMonth() - 6);

            console.log(`[Marketing] Total Customers for ${userProfile.companyId}: ${allCustomers.length}`);
            if (allCustomers.length > 0) {
                console.log(`[Marketing] First Customer sample fields:`, Object.keys(allCustomers[0]));
                allCustomers.slice(0, 3).forEach(c => {
                    console.log(`[Marketing] Customer ${c.name}: dob=${c.dob}, birthDate=${c.birthDate}`);
                });
            }

            const bdays = [];
            const inactives = [];
            let withBday = 0;

            allCustomers.forEach(c => {
                const bDateValue = c.dob || c.birthDate;

                if (bDateValue) {
                    withBday++;
                    let bMonth, bDay;

                    try {
                        let dt = null;
                        if (bDateValue.toDate) {
                            dt = bDateValue.toDate();
                        } else if (typeof bDateValue === 'string') {
                            const clean = bDateValue.trim();
                            if (clean && clean !== 'null' && clean !== 'undefined') {
                                // Try parsing common delimiters: -, /, or .
                                const parts = clean.split(/[-/.]/);
                                if (parts.length === 3) {
                                    const p0 = parseInt(parts[0], 10);
                                    const p1 = parseInt(parts[1], 10);
                                    const p2 = parseInt(parts[2], 10);

                                    if (p0 > 100) { // YYYY-MM-DD
                                        dt = new Date(p0, p1 - 1, p2);
                                    } else if (p2 > 100) { // DD-MM-YYYY or MM-DD-YYYY
                                        // Assume DD-MM-YYYY (Egypt/International standard)
                                        dt = new Date(p2, p1 - 1, p0);
                                    } else {
                                        dt = new Date(clean);
                                    }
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

                            // Construct a date for their birthday THIS week/year
                            const bDayThisYear = new Date(weekStart.getFullYear(), bMonth, bDay);

                            // If birthday has passed the start of this week, check against next year's
                            if (bDayThisYear < weekStart) {
                                bDayThisYear.setFullYear(weekStart.getFullYear() + 1);
                            }

                            if (bDayThisYear >= weekStart && bDayThisYear <= endOfWeek) {
                                console.log(`[Marketing] Match: ${c.name} (${bDateValue}) -> Next Bday: ${bDayThisYear.toDateString()}`);
                                bdays.push({ ...c, parsedBdayObj: bDayThisYear });
                            }
                        }
                    } catch (e) {
                        console.error(`[Marketing] Error for ${c.name}:`, e);
                    }
                }

                const cOrders = allOrders.filter(o => o.customerId === c.id);
                if (cOrders.length > 0) {
                    const latest = cOrders.sort((a, b) => (b.orderDate?.toDate?.() || 0) - (a.orderDate?.toDate?.() || 0))[0];
                    const lastDate = latest.orderDate?.toDate ? latest.orderDate.toDate() : new Date(latest.orderDate);
                    if (lastDate < sixMonthsAgo && !logs.find(l => l.customerId === c.id && l.campaignType === 'inactive')) {
                        inactives.push({ ...c, lastOrderDate: lastDate });
                    }
                }
            });

            const filteredBdays = bdays.filter(c => {
                const wasSent = logs.find(l => l.customerId === c.id && l.campaignType === 'birthday');
                if (!wasSent) return true;
                const sentAt = wasSent.sentAt?.toDate ? wasSent.sentAt.toDate() : new Date(wasSent.sentAt);
                return (todayNow - sentAt) / (1000 * 60 * 60 * 24) > 330;
            });

            setBirthdayCustomers(filteredBdays.sort((a, b) => {
                // Use the parsed object for accurate chronological sorting within the week
                return a.parsedBdayObj.getTime() - b.parsedBdayObj.getTime();
            }));
            setInactiveCustomers(inactives.sort((a, b) => a.lastOrderDate - b.lastOrderDate));
            setCustomersWithBday(withBday);

        } catch (error) {
            console.error("Error fetching shop marketing data:", error);
        }
        setMarketingLoading(false);
    };

    const handleMarkAsSent = async (customer, type) => {
        try {
            await addDoc(collection(db, 'shop_marketing_logs'), {
                companyId: userProfile.companyId,
                customerId: customer.id,
                customerName: customer.name,
                customerPhone: customer.phone,
                campaignType: type,
                message: type === 'birthday' ? msgBirthday : msgInactive,
                sentAt: serverTimestamp()
            });
            toast.success("تم نقل العميل للأرشيف");
            fetchMarketingData();
        } catch (error) {
            console.error("Error marking as sent:", error);
            toast.error("حدث خطأ أثناء الحفظ");
        }
    };

    const handleDeleteLog = async (logId) => {
        if (!window.confirm("هل تريد بالتأكيد التراجع عن إرسال هذه الرسالة؟ سيعود العميل كتقرير نشط.")) return;
        try {
            await deleteDoc(doc(db, 'shop_marketing_logs', logId));
            toast.info("تم استعادة العميل للتقارير النشطة");
            fetchMarketingData();
        } catch (error) {
            console.error("Error deleting log:", error);
            toast.error("حدث خطأ أثناء الحذف");
        }
    };

    const handleMarketingWhatsApp = (customer, type) => {
        const msg = type === 'birthday' ? msgBirthday : msgInactive;
        const phone = customer.phone?.replace(/\D/g, '');
        if (!phone) {
            toast.error("رقم الهاتف غير متوفر");
            return;
        }
        const url = `https://wa.me/${phone.startsWith('2') ? '' : '2'}${phone}?text=${encodeURIComponent(msg)}`;
        window.open(url, '_blank');
    };

    // Filter orders by date range
    const filterByDate = (item, dateField) => {
        if (!item[dateField]) return false;
        const d = new Date(item[dateField].toDate ? item[dateField].toDate() : item[dateField]);
        const from = new Date(dateFrom); from.setHours(0, 0, 0, 0);
        const to = new Date(dateTo); to.setHours(23, 59, 59, 999);
        return d >= from && d <= to;
    };

    const filteredOrders = orders.filter(o => filterByDate(o, 'orderDate'));
    const filteredExpenses = expenses.filter(e => filterByDate(e, 'date'));

    // Sales stats
    const totalRevenue = filteredOrders.reduce((s, o) => s + (o.financials?.total || 0), 0);
    const totalDeposits = filteredOrders.reduce((s, o) => s + (o.financials?.deposit || 0), 0);
    const totalRemaining = filteredOrders.reduce((s, o) => s + (o.financials?.remaining || 0), 0);

    // Financials
    const totalExpenses = filteredExpenses.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
    const netProfit = totalRevenue - totalExpenses;

    const orderCount = filteredOrders.length;
    const avgOrder = orderCount > 0 ? Math.round(totalRevenue / orderCount) : 0;

    // Payment breakdown
    const paymentBreakdown = filteredOrders.reduce((acc, o) => {
        const method = o.financials?.paymentMethod || 'other';
        acc[method] = (acc[method] || 0) + (o.financials?.deposit || 0);
        return acc;
    }, {});

    // Top products
    const productSales = {};
    filteredOrders.forEach(o => {
        (o.items || []).forEach(item => {
            const key = item.name || item.productId || 'unknown';
            if (!productSales[key]) productSales[key] = { name: key, qty: 0, revenue: 0 };
            productSales[key].qty += item.qty || 1;
            productSales[key].revenue += (item.price || 0) * (item.qty || 1);
        });
    });
    const topProducts = Object.values(productSales).sort((a, b) => b.revenue - a.revenue).slice(0, 10);

    // Top customers (from all orders)
    const customerSpending = {};
    filteredOrders.forEach(o => {
        const cid = o.customerId;
        if (!cid) return;
        if (!customerSpending[cid]) customerSpending[cid] = { name: o.customer?.name || '-', total: 0, count: 0 };
        customerSpending[cid].total += o.financials?.total || 0;
        customerSpending[cid].count += 1;
    });
    const topCustomers = Object.values(customerSpending).sort((a, b) => b.total - a.total).slice(0, 10);

    // Outstanding balances
    const outstandingOrders = orders.filter(o => (o.financials?.remaining || 0) > 0)
        .sort((a, b) => (b.financials?.remaining || 0) - (a.financials?.remaining || 0));
    const totalOutstanding = outstandingOrders.reduce((s, o) => s + (o.financials?.remaining || 0), 0);

    // Export CSV
    const exportCSV = (data, filename) => {
        if (!data.length) return;
        const headers = Object.keys(data[0]);
        const csv = [headers.join(','), ...data.map(row => headers.map(h => `"${row[h] || ''}"`).join(','))].join('\n');
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        link.click();
    };

    const handleExportSales = () => {
        exportCSV(filteredOrders.map(o => ({
            'رقم الطلب': o.orderId || o.id.slice(0, 8),
            'العميل': o.customer?.name || '-',
            'التاريخ': o.orderDate?.toDate ? o.orderDate.toDate().toLocaleDateString('ar-EG') : '-',
            'الإجمالي': o.financials?.total || 0,
            'المدفوع': o.financials?.deposit || 0,
            'المتبقي': o.financials?.remaining || 0,
            'طريقة الدفع': o.financials?.paymentMethod || '-',
            'الحالة': o.status || '-',
        })), `sales_report_${dateFrom}_${dateTo}.csv`);
    };

    if (loading) return <div className="text-center p-5">جاري التحميل...</div>;

    return (
        <Container fluid className="p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
                <h3 className="mb-0">
                    <BarChart3 size={24} className="me-2" />
                    التقارير
                </h3>
                <div className="d-flex flex-wrap gap-2 align-items-center">
                    <Calendar size={18} />
                    <Form.Control type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} style={{ maxWidth: 160 }} />
                    <span>إلى</span>
                    <Form.Control type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} style={{ maxWidth: 160 }} />
                    <Button variant="outline-primary" size="sm" onClick={fetchAllData}>تحديث</Button>
                </div>
            </div>

            {/* Summary Cards */}
            <Row className="mb-4 g-3">
                <Col xs={6} sm={4} md={2}>
                    <Card className="shadow-sm border-0 text-center h-100">
                        <Card.Body>
                            <div className="text-muted small">عدد الطلبات</div>
                            <h3 className="fw-bold">{orderCount}</h3>
                        </Card.Body>
                    </Card>
                </Col>
                <Col xs={6} sm={4} md={2}>
                    <Card className="shadow-sm border-0 text-center h-100">
                        <Card.Body>
                            <div className="text-muted small">إجمالي المبيعات</div>
                            <h3 className="fw-bold text-success">{totalRevenue.toLocaleString()}</h3>
                        </Card.Body>
                    </Card>
                </Col>
                <Col xs={6} sm={4} md={2}>
                    <Card className="shadow-sm border-0 text-center h-100">
                        <Card.Body>
                            <div className="text-muted small">المقبوضات</div>
                            <h3 className="fw-bold text-primary">{totalDeposits.toLocaleString()}</h3>
                        </Card.Body>
                    </Card>
                </Col>
                <Col xs={6} sm={4} md={2}>
                    <Card className="shadow-sm border-0 text-center h-100">
                        <Card.Body>
                            <div className="text-muted small">المتبقي</div>
                            <h3 className="fw-bold text-warning">{totalRemaining.toLocaleString()}</h3>
                        </Card.Body>
                    </Card>
                </Col>
                <Col xs={6} sm={4} md={2}>
                    <Card className="shadow-sm border-0 text-center h-100">
                        <Card.Body>
                            <div className="text-muted small">متوسط الطلب</div>
                            <h3 className="fw-bold">{avgOrder.toLocaleString()}</h3>
                        </Card.Body>
                    </Card>
                </Col>
                <Col xs={6} sm={4} md={2}>
                    <Card className="shadow-sm border-0 text-center h-100 border-danger">
                        <Card.Body>
                            <div className="text-muted small">إجمالي الديون</div>
                            <h3 className="fw-bold text-danger">{totalOutstanding.toLocaleString()}</h3>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            <Tabs defaultActiveKey="sales" className="mb-4">
                {/* Sales Report */}
                <Tab eventKey="sales" title="تقرير المبيعات">
                    <Card className="shadow-sm border-0">
                        <Card.Header className="bg-white d-flex justify-content-between align-items-center">
                            <h5 className="mb-0">المبيعات ({filteredOrders.length} طلب)</h5>
                            <div className="d-flex gap-2">
                                <Button variant="outline-success" size="sm" onClick={handleExportSales}>
                                    <Download size={16} className="me-1" /> تصدير CSV
                                </Button>
                                <Button variant="outline-secondary" size="sm" onClick={() => window.print()}>
                                    <Printer size={16} className="me-1" /> طباعة
                                </Button>
                            </div>
                        </Card.Header>
                        <Card.Body className="p-0">
                            {/* Desktop Table */}
                            <div className="d-none d-md-block">
                                <Table hover responsive className="mb-0">
                                    <thead className="table-light">
                                        <tr>
                                            <th>رقم الطلب</th>
                                            <th>العميل</th>
                                            <th>التاريخ</th>
                                            <th>الإجمالي</th>
                                            <th>المدفوع</th>
                                            <th>المتبقي</th>
                                            <th>الدفع</th>
                                            <th>الحالة</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredOrders.sort((a, b) => {
                                            const da = a.orderDate?.toDate?.() || new Date(0);
                                            const db2 = b.orderDate?.toDate?.() || new Date(0);
                                            return db2 - da;
                                        }).map(o => (
                                            <tr key={o.id}>
                                                <td className="fw-bold">{o.orderId || o.id.slice(0, 8)}</td>
                                                <td>{o.customer?.name || '-'}</td>
                                                <td>{o.orderDate?.toDate ? o.orderDate.toDate().toLocaleDateString('ar-EG') : '-'}</td>
                                                <td>{o.financials?.total || 0} ج.م</td>
                                                <td className="text-success">{o.financials?.deposit || 0} ج.م</td>
                                                <td className={`${(o.financials?.remaining || 0) > 0 ? 'text-danger fw-bold' : ''}`}>
                                                    {o.financials?.remaining || 0} ج.م
                                                </td>
                                                <td>
                                                    <Badge bg={o.financials?.paymentMethod === 'cash' ? 'success' : o.financials?.paymentMethod === 'card' ? 'primary' : 'info'} className="small">
                                                        {o.financials?.paymentMethod === 'cash' ? 'كاش' : o.financials?.paymentMethod === 'card' ? 'بطاقة' : 'تحويل'}
                                                    </Badge>
                                                </td>
                                                <td>
                                                    <Badge bg={o.status === 'delivered' ? 'success' : o.status === 'new' ? 'primary' : 'warning'}>
                                                        {o.status === 'delivered' ? 'تم' : o.status === 'new' ? 'جديد' : o.status}
                                                    </Badge>
                                                </td>
                                            </tr>
                                        ))}
                                        {filteredOrders.length === 0 && (
                                            <tr><td colSpan="8" className="text-center py-4 text-muted">لا توجد طلبات في هذه الفترة</td></tr>
                                        )}
                                    </tbody>
                                </Table>
                            </div>

                            {/* Mobile Cards */}
                            <div className="d-md-none p-2">
                                {filteredOrders.length === 0 ? (
                                    <p className="text-center text-muted py-4">لا توجد طلبات</p>
                                ) : filteredOrders.map(o => (
                                    <div key={o.id} className="mobile-data-card">
                                        <div className="mdc-header">
                                            <div>
                                                <div className="mdc-title">{o.customer?.name || '-'}</div>
                                                <div className="mdc-subtitle">#{o.orderId || o.id.slice(0, 8)} · {o.orderDate?.toDate ? o.orderDate.toDate().toLocaleDateString('ar-EG') : '-'}</div>
                                            </div>
                                            <Badge bg={o.status === 'delivered' ? 'success' : o.status === 'new' ? 'primary' : 'warning'}>
                                                {o.status === 'delivered' ? 'تم' : o.status === 'new' ? 'جديد' : o.status}
                                            </Badge>
                                        </div>
                                        <div className="mdc-body">
                                            <div className="mdc-field"><span className="mdc-label">الإجمالي</span><span className="mdc-value">{o.financials?.total || 0} ج.م</span></div>
                                            <div className="mdc-field"><span className="mdc-label">المدفوع</span><span className="mdc-value text-success">{o.financials?.deposit || 0}</span></div>
                                            <div className="mdc-field"><span className="mdc-label">المتبقي</span><span className="mdc-value text-danger">{o.financials?.remaining || 0}</span></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Card.Body>
                    </Card>
                </Tab>

                {/* Payment Report */}
                <Tab eventKey="payments" title="تقرير المدفوعات">
                    <Row className="mb-4 g-3">
                        {Object.entries(paymentBreakdown).map(([method, amount]) => (
                            <Col xs={6} md={3} key={method}>
                                <Card className="shadow-sm border-0 text-center">
                                    <Card.Body>
                                        <div className="text-muted small mb-1">
                                            {method === 'cash' ? 'كاش' : method === 'card' ? 'بطاقة' : method === 'transfer' ? 'تحويل' : method === 'instapay' ? 'انستاباي' : method}
                                        </div>
                                        <h3 className="fw-bold">{amount.toLocaleString()} ج.م</h3>
                                    </Card.Body>
                                </Card>
                            </Col>
                        ))}
                    </Row>

                    <Card className="shadow-sm border-0">
                        <Card.Header className="bg-white">
                            <h5 className="mb-0 text-danger">الديون المستحقة ({outstandingOrders.length} طلب — {totalOutstanding.toLocaleString()} ج.م)</h5>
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
                                            <th>التاريخ</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {outstandingOrders.map(o => (
                                            <tr key={o.id}>
                                                <td className="fw-bold">{o.orderId || o.id.slice(0, 8)}</td>
                                                <td>{o.customer?.name || '-'}</td>
                                                <td>{o.financials?.total || 0} ج.م</td>
                                                <td className="text-success">{o.financials?.deposit || 0} ج.م</td>
                                                <td className="text-danger fw-bold">{o.financials?.remaining || 0} ج.م</td>
                                                <td>{o.orderDate?.toDate ? o.orderDate.toDate().toLocaleDateString('ar-EG') : '-'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </Table>
                            </div>

                            {/* Mobile Cards */}
                            <div className="d-md-none p-2">
                                {outstandingOrders.length === 0 ? (
                                    <p className="text-center text-muted py-3">لا توجد ديون</p>
                                ) : outstandingOrders.map(o => (
                                    <div key={o.id} className="mobile-data-card">
                                        <div className="mdc-header">
                                            <div>
                                                <div className="mdc-title">{o.customer?.name || '-'}</div>
                                                <div className="mdc-subtitle">#{o.orderId || o.id.slice(0, 8)}</div>
                                            </div>
                                            <span className="fw-bold text-danger">{o.financials?.remaining || 0} ج.م</span>
                                        </div>
                                        <div className="mdc-body">
                                            <div className="mdc-field"><span className="mdc-label">الإجمالي</span><span className="mdc-value">{o.financials?.total || 0}</span></div>
                                            <div className="mdc-field"><span className="mdc-label">المدفوع</span><span className="mdc-value text-success">{o.financials?.deposit || 0}</span></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Card.Body>
                    </Card>
                </Tab>

                {/* Products Report */}
                <Tab eventKey="products" title="تقرير المنتجات">
                    <Card className="shadow-sm border-0">
                        <Card.Header className="bg-white"><h5 className="mb-0">الأكثر مبيعاً</h5></Card.Header>
                        <Card.Body className="p-0">
                            {/* Desktop Table */}
                            <div className="d-none d-md-block">
                                <Table hover responsive className="mb-0">
                                    <thead className="table-light">
                                        <tr>
                                            <th>#</th>
                                            <th>المنتج</th>
                                            <th>الكمية المباعة</th>
                                            <th>الإيرادات</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {topProducts.map((p, i) => (
                                            <tr key={i}>
                                                <td>{i + 1}</td>
                                                <td className="fw-bold">{p.name}</td>
                                                <td>{p.qty}</td>
                                                <td>{p.revenue.toLocaleString()} ج.م</td>
                                            </tr>
                                        ))}
                                        {topProducts.length === 0 && (
                                            <tr><td colSpan="4" className="text-center py-4 text-muted">لا توجد بيانات</td></tr>
                                        )}
                                    </tbody>
                                </Table>
                            </div>

                            {/* Mobile Cards */}
                            <div className="d-md-none p-2">
                                {topProducts.length === 0 ? (
                                    <p className="text-center text-muted py-3">لا توجد بيانات</p>
                                ) : topProducts.map((p, i) => (
                                    <div key={i} className="mobile-data-card">
                                        <div className="mdc-header">
                                            <div className="mdc-title"><span className="text-muted me-2">#{i + 1}</span>{p.name}</div>
                                            <span className="fw-bold">{p.revenue.toLocaleString()} ج.م</span>
                                        </div>
                                        <div className="mdc-subtitle">{p.qty} قطعة مباعة</div>
                                    </div>
                                ))}
                            </div>
                        </Card.Body>
                    </Card>
                </Tab>

                {/* Customers Report */}
                <Tab eventKey="customers" title="تقرير العملاء">
                    <Card className="shadow-sm border-0">
                        <Card.Header className="bg-white"><h5 className="mb-0">أفضل العملاء</h5></Card.Header>
                        <Card.Body className="p-0">
                            {/* Desktop Table */}
                            <div className="d-none d-md-block">
                                <Table hover responsive className="mb-0">
                                    <thead className="table-light">
                                        <tr>
                                            <th>#</th>
                                            <th>العميل</th>
                                            <th>عدد الطلبات</th>
                                            <th>إجمالي المشتريات</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {topCustomers.map((c, i) => (
                                            <tr key={i}>
                                                <td>{i + 1}</td>
                                                <td className="fw-bold">{c.name}</td>
                                                <td>{c.count}</td>
                                                <td>{c.total.toLocaleString()} ج.م</td>
                                            </tr>
                                        ))}
                                        {topCustomers.length === 0 && (
                                            <tr><td colSpan="4" className="text-center py-4 text-muted">لا توجد بيانات</td></tr>
                                        )}
                                    </tbody>
                                </Table>
                            </div>

                            {/* Mobile Cards */}
                            <div className="d-md-none p-2">
                                {topCustomers.length === 0 ? (
                                    <p className="text-center text-muted py-3">لا توجد بيانات</p>
                                ) : topCustomers.map((c, i) => (
                                    <div key={i} className="mobile-data-card">
                                        <div className="mdc-header">
                                            <div className="mdc-title"><span className="text-muted me-2">#{i + 1}</span>{c.name}</div>
                                            <span className="fw-bold">{c.total.toLocaleString()} ج.م</span>
                                        </div>
                                        <div className="mdc-subtitle">{c.count} طلب</div>
                                    </div>
                                ))}
                            </div>
                        </Card.Body>
                    </Card>
                </Tab>

                {/* Financials / P&L Report */}
                <Tab eventKey="financials" title="الأرباح والخسائر">
                    <Row className="mb-4 g-3">
                        <Col xs={6} md={4}>
                            <Card className="shadow-sm border-0 border-start border-4 border-success h-100">
                                <Card.Body>
                                    <div className="text-muted small mb-1">إجمالي المبيعات (Revenue)</div>
                                    <h3 className="fw-bold text-success">{totalRevenue.toLocaleString()} ج.م</h3>
                                </Card.Body>
                            </Card>
                        </Col>
                        <Col xs={6} md={4}>
                            <Card className="shadow-sm border-0 border-start border-4 border-danger h-100">
                                <Card.Body>
                                    <div className="text-muted small mb-1">إجمالي المصروفات (Expenses)</div>
                                    <h3 className="fw-bold text-danger">{totalExpenses.toLocaleString()} ج.م</h3>
                                </Card.Body>
                            </Card>
                        </Col>
                        <Col xs={6} md={4}>
                            <Card className={`shadow-sm border-0 border-start border-4 h-100 ${netProfit >= 0 ? 'border-primary' : 'border-danger'}`}>
                                <Card.Body>
                                    <div className="text-muted small mb-1">صافي الربح (Net Profit)</div>
                                    <h3 className={`fw-bold ${netProfit >= 0 ? 'text-primary' : 'text-danger'}`}>
                                        {netProfit.toLocaleString()} ج.م
                                    </h3>
                                    <small className="text-muted">المبيعات - المصروفات</small>
                                </Card.Body>
                            </Card>
                        </Col>
                    </Row>

                    <Card className="shadow-sm border-0">
                        <Card.Header className="bg-white"><h5 className="mb-0 text-danger">تفاصيل المصروفات</h5></Card.Header>
                        <Card.Body className="p-0">
                            {/* Desktop Table */}
                            <div className="d-none d-md-block">
                                <Table hover responsive className="mb-0">
                                    <thead className="table-light">
                                        <tr>
                                            <th>التاريخ</th>
                                            <th>التصنيف</th>
                                            <th>الوصف</th>
                                            <th>المبلغ</th>
                                            <th>بواسطة</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredExpenses.map(e => (
                                            <tr key={e.id}>
                                                <td>{e.date}</td>
                                                <td><Badge bg="secondary">{e.category}</Badge></td>
                                                <td>{e.description || '-'}</td>
                                                <td className="text-danger fw-bold">{parseFloat(e.amount).toLocaleString()} ج.م</td>
                                                <td>{e.createdByName}</td>
                                            </tr>
                                        ))}
                                        {filteredExpenses.length === 0 && (
                                            <tr><td colSpan="5" className="text-center py-4 text-muted">لا توجد مصروفات في هذه الفترة</td></tr>
                                        )}
                                    </tbody>
                                </Table>
                            </div>

                            {/* Mobile Cards */}
                            <div className="d-md-none p-2">
                                {filteredExpenses.length === 0 ? (
                                    <p className="text-center text-muted py-3">لا توجد مصروفات</p>
                                ) : filteredExpenses.map(e => (
                                    <div key={e.id} className="mobile-data-card">
                                        <div className="mdc-header">
                                            <div>
                                                <Badge bg="secondary" className="mb-1">{e.category}</Badge>
                                                <div className="mdc-subtitle">{e.date}</div>
                                            </div>
                                            <span className="fw-bold text-danger">{parseFloat(e.amount).toLocaleString()} ج.م</span>
                                        </div>
                                        {e.description && <div className="text-muted small">{e.description}</div>}
                                        <div className="mdc-subtitle mt-1">{e.createdByName}</div>
                                    </div>
                                ))}
                            </div>
                        </Card.Body>
                    </Card>
                </Tab>
                {/* Smart Marketing Tab */}
                <Tab eventKey="marketing" title="تقارير التسويق الذكي">
                    {marketingLoading ? (
                        <div className="text-center py-5">جاري تحليل بيانات العملاء...</div>
                    ) : (
                        <div dir="rtl">
                            <Row className="g-4 mb-4">
                                {/* Birthdays Report */}
                                <Col md={6}>
                                    <Card className="shadow-sm border-0 h-100">
                                        <Card.Header className="bg-white border-0 py-3">
                                            <div className="d-flex align-items-center">
                                                <h6 className="mb-0 fw-bold text-primary">أعياد ميلاد هذا الأسبوع</h6>
                                                <Badge bg="primary" pill className="ms-2">{birthdayCustomers.length}</Badge>
                                            </div>
                                            <div className="d-flex gap-1 align-items-center">
                                                {totalShopCustomers === 0 && (
                                                    <Badge bg="danger" pill>لا يوجد عملاء</Badge>
                                                )}
                                                {totalShopCustomers > 0 && customersWithBday === 0 && (
                                                    <Badge bg="info" pill>0 تاريخ ميلاد</Badge>
                                                )}
                                                <Badge bg="outline-secondary" pill text="dark" className="small border">{totalShopCustomers} عميل</Badge>
                                            </div>
                                        </Card.Header>
                                        <Card.Body className="d-flex flex-column">
                                            <Form.Group className="mb-3">
                                                <Form.Label className="small fw-bold text-muted">النص التسويقي لرسالة عيد الميلاد:</Form.Label>
                                                <Form.Control
                                                    as="textarea"
                                                    rows={2}
                                                    value={msgBirthday}
                                                    onChange={(e) => setMsgBirthday(e.target.value)}
                                                    className="bg-light border-0 small"
                                                />
                                            </Form.Group>

                                            {birthdayCustomers.length > 0 ? (
                                                <Table hover size="sm" className="align-middle mb-0">
                                                    <tbody>
                                                        {birthdayCustomers.map(c => (
                                                            <tr key={c.id}>
                                                                <td>
                                                                    <div className="fw-bold fs-6">{c.name}</div>
                                                                    <div className="small text-muted">
                                                                        {c.parsedBdayObj ? c.parsedBdayObj.toLocaleDateString('ar-EG', { month: 'long', day: 'numeric' }) : '-'}
                                                                    </div>
                                                                </td>
                                                                <td className="text-end">
                                                                    <div className="d-flex gap-1 justify-content-end">
                                                                        <Button variant="success" size="sm" className="d-flex align-items-center gap-1 fw-bold" onClick={() => handleMarketingWhatsApp(c, 'birthday')}>
                                                                            <MessageCircle size={16} /> واتساب
                                                                        </Button>
                                                                        <Button variant="outline-primary" size="sm" onClick={() => handleMarkAsSent(c, 'birthday')} title="تم الإرسال - نقل للأرشيف">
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
                                        </Card.Body>
                                    </Card>
                                </Col>

                                {/* Inactive Customers Report */}
                                <Col md={6}>
                                    <Card className="shadow-sm border-0 h-100">
                                        <Card.Header className="bg-white border-0 py-3">
                                            <div className="d-flex align-items-center">
                                                <h6 className="mb-0 fw-bold text-danger">انقطاع الشراء لأكثر من 6 أشهر</h6>
                                                <Badge bg="danger" pill className="ms-2">{inactiveCustomers.length}</Badge>
                                            </div>
                                        </Card.Header>
                                        <Card.Body className="d-flex flex-column">
                                            <Form.Group className="mb-3">
                                                <Form.Label className="small fw-bold text-muted">النص التسويقي لرسالة الانقطاع:</Form.Label>
                                                <Form.Control
                                                    as="textarea"
                                                    rows={2}
                                                    value={msgInactive}
                                                    onChange={(e) => setMsgInactive(e.target.value)}
                                                    className="bg-light border-0 small"
                                                />
                                            </Form.Group>

                                            {inactiveCustomers.length > 0 ? (
                                                <Table hover size="sm" className="align-middle mb-0">
                                                    <tbody>
                                                        {inactiveCustomers.map(c => (
                                                            <tr key={c.id}>
                                                                <td>
                                                                    <div className="fw-bold fs-6">{c.name}</div>
                                                                    <div className="small text-danger">آخر شراء: {c.lastOrderDate.toLocaleDateString('ar-EG')}</div>
                                                                </td>
                                                                <td className="text-end">
                                                                    <div className="d-flex gap-1 justify-content-end">
                                                                        <Button variant="success" size="sm" className="d-flex align-items-center gap-1 fw-bold" onClick={() => handleMarketingWhatsApp(c, 'inactive')}>
                                                                            <MessageCircle size={16} /> واتساب
                                                                        </Button>
                                                                        <Button variant="outline-primary" size="sm" onClick={() => handleMarkAsSent(c, 'inactive')} title="تم الإرسال - نقل للأرشيف">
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
                                                    <UserMinus size={40} className="mx-auto mb-3 opacity-25" />
                                                    <p>جميع عملائك قاموا بالشراء خلال الأشهر الستة الماضية.</p>
                                                </div>
                                            )}
                                        </Card.Body>
                                    </Card>
                                </Col>
                            </Row>

                            {/* Sent History Log */}
                            <Card className="shadow-sm border-0">
                                <Card.Header className="bg-dark text-white py-3">
                                    <div className="d-flex align-items-center">
                                        <RotateCcw size={18} className="me-2" />
                                        <h6 className="mb-0 fw-bold">سجل الرسائل المرسلة (الأرشيف)</h6>
                                        <Badge bg="light" text="dark" pill className="ms-2">{marketingLogs.length}</Badge>
                                    </div>
                                </Card.Header>
                                <Card.Body className="p-0">
                                    {marketingLogs.length > 0 ? (
                                        <Table responsive hover className="mb-0 small align-middle">
                                            <thead className="table-light">
                                                <tr>
                                                    <th>اسم العميل</th>
                                                    <th>النوع</th>
                                                    <th>تاريخ الإرسال</th>
                                                    <th>الرسالة</th>
                                                    <th className="text-center">إجراءات</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {marketingLogs.map(log => (
                                                    <tr key={log.id}>
                                                        <td className="fw-bold">{log.customerName}</td>
                                                        <td>
                                                            <Badge bg={log.campaignType === 'birthday' ? 'primary' : 'danger'}>
                                                                {log.campaignType === 'birthday' ? 'عيد ميلاد' : 'انقطاع'}
                                                            </Badge>
                                                        </td>
                                                        <td>{log.sentAt?.toDate ? log.sentAt.toDate().toLocaleString('ar-EG') : '-'}</td>
                                                        <td className="text-muted" style={{ maxWidth: '300px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={log.message}>
                                                            {log.message}
                                                        </td>
                                                        <td className="text-center">
                                                            <Button variant="link" size="sm" className="text-decoration-none text-muted" onClick={() => handleDeleteLog(log.id)}>
                                                                استعادة للنشط
                                                            </Button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </Table>
                                    ) : (
                                        <div className="text-center py-4 text-muted">
                                            لم يتم تسجيل أي رسائل مرسلة بعد.
                                        </div>
                                    )}
                                </Card.Body>
                            </Card>
                        </div>
                    )}
                </Tab>
            </Tabs>
        </Container>
    );
};

export default Reports;
