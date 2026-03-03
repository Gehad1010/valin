import React, { useState, useEffect } from 'react';
import { Container, Card, Table, Button, Modal, Form, Badge, Row, Col, Spinner, Tabs, Tab } from 'react-bootstrap';
import { labService } from '../../services/labService';
import { dbService } from '../../services/db';
import { useAuth } from '../../context/AuthContext';
import { DollarSign, History, Calendar, Printer, List, ArrowLeftRight, CheckCircle, Info } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'react-toastify';

const LabLedger = () => {
    const { userProfile } = useAuth();
    const [labs, setLabs] = useState([]);
    const [selectedLab, setSelectedLab] = useState(null);
    const [payments, setPayments] = useState([]);
    const [unpaidOrders, setUnpaidOrders] = useState([]);
    const [settledOrders, setSettledOrders] = useState([]);
    const [selectedOrders, setSelectedOrders] = useState({}); // { orderId: { amount: 100, item: orderData } }
    const [loading, setLoading] = useState(true);

    // Payment Modal
    const [showPayModal, setShowPayModal] = useState(false);
    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentNotes, setPaymentNotes] = useState('');

    // Cost Details Modal
    const [showCostDetailsModal, setShowCostDetailsModal] = useState(false);
    const [costDetailsOrder, setCostDetailsOrder] = useState(null);

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchLabs();
        }
    }, [userProfile]);

    const fetchLabs = async () => {
        setLoading(true);
        try {
            const data = await labService.getLabs(userProfile.companyId);
            setLabs(data);
            if (data.length > 0) {
                if (!selectedLab) {
                    handleSelectLab(data[0]);
                } else {
                    // Keep currently selected lab explicitly in sync with newly fetched data
                    const updatedLab = data.find(l => l.id === selectedLab.id);
                    if (updatedLab) {
                        setSelectedLab(updatedLab);
                    }
                }
            }
        } catch (error) {
            console.error(error);
            toast.error("فشل تحميل قائمة المعامل");
        }
        setLoading(false);
    };

    const handleSelectLab = async (lab) => {
        setSelectedLab(lab);
        try {
            const history = await labService.getLabPayments(lab.id, userProfile.companyId);
            setPayments(history);

            // Fetch orders for this lab
            const allOrders = await dbService.getAllByCompany('orders', userProfile.companyId);
            // Only consider orders that have a cost associated
            const labOrders = allOrders.filter(o =>
                o.lab_details?.labId === lab.id &&
                (o.lab_details?.totalCost || 0) > 0
            );

            setUnpaidOrders(labOrders.filter(o => o.lab_details?.paymentStatus !== 'settled'));
            setSettledOrders(labOrders.filter(o => o.lab_details?.paymentStatus === 'settled'));
            setSelectedOrders({});
        } catch (error) {
            console.error(error);
            toast.error("فشل تحميل تفاصيل المعمل");
        }
    };

    const handleToggleOrder = (order) => {
        setSelectedOrders(prev => {
            const next = { ...prev };
            if (next[order.id]) {
                delete next[order.id];
            } else {
                const totalCost = order.lab_details?.totalCost || 0;
                const paidAmount = order.lab_details?.paidAmount || 0;
                next[order.id] = {
                    amount: totalCost - paidAmount,
                    item: order
                };
            }
            return next;
        });
    };

    const handleAmountChange = (orderId, amount) => {
        setSelectedOrders(prev => {
            if (!prev[orderId]) return prev;
            return {
                ...prev,
                [orderId]: {
                    ...prev[orderId],
                    amount: Number(amount)
                }
            };
        });
    };

    const handleRecordPayment = async () => {
        const selectedOrderList = Object.values(selectedOrders);
        if (selectedOrderList.length === 0) {
            toast.warning("يرجى تحديد طلبات للسداد أولاً");
            return;
        }

        try {
            const orderPayments = selectedOrderList.map(({ item, amount }) => ({
                orderId: item.id,
                amountPaid: Number(amount),
                currentPaid: item.lab_details?.paidAmount || 0,
                totalCost: item.lab_details?.totalCost || 0
            }));

            await labService.recordOrderPayments(selectedLab, orderPayments, userProfile);

            toast.success("تم تسوية الطلبات بتنزيل الدفعة وتحديث الرصيد");
            setShowPayModal(false);

            // Refresh
            fetchLabs();
            handleSelectLab(selectedLab);
        } catch (error) {
            console.error(error);
            toast.error("فشل تسجيل الدفعة");
        }
    };

    const handleViewCostDetails = (order) => {
        setCostDetailsOrder(order);
        setShowCostDetailsModal(true);
    };

    if (loading) return <div className="text-center p-5 mt-5"><Spinner animation="border" variant="primary" /></div>;

    return (
        <Container fluid className="p-4">
            <h4 className="mb-4 fw-bold"><ArrowLeftRight size={24} className="me-2" /> كشف حساب المعامل (Ledger)</h4>

            <Row className="g-4">
                {/* Labs Sidebar */}
                <Col md={4} lg={3}>
                    <Card className="shadow-sm border-0 mb-4">
                        <Card.Header className="bg-white py-3">
                            <h6 className="mb-0 fw-bold">اختر المعمل</h6>
                        </Card.Header>
                        <Card.Body className="p-0">
                            <div className="list-group list-group-flush">
                                {labs.map(lab => (
                                    <button
                                        key={lab.id}
                                        className={`list-group-item list-group-item-action border-0 py-3 ${selectedLab?.id === lab.id ? 'active bg-primary bg-opacity-10 text-primary' : ''}`}
                                        onClick={() => handleSelectLab(lab)}
                                    >
                                        <div className="d-flex justify-content-between align-items-center">
                                            <span className="fw-bold">{lab.name}</span>
                                            <span className={`small ${lab.currentBalance > 0 ? 'text-danger' : 'text-success'}`}>
                                                {lab.currentBalance || 0} ج.م
                                            </span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </Card.Body>
                    </Card>
                </Col>

                {/* Lab Details and History */}
                <Col md={8} lg={9}>
                    {selectedLab ? (
                        <>
                            <Row className="mb-4">
                                <Col md={6}>
                                    <Card className="bg-white shadow-sm border-0 border-start border-4 border-danger">
                                        <Card.Body>
                                            <h6 className="text-muted small">إجمالي المديونية الحالية</h6>
                                            <h3 className="mb-0 fw-bold text-danger">{selectedLab.currentBalance || 0} ج.م</h3>
                                        </Card.Body>
                                    </Card>
                                </Col>
                                <Col md={6} className="d-flex align-items-center justify-content-end">
                                    <div className="d-flex align-items-center gap-3">
                                        <Button
                                            variant="outline-secondary"
                                            size="sm"
                                            onClick={async () => {
                                                if (window.confirm("هل تريد إعادة حساب الرصيد بناءً على سجل الطلبات والمدفوعات الفعلي؟")) {
                                                    try {
                                                        await labService.recalculateBalance(selectedLab.id, userProfile.companyId);
                                                        toast.success("تم إعادة حساب الرصيد وتحديثه بنجاح");
                                                        fetchLabs();
                                                    } catch (e) {
                                                        toast.error("فشل إعادة الحساب");
                                                    }
                                                }
                                            }}
                                            title="إعادة حساب الرصيد الفعلي"
                                        >
                                            <History size={14} className="me-1" /> إعادة حساب الحساب
                                        </Button>
                                        <Button
                                            variant="primary"
                                            size="lg"
                                            onClick={() => setShowPayModal(true)}
                                            disabled={Object.keys(selectedOrders).length === 0}
                                        >
                                            <DollarSign size={18} className="me-2" />
                                            سداد الطلبات المحددة ({Object.keys(selectedOrders).length})
                                        </Button>
                                    </div>
                                </Col>
                            </Row>

                            <Tabs defaultActiveKey="unpaid" className="mb-4 custom-tabs">
                                <Tab eventKey="unpaid" title={`طلبات مستحقة (${unpaidOrders.length})`}>
                                    <Card className="shadow-sm border-0">
                                        <Card.Body className="p-0">
                                            <Table hover responsive className="mb-0 align-middle">
                                                <thead className="table-light">
                                                    <tr>
                                                        <th style={{ width: '40px' }}></th>
                                                        <th>الطلب / العميل</th>
                                                        <th>التاريخ</th>
                                                        <th>التكلفة الإجمالية</th>
                                                        <th>المدفوع مسبقاً</th>
                                                        <th>المتبقي</th>
                                                        <th style={{ width: '150px' }}>مبلغ السداد</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {unpaidOrders.map(order => {
                                                        const isSelected = !!selectedOrders[order.id];
                                                        const totalCost = order.lab_details?.totalCost || 0;
                                                        const paid = order.lab_details?.paidAmount || 0;
                                                        const remaining = totalCost - paid;

                                                        return (
                                                            <tr key={order.id} className={isSelected ? 'bg-primary bg-opacity-10' : ''}>
                                                                <td>
                                                                    <Form.Check
                                                                        type="checkbox"
                                                                        checked={isSelected}
                                                                        onChange={() => handleToggleOrder(order)}
                                                                    />
                                                                </td>
                                                                <td>
                                                                    <div className="fw-bold text-primary">#{order.orderId || order.id.slice(-6).toUpperCase()}</div>
                                                                    <div className="text-muted small mt-1">{order.customer?.name || 'عميل غير مسجل'}</div>
                                                                </td>
                                                                <td>{format(new Date(order.createdAt?.toDate()), 'dd MMM yyyy')}</td>
                                                                <td className="fw-bold d-flex align-items-center gap-2">
                                                                    <span>{totalCost} ج.م</span>
                                                                    <Button variant="link" size="sm" className="p-0 text-muted" onClick={() => handleViewCostDetails(order)} title="عرض تفاصيل التكلفة">
                                                                        <Info size={16} />
                                                                    </Button>
                                                                </td>
                                                                <td className="text-success">{paid} ج.م</td>
                                                                <td className="text-danger fw-bold">{remaining} ج.م</td>
                                                                <td>
                                                                    {isSelected ? (
                                                                        <Form.Control
                                                                            type="number"
                                                                            size="sm"
                                                                            value={selectedOrders[order.id]?.amount || ''}
                                                                            onChange={(e) => handleAmountChange(order.id, e.target.value)}
                                                                            max={remaining}
                                                                            min={1}
                                                                        />
                                                                    ) : (
                                                                        <span className="text-muted small">-</span>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                    {unpaidOrders.length === 0 && (
                                                        <tr>
                                                            <td colSpan="7" className="text-center py-5 text-muted">لا يوجد طلبات مستحقة الدفع لهذا المعمل</td>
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
                                                            <td className="fw-bold d-flex align-items-center gap-2">
                                                                <span>{order.lab_details?.totalCost || 0} ج.م</span>
                                                                <Button variant="link" size="sm" className="p-0 text-muted" onClick={() => handleViewCostDetails(order)} title="عرض تفاصيل التكلفة">
                                                                    <Info size={16} />
                                                                </Button>
                                                            </td>
                                                            <td><Badge bg="success">تمت التسوية بالكامل</Badge></td>
                                                        </tr>
                                                    ))}
                                                    {settledOrders.length === 0 && (
                                                        <tr>
                                                            <td colSpan="4" className="text-center py-5 text-muted">لم يتم تسوية أي طلبات بعد</td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </Table>
                                        </Card.Body>
                                    </Card>
                                </Tab>

                                <Tab eventKey="history" title="سجل المدفوعات العام">
                                    <Card className="shadow-sm border-0">
                                        <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center">
                                            <h6 className="mb-0 fw-bold"><History size={18} className="me-2" /> سجل المدفوعات</h6>
                                            <Button variant="outline-dark" size="sm"><Printer size={14} className="me-1" /> طباعة كشف الحساب</Button>
                                        </Card.Header>
                                        <Card.Body className="p-0">
                                            <Table hover responsive className="mb-0 align-middle">
                                                <thead className="table-light">
                                                    <tr>
                                                        <th>التاريخ</th>
                                                        <th>المبلغ المسدد</th>
                                                        <th>طريقة السداد / ملاحظات</th>
                                                        <th>المسؤول</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {payments.map(pay => (
                                                        <tr key={pay.id}>
                                                            <td>{pay.date?.toDate ? format(pay.date.toDate(), 'dd MMM yyyy') : (pay.date || '-')}</td>
                                                            <td className="fw-bold text-success">{pay.amount} ج.م</td>
                                                            <td>{pay.notes || 'سداد نقدي'}</td>
                                                            <td><Badge bg="light" text="dark">المدير</Badge></td>
                                                        </tr>
                                                    ))}
                                                    {payments.length === 0 && (
                                                        <tr>
                                                            <td colSpan="4" className="text-center py-5 text-muted">لم يتم تسجيل أي دفعات لهذا المعمل بعد</td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </Table>
                                        </Card.Body>
                                    </Card>
                                </Tab>
                            </Tabs>
                        </>
                    ) : (
                        <div className="text-center p-5 bg-light rounded shadow-sm">
                            <List size={40} className="mb-3 opacity-25" />
                            <p>يرجى اختيار معمل من القائمة الجانبية لعرض كشف الحساب</p>
                        </div>
                    )}
                </Col>
            </Row>

            <Modal show={showPayModal} onHide={() => setShowPayModal(false)} centered dir="rtl" size="lg">
                <Modal.Header closeButton className="bg-light">
                    <Modal.Title>تأكيد سداد الطلبات المحددة</Modal.Title>
                </Modal.Header>
                <Modal.Body className="p-4">
                    <div className="mb-4">
                        <h6 className="fw-bold mb-3">تفاصيل التسوية:</h6>
                        <Table size="sm" bordered hover className="mb-2">
                            <thead className="table-light">
                                <tr>
                                    <th>رقم الطلب</th>
                                    <th>المبلغ المراد سداده</th>
                                </tr>
                            </thead>
                            <tbody>
                                {Object.values(selectedOrders).map(({ item, amount }) => (
                                    <tr key={item.id}>
                                        <td>
                                            <div className="fw-bold">#{item.orderId || item.id.slice(-6).toUpperCase()}</div>
                                            <div className="text-muted small">{item.customer?.name || 'عميل غير مسجل'}</div>
                                        </td>
                                        <td className="fw-bold text-success">{amount} ج.م</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td className="fw-bold text-end">إجمالي الدفعة:</td>
                                    <td className="fw-bold text-danger fs-5">
                                        {Object.values(selectedOrders).reduce((sum, { amount }) => sum + Number(amount), 0)} ج.م
                                    </td>
                                </tr>
                            </tfoot>
                        </Table>
                    </div>

                    <div className="alert alert-warning small py-2 mb-0">
                        سيتم تحديث حالة دفع هذه الطلبات وتخصيم إجمالي الدفعة من المديونية الحالية للمعمل.
                    </div>
                </Modal.Body>
                <Modal.Footer className="bg-light">
                    <Button variant="secondary" onClick={() => setShowPayModal(false)}>إلغاء</Button>
                    <Button variant="primary" onClick={handleRecordPayment}>
                        <CheckCircle size={18} className="me-2" />
                        تأكيد الدفع
                    </Button>
                </Modal.Footer>
            </Modal>

            {/* Cost Details Modal */}
            <Modal show={showCostDetailsModal} onHide={() => setShowCostDetailsModal(false)} centered dir="rtl">
                <Modal.Header closeButton className="bg-light">
                    <Modal.Title className="d-flex align-items-center text-primary" style={{ fontSize: '1.25rem' }}>
                        <Info size={20} className="me-2" />
                        تفاصيل تكلفة المعمل
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body className="p-4">
                    {costDetailsOrder && (
                        <>
                            <div className="mb-4">
                                <h6 className="fw-bold mb-1">الطلب: <span className="text-primary">#{costDetailsOrder.orderId || costDetailsOrder.id.slice(-6).toUpperCase()}</span></h6>
                                <div className="text-muted small">العميل: {costDetailsOrder.customer?.name || 'عميل غير مسجل'}</div>
                            </div>

                            {costDetailsOrder.lab_details?.costs ? (
                                <Table size="sm" bordered hover className="mb-0">
                                    <thead className="table-light">
                                        <tr>
                                            <th>البند</th>
                                            <th style={{ width: '120px' }}>التكلفة</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr>
                                            <td>العدسات الخام</td>
                                            <td className="fw-bold">{costDetailsOrder.lab_details.costs.rawLens || 0} ج.م</td>
                                        </tr>
                                        <tr>
                                            <td>تجهيز / تركيب</td>
                                            <td className="fw-bold">{costDetailsOrder.lab_details.costs.mounting || 0} ج.م</td>
                                        </tr>
                                        <tr>
                                            <td>تصنيع خاص</td>
                                            <td className="fw-bold">{costDetailsOrder.lab_details.costs.manufacturing || 0} ج.م</td>
                                        </tr>
                                        <tr>
                                            <td>تلوين / صبغ</td>
                                            <td className="fw-bold">{costDetailsOrder.lab_details.costs.tinting || 0} ج.م</td>
                                        </tr>
                                        <tr>
                                            <td>لحام / إصلاح</td>
                                            <td className="fw-bold">{costDetailsOrder.lab_details.costs.soldering || 0} ج.م</td>
                                        </tr>
                                        <tr>
                                            <td>مصاريف شحن</td>
                                            <td className="fw-bold">{costDetailsOrder.lab_details.costs.delivery || 0} ج.م</td>
                                        </tr>
                                        {costDetailsOrder.lab_details.costs.other > 0 && (
                                            <tr>
                                                <td>
                                                    أخرى
                                                    {costDetailsOrder.lab_details.costs.otherNotes && (
                                                        <div className="text-muted small" style={{ fontSize: '0.75rem' }}>{costDetailsOrder.lab_details.costs.otherNotes}</div>
                                                    )}
                                                </td>
                                                <td className="fw-bold">{costDetailsOrder.lab_details.costs.other || 0} ج.م</td>
                                            </tr>
                                        )}
                                    </tbody>
                                    <tfoot>
                                        <tr className="bg-light">
                                            <td className="fw-bold text-end text-danger">الإجمالي النهائي:</td>
                                            <td className="fw-bold text-danger fs-6">{costDetailsOrder.lab_details.totalCost || 0} ج.م</td>
                                        </tr>
                                    </tfoot>
                                </Table>
                            ) : (
                                <div className="text-center p-4 text-muted bg-light rounded border">
                                    <p className="mb-0">لا توجد تفاصيل تسعير مفصلة محفوظة لهذا الطلب القديم. التكلفة الإجمالية فقط مسجلة.</p>
                                    <h5 className="mt-3 text-danger fw-bold">{costDetailsOrder.lab_details?.totalCost || 0} ج.م</h5>
                                </div>
                            )}
                        </>
                    )}
                </Modal.Body>
                <Modal.Footer className="border-top-0">
                    <Button variant="outline-secondary" onClick={() => setShowCostDetailsModal(false)}>إغلاق</Button>
                </Modal.Footer>
            </Modal>
        </Container >
    );
};

export default LabLedger;
