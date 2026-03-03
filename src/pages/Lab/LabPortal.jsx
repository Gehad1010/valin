import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Badge, Button, Spinner, Modal, Form, Accordion, Table } from 'react-bootstrap';
import { collection, getDocs, query, where, increment } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { dbService } from '../../services/db';
import { labService } from '../../services/labService';
import { useAuth } from '../../context/AuthContext';
import { format, addDays } from 'date-fns';
import { CheckCircle, Truck, DollarSign, List, Info, AlertCircle, Eye, Calendar, FileText, ChevronDown, Activity } from 'lucide-react';
import { toast } from 'react-toastify';
import PrescriptionDisplay from '../../components/Sales/PrescriptionDisplay';

const LabPortal = () => {
    const { userProfile } = useAuth();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('active'); // 'active' or 'history'

    // Cost Entry Modal State
    const [showCostModal, setShowCostModal] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [costs, setCosts] = useState({
        rawLens: '',
        mounting: '',
        manufacturing: '',
        tinting: '',
        soldering: '',
        delivery: '',
        other: '',
        otherNotes: '',
        deliveryDays: 3,
        labInternalNotes: ''
    });

    useEffect(() => {
        if (userProfile?.labId) {
            fetchAssignedOrders();
        }
    }, [userProfile]);

    const fetchAssignedOrders = async () => {
        setLoading(true);
        try {
            const q = query(
                collection(db, 'orders'),
                where('companyId', '==', userProfile.companyId),
                where('lab_details.labId', '==', userProfile.labId)
            );
            const snap = await getDocs(q);
            setOrders(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        } catch (error) {
            console.error("Error fetching lab orders:", error);
            toast.error("فشل تحميل الطلبات");
        }
        setLoading(false);
    };

    const handleMarkAsReady = async (orderId) => {
        try {
            await dbService.update('orders', orderId, {
                'lab_status': 'received',
                status: 'ready'
            });
            toast.success("تم تحديد الطلب كجاهز للتسليم");
            fetchAssignedOrders();
        } catch (error) {
            console.error("Mark ready error:", error);
            toast.error("حدث خطأ أثناء تحديث الحالة");
        }
    };

    const handleOpenCostModal = (order) => {
        setSelectedOrder(order);
        const existingCosts = order.lab_details?.costs || {};
        setCosts({
            rawLens: existingCosts.rawLens || '',
            mounting: existingCosts.mounting || '',
            manufacturing: existingCosts.manufacturing || '',
            tinting: existingCosts.tinting || '',
            soldering: existingCosts.soldering || '',
            delivery: existingCosts.delivery || '',
            other: existingCosts.other || '',
            otherNotes: existingCosts.otherNotes || '',
            deliveryDays: order.lab_details?.deliveryDays || 3,
            labInternalNotes: order.lab_details?.labInternalNotes || ''
        });
        setShowCostModal(true);
    };

    const calculateTotal = () => {
        return ['rawLens', 'mounting', 'manufacturing', 'tinting', 'soldering', 'delivery', 'other']
            .reduce((sum, key) => sum + (parseFloat(costs[key]) || 0), 0);
    };

    const handleSaveCosts = async () => {
        const totalCost = calculateTotal();
        const promisedDate = addDays(new Date(), costs.deliveryDays);

        try {
            await dbService.update('orders', selectedOrder.id, {
                'lab_details.costs': costs,
                'lab_details.totalCost': totalCost,
                'lab_details.deliveryDays': costs.deliveryDays,
                'lab_details.promisedDate': promisedDate,
                'lab_details.labInternalNotes': costs.labInternalNotes
            });

            const diff = totalCost - (selectedOrder.lab_details?.totalCost || 0);
            if (diff !== 0) {
                await labService.updateLab(userProfile.labId, {
                    currentBalance: increment(diff)
                });
            }

            toast.success("تم حفظ البيانات بنجاح");
            setShowCostModal(false);
            fetchAssignedOrders();
        } catch (error) {
            console.error("Save cost error:", error);
            toast.error("حدث خطأ أثناء الحفظ");
        }
    };

    const filteredOrders = orders.filter(o => {
        if (filter === 'active') return o.lab_status === 'sent';
        return o.lab_status === 'received';
    });

    const OrderCard = ({ order }) => (
        <Card className={`mb-3 shadow-sm border-0 border-start border-4 ${order.lab_status === 'sent' ? 'border-primary' : 'border-success'} overflow-hidden`}>
            <Card.Body className="p-3">
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <div>
                        <h6 className="mb-0 fw-bold">{order.customer?.name}</h6>
                        <small className="text-muted">#{order.orderId || order.id.slice(-5)}</small>
                    </div>
                    {order.lab_status === 'sent' ? (
                        <Badge bg="warning" text="dark" pill>قيد التنفيذ</Badge>
                    ) : (
                        <Badge bg="success" pill>جاهز للتسليم</Badge>
                    )}
                </div>

                {order.lab_details?.promisedDate && order.lab_status === 'sent' && (
                    <div className="mb-3 p-2 bg-info bg-opacity-10 rounded border-start border-info border-2 d-flex align-items-center gap-2 small">
                        <Calendar size={14} className="text-info" />
                        <span>موعد التسليم المتوقع: <span className="fw-bold">{format(order.lab_details.promisedDate.toDate(), 'dd/MM/yyyy')}</span></span>
                    </div>
                )}

                <div className="mb-3">
                    <div className="small fw-bold text-muted mb-1 d-flex align-items-center">
                        <List size={14} className="me-1" /> المنتجات المطلوبة:
                    </div>
                    {order.items?.map((item, idx) => (
                        <div key={idx} className="small bg-light p-1 rounded mb-1 border-start border-2 border-primary border-opacity-25 px-2">
                            {item.name} {item.qty > 1 && <Badge bg="secondary" className="ms-1">{item.qty}</Badge>}
                        </div>
                    ))}
                </div>

                <Accordion className="border-0 mb-3" flush>
                    <Accordion.Item eventKey="0" className="border-0">
                        <Accordion.Header className="bg-light p-0 rounded small">
                            <Info size={14} className="me-1" /> تفاصيل إضافية (RX / فريم)
                        </Accordion.Header>
                        <Accordion.Body className="p-2 pt-3">
                            <div className="mb-3">
                                <PrescriptionDisplay rx={order.prescription} />
                            </div>

                            {order.notes && (
                                <div className="mb-2">
                                    <small className="fw-bold text-muted d-block mt-2">ملاحظات الطلب:</small>
                                    <p className="small mb-0 text-dark bg-warning bg-opacity-10 p-2 rounded border-start border-warning border-2">{order.notes}</p>
                                </div>
                            )}
                        </Accordion.Body>
                    </Accordion.Item>
                </Accordion>

                <div className="d-flex justify-content-between align-items-center mt-3 pt-3 border-top gap-2">
                    <div className="text-primary fw-bold small">
                        تكلفة المعمل: {order.lab_details?.totalCost ? `${order.lab_details.totalCost} ج.م` : '-'}
                    </div>
                    <div className="d-flex gap-2">
                        <Button variant="outline-primary" size="sm" onClick={() => handleOpenCostModal(order)}>
                            <DollarSign size={14} /> التكاليف
                        </Button>
                        {order.lab_status === 'sent' && (
                            <Button variant="success" size="sm" onClick={() => handleMarkAsReady(order.id)}>
                                <CheckCircle size={14} /> جاهز
                            </Button>
                        )}
                        {order.lab_status === 'received' && (
                            <Button variant="outline-warning" size="sm" onClick={async () => {
                                if (!window.confirm("إعادة الطلب للوضع النشط (تحت التشغيل)؟")) return;
                                try {
                                    await dbService.update('orders', order.id, {
                                        'lab_status': 'sent',
                                        status: 'in_lab'
                                    });
                                    toast.success("تمت إعادة الطلب للوضع النشط");
                                    fetchAssignedOrders();
                                } catch (error) {
                                    console.error("Rollback error:", error);
                                    toast.error("حدث خطأ أثناء التحديث");
                                }
                            }}>
                                <Activity size={14} /> إعادة للنشط
                            </Button>
                        )}
                    </div>
                </div>
            </Card.Body>
        </Card>
    );

    if (loading) return <div className="text-center p-5 mt-5"><Spinner animation="border" variant="primary" /></div>;

    return (
        <Container fluid className="p-3 bg-light min-vh-100" dir="rtl">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h4 className="mb-0 fw-bold">طلبات المعمل</h4>
                <div className="btn-group shadow-sm bg-white p-1 rounded-3">
                    <Button
                        variant={filter === 'active' ? 'primary' : 'link'}
                        size="sm"
                        className={`px-3 py-1 text-decoration-none ${filter !== 'active' ? 'text-muted' : ''}`}
                        onClick={() => setFilter('active')}
                    >
                        نشط ({orders.filter(o => o.lab_status === 'sent').length})
                    </Button>
                    <Button
                        variant={filter === 'history' ? 'primary' : 'link'}
                        size="sm"
                        className={`px-3 py-1 text-decoration-none ${filter !== 'history' ? 'text-muted' : ''}`}
                        onClick={() => setFilter('history')}
                    >
                        السجل ({orders.filter(o => o.lab_status === 'received').length})
                    </Button>
                </div>
            </div>

            <Row>
                <Col xs={12}>
                    {filteredOrders.map(order => <OrderCard key={order.id} order={order} />)}
                    {filteredOrders.length === 0 && (
                        <div className="text-center p-5 bg-white rounded shadow-sm">
                            <Truck size={40} className="mb-3 text-muted opacity-25" />
                            <p className="text-muted">لا توجد {filter === 'active' ? 'طلبات نشطة' : 'طلبات منفذة'} حالياً</p>
                        </div>
                    )}
                </Col>
            </Row>

            <Modal show={showCostModal} onHide={() => setShowCostModal(false)} centered fullscreen="md-down" dir="rtl">
                <Modal.Header closeButton className="bg-light">
                    <Modal.Title className="small fw-bold">تسعير وتجهيز الطلب</Modal.Title>
                </Modal.Header>
                <Modal.Body className="p-4 overflow-auto">
                    <Form>
                        <h6 className="fw-bold mb-3 d-flex align-items-center text-primary">
                            <DollarSign size={18} className="me-1" /> تكاليف المعمل
                        </h6>
                        <Row className="g-3">
                            {[
                                { id: 'rawLens', label: 'العدسات الخام' },
                                { id: 'mounting', label: 'تجهيز / تركيب' },
                                { id: 'manufacturing', label: 'تصنيع خاص' },
                                { id: 'tinting', label: 'تلوين / صبغ' },
                                { id: 'soldering', label: 'لحام / إصلاح' },
                                { id: 'delivery', label: 'مصاريف شحن' }
                            ].map(field => (
                                <Col xs={6} key={field.id}>
                                    <Form.Group>
                                        <Form.Label className="small mb-1">{field.label}</Form.Label>
                                        <Form.Control
                                            type="number"
                                            inputMode="decimal"
                                            placeholder="0.00"
                                            className="form-control-sm"
                                            value={costs[field.id]}
                                            onChange={e => setCosts({ ...costs, [field.id]: e.target.value })}
                                        />
                                    </Form.Group>
                                </Col>
                            ))}
                            <Col xs={12}>
                                <Form.Group>
                                    <Form.Label className="small mb-1">أخرى / ملاحظات تكلفة</Form.Label>
                                    <Form.Control
                                        type="number"
                                        inputMode="decimal"
                                        className="form-control-sm mb-2"
                                        placeholder="تكاليف إضافية"
                                        value={costs.other}
                                        onChange={e => setCosts({ ...costs, other: e.target.value })}
                                    />
                                    <Form.Control
                                        type="text"
                                        className="form-control-sm"
                                        placeholder="اكتب ملاحظة التكلفة الإضافية هنا..."
                                        value={costs.otherNotes}
                                        onChange={e => setCosts({ ...costs, otherNotes: e.target.value })}
                                    />
                                </Form.Group>
                            </Col>
                        </Row>

                        <hr />

                        <h6 className="fw-bold mb-3 d-flex align-items-center text-primary">
                            <Calendar size={18} className="me-1" /> موعد التسليم والملاحظات
                        </h6>
                        <Row className="g-3">
                            <Col xs={12}>
                                <Form.Group>
                                    <Form.Label className="small mb-1">تاريخ التسليم المتوقع (بعد كم يوم؟)</Form.Label>
                                    <Form.Control
                                        type="number"
                                        value={costs.deliveryDays}
                                        onChange={e => setCosts({ ...costs, deliveryDays: parseInt(e.target.value) || 0 })}
                                    />
                                    <small className="text-muted">سيظهر للمحل أن الطلب سيسلم بتاريخ: {format(addDays(new Date(), costs.deliveryDays), 'dd/MM/yyyy')}</small>
                                </Form.Group>
                            </Col>
                            <Col xs={12}>
                                <Form.Group>
                                    <Form.Label className="small mb-1">ملاحظات المعمل (خاصة بك)</Form.Label>
                                    <Form.Control
                                        as="textarea"
                                        rows={2}
                                        value={costs.labInternalNotes}
                                        onChange={e => setCosts({ ...costs, labInternalNotes: e.target.value })}
                                        placeholder="مثلاً: نوع عدسة معين أو ملاحظة فنية..."
                                    />
                                </Form.Group>
                            </Col>
                        </Row>

                        <div className="mt-4 p-3 bg-primary text-white rounded-3 shadow-sm d-flex justify-content-between align-items-center">
                            <span className="fw-bold">إجمالي التكلفة:</span>
                            <h4 className="mb-0 fw-bold">{calculateTotal()} ج.م</h4>
                        </div>
                    </Form>
                </Modal.Body>
                <Modal.Footer className="bg-light p-2">
                    <Button variant="link" className="text-muted text-decoration-none" onClick={() => setShowCostModal(false)}>إلغاء</Button>
                    <Button variant="primary" className="px-4" onClick={handleSaveCosts}>
                        حفظ التعديلات
                    </Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default LabPortal;
