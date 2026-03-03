import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Badge, Button, Spinner, Modal, Form, Table } from 'react-bootstrap';
import { dbService } from '../../services/db';
import { labService } from '../../services/labService';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowRight, CheckCircle, Truck, Send, AlertCircle, Info, ExternalLink } from 'lucide-react';
import { toast } from 'react-toastify';

const LabDashboard = () => {
    const { userProfile } = useAuth();
    const [orders, setOrders] = useState([]);
    const [labs, setLabs] = useState([]);
    const [loading, setLoading] = useState(true);

    // Assignment Modal State
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [ordersToAssign, setOrdersToAssign] = useState([]); // Array of orders
    const [selectedLabId, setSelectedLabId] = useState('');
    const [selectedPendingIds, setSelectedPendingIds] = useState([]); // Array of string IDs for bulk select

    const navigate = useNavigate();

    // Cost Details Modal State
    const [showCostModal, setShowCostModal] = useState(false);
    const [costOrder, setCostOrder] = useState(null);

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchData();
        }
    }, [userProfile]);

    const fetchData = async () => {
        setLoading(true);
        try {
            // 1. Fetch Labs
            const labsList = await labService.getLabs(userProfile.companyId);
            setLabs(labsList);

            // Set default lab if exists
            const defaultLab = labsList.find(l => l.isDefault);
            if (defaultLab) setSelectedLabId(defaultLab.id);

            // 2. Fetch Orders
            const allOrders = await dbService.getAllByCompany('orders', userProfile.companyId);

            // Filter: Only orders with lenses AND not delivered/cancelled
            const lensOrders = allOrders.filter(o =>
                (
                    o.hasLenses === true ||
                    o.items?.some(i =>
                        i.type === 'lens' ||
                        i.name.toLowerCase().includes('عدسات') ||
                        i.name.toLowerCase().includes('lens')
                    )
                ) &&
                o.status !== 'delivered' &&
                o.status !== 'cancelled'
            );
            setOrders(lensOrders);
        } catch (error) {
            console.error("Error fetching data:", error);
            toast.error("حدث خطأ أثناء تحميل البيانات");
        }
        setLoading(false);
    };

    const handleAssign = async () => {
        if (!selectedLabId) return toast.error("يرجى اختيار المعمل أولاً");
        if (!ordersToAssign.length) return toast.error("لا يوجد طلبات محددة للإرسال");

        try {
            await Promise.all(
                ordersToAssign.map(o => labService.assignOrderToLab(o.id, selectedLabId))
            );
            toast.success(`تم إسناد ${ordersToAssign.length} طلب للمعمل بنجاح`);
            setShowAssignModal(false);
            setSelectedPendingIds([]);
            fetchData();
        } catch (error) {
            console.error("Assignment error:", error);
            toast.error("فشل إسناد الطلبات");
        }
    };

    const updateStatus = async (orderId, newStatus, labStatus) => {
        try {
            await dbService.update('orders', orderId, {
                status: newStatus,
                lab_status: labStatus
            });
            fetchData();
        } catch (error) {
            toast.error("خطأ في التحديث: " + error.message);
        }
    };

    const getColumns = () => {
        return {
            pending: orders.filter(o => o.lab_status === 'pending' || !o.lab_status),
            sent: orders.filter(o => o.lab_status === 'sent'),
            received: orders.filter(o => o.lab_status === 'received'),
        };
    };

    const columns = getColumns();

    const OrderCard = ({ order }) => {
        const isPending = order.lab_status === 'pending' || !order.lab_status;
        const isSelected = selectedPendingIds.includes(order.id);

        return (
            <Card className="mb-3 shadow-sm border-0 border-start border-4" style={{ borderColor: order.lab_status === 'sent' ? '#ffc107' : order.lab_status === 'received' ? '#198754' : '#0d6efd' }}>
                <Card.Body>
                    <div className="d-flex justify-content-between mb-2">
                        <div className="d-flex align-items-center gap-2">
                            {isPending && (
                                <Form.Check
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={(e) => {
                                        if (e.target.checked) {
                                            setSelectedPendingIds(prev => [...prev, order.id]);
                                        } else {
                                            setSelectedPendingIds(prev => prev.filter(id => id !== order.id));
                                        }
                                    }}
                                />
                            )}
                            <h6
                                className="card-title mb-0 fw-bold text-primary"
                                style={{ cursor: 'pointer' }}
                                onClick={() => navigate(`/orders/${order.id}`)}
                                title="عرض تفاصيل الطلب"
                            >
                                {order.customer?.name} <ExternalLink size={12} className="ms-1 opacity-50" />
                            </h6>
                        </div>
                        <Badge bg="light" text="dark" style={{ cursor: 'pointer' }} onClick={() => navigate(`/orders/${order.id}`)}>
                            #{order.orderId || order.id.slice(-5)}
                        </Badge>
                    </div>
                    <Card.Text className="small text-muted mb-2 ps-4">
                        {order.items?.map(i => i.name).join(' + ')}
                    </Card.Text>

                    <div className="d-flex gap-2 mt-3">
                        {isPending && (
                            <Button
                                variant="primary"
                                size="sm"
                                className="w-100"
                                onClick={() => {
                                    setOrdersToAssign([order]);
                                    setShowAssignModal(true);
                                }}
                            >
                                <Send size={14} className="me-1" /> إرسال للمعمل
                            </Button>
                        )}

                        {order.lab_status === 'sent' && (
                            <div className="w-100">
                                <div className="small text-warning mb-2 d-flex align-items-center">
                                    <Truck size={12} className="me-1" />
                                    {labs.find(l => l.id === order.lab_details?.labId)?.name || 'معمل خارجي'}
                                </div>
                                <Button
                                    variant="success"
                                    size="sm"
                                    className="w-100"
                                    onClick={() => updateStatus(order.id, 'ready', 'received')}
                                >
                                    <CheckCircle size={14} className="me-1" /> استلام من المعمل
                                </Button>
                            </div>
                        )}

                        {order.lab_status === 'received' && (
                            <Button
                                variant="outline-warning"
                                size="sm"
                                className="w-100"
                                onClick={() => updateStatus(order.id, 'in_lab', 'sent')}
                            >
                                <Send size={14} className="me-1" /> إعادة للنشط
                            </Button>
                        )}
                    </div>
                </Card.Body>
                <Card.Footer className="bg-white d-flex justify-content-between align-items-center py-2 border-0">
                    <div className="text-muted small" dir="ltr">
                        {order.orderDate ? format(order.orderDate.toDate(), 'dd/MM/yyyy hh:mm a') : '-'}
                    </div>
                    {order.lab_details?.totalCost > 0 && (
                        <div className="d-flex align-items-center gap-1">
                            <span className="fw-bold text-danger" style={{ fontSize: '0.9rem' }}>{order.lab_details.totalCost} ج.م</span>
                            <Button
                                variant="link"
                                size="sm"
                                className="p-0 text-muted"
                                onClick={() => { setCostOrder(order); setShowCostModal(true); }}
                                title="عرض تفاصيل تكلفة المعمل"
                            >
                                <Info size={16} />
                            </Button>
                        </div>
                    )}
                </Card.Footer>
            </Card>
        );
    };

    if (loading) return <div className="text-center p-5 mt-5"><Spinner animation="border" variant="primary" /></div>;

    return (
        <Container fluid className="p-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h4 className="mb-0 fw-bold text-dark">تتبع العدسات والمعامل</h4>
                <div className="text-muted small">إجمالي الطلبات: {orders.length}</div>
            </div>

            <Row className="g-4">
                <Col lg={4}>
                    <div className="bg-light p-3 rounded shadow-sm border h-100">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <h6 className="text-primary mb-0 fw-bold">بانتظار الإرسال</h6>
                            <Badge bg="primary" pill>{columns.pending.length}</Badge>
                        </div>
                        {columns.pending.length > 0 && (
                            <div className="mb-3 d-flex justify-content-between align-items-center bg-white p-2 border rounded shadow-sm">
                                <Form.Check
                                    type="checkbox"
                                    id="select-all-pending"
                                    label="تحديد الكل"
                                    className="small fw-bold text-dark mb-0 ms-2"
                                    checked={selectedPendingIds.length === columns.pending.length && columns.pending.length > 0}
                                    onChange={(e) => {
                                        if (e.target.checked) setSelectedPendingIds(columns.pending.map(o => o.id));
                                        else setSelectedPendingIds([]);
                                    }}
                                />
                                <Button
                                    variant="primary"
                                    size="sm"
                                    disabled={selectedPendingIds.length === 0}
                                    onClick={() => {
                                        const selectedFullOrders = columns.pending.filter(o => selectedPendingIds.includes(o.id));
                                        setOrdersToAssign(selectedFullOrders);
                                        setShowAssignModal(true);
                                    }}
                                >
                                    إرسال المحدد ({selectedPendingIds.length})
                                </Button>
                            </div>
                        )}
                        {columns.pending.length === 0 && <div className="text-center py-4 text-muted small"><AlertCircle size={20} className="d-block mx-auto mb-2 opacity-50" /> لا توجد طلبات جديدة</div>}
                        {columns.pending.map(order => <OrderCard key={order.id} order={order} />)}
                    </div>
                </Col>

                <Col lg={4}>
                    <div className="bg-light p-3 rounded shadow-sm border h-100">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <h6 className="text-warning mb-0 fw-bold">في المعامل الخارجية</h6>
                            <Badge bg="warning" pill text="dark">{columns.sent.length}</Badge>
                        </div>
                        {columns.sent.length === 0 && <div className="text-center py-4 text-muted small">-- فارغ --</div>}
                        {columns.sent.map(order => <OrderCard key={order.id} order={order} />)}
                    </div>
                </Col>

                <Col lg={4}>
                    <div className="bg-light p-3 rounded shadow-sm border h-100">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <h6 className="text-success mb-0 fw-bold">تم التجهيز والعودة</h6>
                            <Badge bg="success" pill>{columns.received.length}</Badge>
                        </div>
                        {columns.received.length === 0 && <div className="text-center py-4 text-muted small">-- فارغ --</div>}
                        {columns.received.map(order => <OrderCard key={order.id} order={order} />)}
                    </div>
                </Col>
            </Row>

            {/* Assignment Modal */}
            <Modal show={showAssignModal} onHide={() => setShowAssignModal(false)} centered dir="rtl">
                <Modal.Header closeButton className="bg-light">
                    <Modal.Title>إرسال طلبات للمعمل ({ordersToAssign.length})</Modal.Title>
                </Modal.Header>
                <Modal.Body className="p-4">
                    <p className="mb-3">سيتم إرسال {ordersToAssign.length} طلب إلى المعمل المحدد.</p>
                    <Form.Group>
                        <Form.Label className="fw-bold">اختر المعمل المنفذ</Form.Label>
                        <Form.Select
                            value={selectedLabId}
                            onChange={e => setSelectedLabId(e.target.value)}
                            className="form-select-lg"
                        >
                            <option value="">-- اختر المعمل --</option>
                            {labs.map(lab => (
                                <option key={lab.id} value={lab.id}>
                                    {lab.name} {lab.isDefault ? '(الافتراضي)' : ''}
                                </option>
                            ))}
                        </Form.Select>
                        {labs.length === 0 && (
                            <Form.Text className="text-danger mt-2 d-block">
                                تنبيه: لم يتم تسجيل أي معامل في الإعدادات. يرجى إضافة معامل أولاً.
                            </Form.Text>
                        )}
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer className="bg-light">
                    <Button variant="secondary" onClick={() => setShowAssignModal(false)}>إلغاء</Button>
                    <Button variant="primary" onClick={handleAssign} disabled={!selectedLabId || labs.length === 0}>
                        <Send size={16} className="me-1" />
                        إرسال الآن
                    </Button>
                </Modal.Footer>
            </Modal>

            {/* Cost Details Modal */}
            <Modal show={showCostModal} onHide={() => setShowCostModal(false)} centered dir="rtl">
                <Modal.Header closeButton className="bg-light">
                    <Modal.Title className="d-flex align-items-center text-primary" style={{ fontSize: '1.25rem' }}>
                        <Info size={20} className="me-2" />
                        تفاصيل تكلفة المعمل
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body className="p-4">
                    {costOrder && (
                        <>
                            <div className="mb-4">
                                <h6 className="fw-bold mb-1">الطلب: <span className="text-primary">#{costOrder.orderId || costOrder.id.slice(-6).toUpperCase()}</span></h6>
                                <div className="text-muted small">العميل: {costOrder.customer?.name || 'عميل غير مسجل'}</div>
                            </div>

                            {costOrder.lab_details?.costs ? (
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
                                            <td className="fw-bold">{costOrder.lab_details.costs.rawLens || 0} ج.م</td>
                                        </tr>
                                        <tr>
                                            <td>تجهيز / تركيب</td>
                                            <td className="fw-bold">{costOrder.lab_details.costs.mounting || 0} ج.م</td>
                                        </tr>
                                        <tr>
                                            <td>تصنيع خاص</td>
                                            <td className="fw-bold">{costOrder.lab_details.costs.manufacturing || 0} ج.م</td>
                                        </tr>
                                        <tr>
                                            <td>تلوين / صبغ</td>
                                            <td className="fw-bold">{costOrder.lab_details.costs.tinting || 0} ج.م</td>
                                        </tr>
                                        <tr>
                                            <td>لحام / إصلاح</td>
                                            <td className="fw-bold">{costOrder.lab_details.costs.soldering || 0} ج.م</td>
                                        </tr>
                                        <tr>
                                            <td>مصاريف شحن</td>
                                            <td className="fw-bold">{costOrder.lab_details.costs.delivery || 0} ج.م</td>
                                        </tr>
                                        {costOrder.lab_details.costs.other > 0 && (
                                            <tr>
                                                <td>
                                                    أخرى
                                                    {costOrder.lab_details.costs.otherNotes && (
                                                        <div className="text-muted small" style={{ fontSize: '0.75rem' }}>{costOrder.lab_details.costs.otherNotes}</div>
                                                    )}
                                                </td>
                                                <td className="fw-bold">{costOrder.lab_details.costs.other || 0} ج.م</td>
                                            </tr>
                                        )}
                                    </tbody>
                                    <tfoot>
                                        <tr className="bg-light">
                                            <td className="fw-bold text-end text-danger">الإجمالي النهائي:</td>
                                            <td className="fw-bold text-danger fs-6">{costOrder.lab_details.totalCost || 0} ج.م</td>
                                        </tr>
                                    </tfoot>
                                </Table>
                            ) : (
                                <div className="text-center p-4 text-muted bg-light rounded border">
                                    <p className="mb-0">لا توجد تفاصيل تسعير مفصلة محفوظة لهذا الطلب القديم.</p>
                                    <h5 className="mt-3 text-danger fw-bold">{costOrder.lab_details?.totalCost || 0} ج.م</h5>
                                </div>
                            )}
                        </>
                    )}
                </Modal.Body>
                <Modal.Footer className="border-top-0">
                    <Button variant="outline-secondary" onClick={() => setShowCostModal(false)}>إغلاق</Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default LabDashboard;
