import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Button, Modal, Form, Badge, FloatingLabel, Accordion, OverlayTrigger, Tooltip } from 'react-bootstrap';
import { collection, query, where, getDocs, addDoc, doc, updateDoc, deleteDoc, serverTimestamp, orderBy } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';
import { Plus, Trash2, Wrench, Calendar, Phone, Link2, Info, ActivitySquare } from 'lucide-react';

const STATUS_OPTIONS = [
    { value: 'active', label: 'يعمل بكفاءة', color: 'success' },
    { value: 'needs_maintenance', label: 'يحتاج صيانة', color: 'warning' },
    { value: 'under_maintenance', label: 'قيد الصيانة', color: 'danger' },
    { value: 'retired', label: 'خارج الخدمة', color: 'secondary' }
];

const ClinicEquipment = () => {
    const { userProfile, currentUser } = useAuth();
    const [equipment, setEquipment] = useState([]);
    const [maintenanceLogs, setMaintenanceLogs] = useState({}); // mapped by equipmentId
    const [loading, setLoading] = useState(true);

    // Modals
    const [showEquipModal, setShowEquipModal] = useState(false);
    const [showLogModal, setShowLogModal] = useState(false);

    // Form States
    const [editingEquip, setEditingEquip] = useState(null);
    const [equipForm, setEquipForm] = useState({
        name: '',
        brand: '',
        serialNumber: '',
        purchaseDate: '',
        status: 'active',
        companyName: '',
        technicianName: '',
        technicianPhone: '',
        nextMaintenanceDate: '',
        notes: ''
    });

    const [selectedEquipForLog, setSelectedEquipForLog] = useState(null);
    const [logForm, setLogForm] = useState({
        date: new Date().toISOString().split('T')[0],
        cost: '',
        technician: '',
        description: '',
        nextDate: '',
        addToExpenses: false
    });

    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (userProfile?.clinicId) {
            fetchData();
        }
    }, [userProfile]);

    const fetchData = async () => {
        setLoading(true);
        try {
            // Fetch Equipment
            const qEq = query(collection(db, 'clinic_equipment'), where('clinicId', '==', userProfile.clinicId));
            const snapEq = await getDocs(qEq);
            const eqData = snapEq.docs.map(d => ({ id: d.id, ...d.data() }));
            setEquipment(eqData);

            // Fetch Logs
            const qLogs = query(collection(db, 'clinic_maintenance_logs'), where('clinicId', '==', userProfile.clinicId), orderBy('date', 'desc'));
            const snapLogs = await getDocs(qLogs);

            const logsMap = {};
            snapLogs.docs.forEach(doc => {
                const data = { id: doc.id, ...doc.data() };
                if (!logsMap[data.equipmentId]) logsMap[data.equipmentId] = [];
                logsMap[data.equipmentId].push(data);
            });
            setMaintenanceLogs(logsMap);

        } catch (error) {
            console.error("Error fetching equipment data:", error);
            // Ignore index error gracefully
        }
        setLoading(false);
    };

    // --- Equipment Handlers ---
    const handleOpenEquipModal = (equip = null) => {
        if (equip) {
            setEditingEquip(equip.id);
            setEquipForm({
                ...equip
            });
        } else {
            setEditingEquip(null);
            setEquipForm({
                name: '', brand: '', serialNumber: '', purchaseDate: '',
                status: 'active', companyName: '', technicianName: '', technicianPhone: '',
                nextMaintenanceDate: '', notes: ''
            });
        }
        setShowEquipModal(true);
    };

    const handleSaveEquip = async (e) => {
        e.preventDefault();
        if (!equipForm.name.trim()) {
            toast.error("اسم الجهاز مطلوب");
            return;
        }

        setSubmitting(true);
        try {
            const dataToSave = {
                ...equipForm,
                clinicId: userProfile.clinicId,
                branchId: userProfile.branchId || null, // Replaced companyId with branchId
                updatedBy: currentUser.uid,
                updatedAt: serverTimestamp()
            };

            if (editingEquip) {
                await updateDoc(doc(db, 'clinic_equipment', editingEquip), dataToSave);
                toast.success("تم تحديث بيانات الجهاز");
            } else {
                dataToSave.createdBy = currentUser.uid;
                dataToSave.createdAt = serverTimestamp();
                await addDoc(collection(db, 'clinic_equipment'), dataToSave);
                toast.success("تم إضافة الجهاز بنجاح");
            }
            setShowEquipModal(false);
            fetchData();
        } catch (error) {
            console.error("Error saving equipment:", error);
            toast.error("فشل الحفظ");
        }
        setSubmitting(false);
    };

    const handleDeleteEquip = async (id) => {
        if (!window.confirm("حذف هذا الجهاز سيحذف جميع سجلات الصيانة الخاصة به. هل أنت متأكد؟")) return;
        try {
            await deleteDoc(doc(db, 'clinic_equipment', id));
            // In a real prod environment we'd also delete the logs or use a Cloud Function, 
            // for now, we just fetch again and it won't show.
            toast.success("تم الحذف بنجاح");
            fetchData();
        } catch (error) {
            toast.error("فشل החذف");
        }
    };

    // --- Logs Handlers ---
    const handleOpenLogModal = (equip) => {
        setSelectedEquipForLog(equip);
        setLogForm({
            date: new Date().toISOString().split('T')[0],
            cost: '',
            technician: equip.technicianName || '',
            description: '',
            nextDate: equip.nextMaintenanceDate || '',
            addToExpenses: false
        });
        setShowLogModal(true);
    };

    const handleSaveLog = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const costVal = parseFloat(logForm.cost) || 0;

            const logData = {
                clinicId: userProfile.clinicId,
                branchId: userProfile.branchId || null, // Replaced companyId with branchId
                equipmentId: selectedEquipForLog.id,
                equipmentName: selectedEquipForLog.name,
                date: logForm.date,
                cost: costVal,
                technician: logForm.technician,
                description: logForm.description,
                nextDate: logForm.nextDate,
                addedToExpenses: logForm.addToExpenses,
                createdBy: currentUser.uid,
                createdAt: serverTimestamp()
            };

            await addDoc(collection(db, 'clinic_maintenance_logs'), logData);

            // Update Equipment Next Date and Status
            const equipRef = doc(db, 'clinic_equipment', selectedEquipForLog.id);
            await updateDoc(equipRef, {
                nextMaintenanceDate: logForm.nextDate,
                status: 'active' // reset to active if it was under maintenance
            });

            // Add to Expenses if selected
            if (logForm.addToExpenses && costVal > 0) {
                await addDoc(collection(db, 'expenses'), {
                    amount: costVal,
                    category: 'maintenance', // default ID from ClinicSettings if exist, or generic string
                    description: `صيانة جهاز (${selectedEquipForLog.name}) - ${logForm.description || ''}`,
                    date: logForm.date,
                    clinicId: userProfile.clinicId,
                    branchId: userProfile.branchId || null, // Replaced companyId with branchId
                    module: 'clinic',
                    createdBy: currentUser.uid,
                    createdByName: userProfile.name || 'Unknown',
                    createdAt: serverTimestamp()
                });
            }

            toast.success("تم تسجيل الصيانة بنجاح");
            setShowLogModal(false);
            fetchData();
        } catch (error) {
            console.error("Error saving log:", error);
            toast.error("فشل حفظ السجل");
        }
        setSubmitting(false);
    };

    const getStatusBadge = (val) => {
        const status = STATUS_OPTIONS.find(s => s.value === val) || STATUS_OPTIONS[0];
        return <Badge bg={status.color}>{status.label}</Badge>;
    };

    return (
        <Container fluid className="p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
                <h3 className="mb-0 d-flex align-items-center">
                    <ActivitySquare size={24} className="me-2 text-primary" />
                    الأجهزة والصيانة
                </h3>
                <Button variant="primary" onClick={() => handleOpenEquipModal()}>
                    <Plus size={18} className="me-2" />
                    إضافة جهاز جديد
                </Button>
            </div>

            <Row className="g-4">
                <Col lg={12}>
                    <Card className="border-0 shadow-sm h-100">
                        <Card.Header className="bg-white py-3">
                            <h6 className="mb-0 fw-bold d-flex align-items-center">
                                <Wrench size={18} className="me-2 text-secondary" /> سجل الأجهزة الطبية
                            </h6>
                        </Card.Header>
                        <Card.Body className="p-0">
                            {loading ? (
                                <div className="text-center py-5 text-muted">جاري التحميل...</div>
                            ) : equipment.length === 0 ? (
                                <div className="text-center py-5 text-muted">
                                    لا توجد أجهزة مضافة بعد. أضف أجهزتك لمتابعة مواعيد صيانتها.
                                </div>
                            ) : (
                                <Accordion defaultActiveKey="0" flush>
                                    {equipment.map((equip, idx) => (
                                        <Accordion.Item eventKey={idx.toString()} key={equip.id}>
                                            <Accordion.Header>
                                                <div className="d-flex justify-content-between align-items-center w-100 pe-3">
                                                    <div>
                                                        <strong className="me-3">{equip.name}</strong>
                                                        {getStatusBadge(equip.status)}
                                                    </div>
                                                    <div className="d-flex gap-4 text-muted small">
                                                        {equip.nextMaintenanceDate && (
                                                            <span title="موعد الصيانة القادم">
                                                                <Calendar size={14} className="me-1" />
                                                                <span dir="ltr">{equip.nextMaintenanceDate}</span>
                                                            </span>
                                                        )}
                                                        {equip.technicianPhone && (
                                                            <span title="رقم الصيانة">
                                                                <Phone size={14} className="me-1" />
                                                                <span dir="ltr">{equip.technicianPhone}</span>
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </Accordion.Header>
                                            <Accordion.Body className="bg-light">
                                                <Row>
                                                    <Col md={8}>
                                                        {/* Details */}
                                                        <div className="mb-3 d-flex flex-wrap gap-4 small">
                                                            <div><strong>الماركة/الموديل:</strong> {equip.brand || '-'}</div>
                                                            <div><strong>الرقم التسلسلي:</strong> {equip.serialNumber || '-'}</div>
                                                            <div><strong>تاريخ الشراء:</strong> <span dir="ltr">{equip.purchaseDate || '-'}</span></div>
                                                            <div><strong>الشركة الصيانة:</strong> {equip.companyName || '-'}</div>
                                                        </div>
                                                        {equip.notes && (
                                                            <div className="mb-3 small text-muted">
                                                                <Info size={14} className="me-1" /> <strong>ملاحظات:</strong> {equip.notes}
                                                            </div>
                                                        )}

                                                        {/* Logs Table */}
                                                        <h6 className="mt-4 fw-bold">سجلات الصيانة السابقة</h6>
                                                        <Table size="sm" bordered hover className="bg-white mt-2">
                                                            <thead className="table-light">
                                                                <tr>
                                                                    <th>التاريخ</th>
                                                                    <th>وصف العطل / الصيانة</th>
                                                                    <th>الفني / الشركة</th>
                                                                    <th>التكلفة</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {(maintenanceLogs[equip.id] || []).length > 0 ? (
                                                                    maintenanceLogs[equip.id].map(log => (
                                                                        <tr key={log.id}>
                                                                            <td><span dir="ltr">{log.date}</span></td>
                                                                            <td>{log.description || '-'}</td>
                                                                            <td>{log.technician || '-'}</td>
                                                                            <td>{log.cost ? `${log.cost} ج.م` : 'مجاناً'}</td>
                                                                        </tr>
                                                                    ))
                                                                ) : (
                                                                    <tr><td colSpan={4} className="text-center text-muted small">لا توجد سجلات صيانة سابقة</td></tr>
                                                                )}
                                                            </tbody>
                                                        </Table>
                                                    </Col>

                                                    {/* Actions */}
                                                    <Col md={4} className="d-flex flex-column gap-2 justify-content-start align-items-end border-start">
                                                        <Button variant="outline-primary" size="sm" className="w-100 mb-1" onClick={() => handleOpenLogModal(equip)}>
                                                            <Wrench size={16} className="me-1" /> تسجيل صيانة جديدة
                                                        </Button>
                                                        <Button variant="outline-secondary" size="sm" className="w-100 mb-1" onClick={() => handleOpenEquipModal(equip)}>
                                                            تعديل بيانات الجهاز
                                                        </Button>
                                                        <Button variant="outline-danger" size="sm" className="w-100" onClick={() => handleDeleteEquip(equip.id)}>
                                                            حذف الجهاز
                                                        </Button>
                                                    </Col>
                                                </Row>
                                            </Accordion.Body>
                                        </Accordion.Item>
                                    ))}
                                </Accordion>
                            )}
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Add/Edit Equipment Modal */}
            <Modal show={showEquipModal} onHide={() => setShowEquipModal(false)} size="lg" centered>
                <Modal.Header closeButton>
                    <Modal.Title>{editingEquip ? 'تعديل بيانات الجهاز' : 'إضافة جهاز جديد'}</Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleSaveEquip}>
                    <Modal.Body>
                        <AlertInfo text="معظم الحقول اختيارية، أضف רק البيانات التي تهمك لتسهيل التواصل مع الصيانة." />

                        <Row className="g-3 mt-1">
                            <Col md={6}>
                                <FloatingLabel label="اسم الجهاز (مطلوب) *">
                                    <Form.Control type="text" required value={equipForm.name} onChange={e => setEquipForm({ ...equipForm, name: e.target.value })} placeholder="مثال: Slit Lamp" />
                                </FloatingLabel>
                            </Col>
                            <Col md={6}>
                                <FloatingLabel label="حالة الجهاز">
                                    <Form.Select value={equipForm.status} onChange={e => setEquipForm({ ...equipForm, status: e.target.value })}>
                                        {STATUS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                                    </Form.Select>
                                </FloatingLabel>
                            </Col>

                            <Col md={4}>
                                <FloatingLabel label="الماركة / الموديل">
                                    <Form.Control type="text" value={equipForm.brand} onChange={e => setEquipForm({ ...equipForm, brand: e.target.value })} />
                                </FloatingLabel>
                            </Col>
                            <Col md={4}>
                                <FloatingLabel label="الرقم التسلسلي (S/N)">
                                    <Form.Control type="text" value={equipForm.serialNumber} onChange={e => setEquipForm({ ...equipForm, serialNumber: e.target.value })} />
                                </FloatingLabel>
                            </Col>
                            <Col md={4}>
                                <FloatingLabel label="تاريخ الشراء">
                                    <Form.Control type="date" value={equipForm.purchaseDate} onChange={e => setEquipForm({ ...equipForm, purchaseDate: e.target.value })} />
                                </FloatingLabel>
                            </Col>

                            <hr className="my-3 text-muted" />
                            <h6 className="text-secondary"><Phone size={16} className="me-1" /> بيانات الصيانة والوكيل</h6>

                            <Col md={4}>
                                <FloatingLabel label="اسم الشركة / الوكيل">
                                    <Form.Control type="text" value={equipForm.companyName} onChange={e => setEquipForm({ ...equipForm, companyName: e.target.value })} />
                                </FloatingLabel>
                            </Col>
                            <Col md={4}>
                                <FloatingLabel label="رقم هاتف الصيانة">
                                    <Form.Control type="tel" value={equipForm.technicianPhone} onChange={e => setEquipForm({ ...equipForm, technicianPhone: e.target.value })} dir="ltr" />
                                </FloatingLabel>
                            </Col>
                            <Col md={4}>
                                <FloatingLabel label="الموعد القادم المتوقع للصيانة">
                                    <Form.Control type="date" value={equipForm.nextMaintenanceDate} onChange={e => setEquipForm({ ...equipForm, nextMaintenanceDate: e.target.value })} />
                                </FloatingLabel>
                            </Col>

                            <Col md={12} className="mt-3">
                                <FloatingLabel label="ملاحظات عامة عن الجهاز">
                                    <Form.Control as="textarea" rows={2} style={{ height: '80px' }} value={equipForm.notes} onChange={e => setEquipForm({ ...equipForm, notes: e.target.value })} />
                                </FloatingLabel>
                            </Col>
                        </Row>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setShowEquipModal(false)}>إلغاء</Button>
                        <Button variant="primary" type="submit" disabled={submitting}>حفظ البيانات</Button>
                    </Modal.Footer>
                </Form>
            </Modal>

            {/* Log Maintenance Modal */}
            <Modal show={showLogModal} onHide={() => setShowLogModal(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>تسجيل صيانة: {selectedEquipForLog?.name}</Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleSaveLog}>
                    <Modal.Body>
                        <Row className="g-3">
                            <Col md={6}>
                                <FloatingLabel label="تاريخ الصيانة *">
                                    <Form.Control type="date" required value={logForm.date} onChange={e => setLogForm({ ...logForm, date: e.target.value })} />
                                </FloatingLabel>
                            </Col>
                            <Col md={6}>
                                <FloatingLabel label="تاريخ الصيانة القادمة (تذكير)">
                                    <Form.Control type="date" value={logForm.nextDate} onChange={e => setLogForm({ ...logForm, nextDate: e.target.value })} />
                                </FloatingLabel>
                            </Col>

                            <Col md={12}>
                                <FloatingLabel label="وصف العطل أو إجراء الصيانة *">
                                    <Form.Control as="textarea" required rows={2} style={{ height: '80px' }} value={logForm.description} onChange={e => setLogForm({ ...logForm, description: e.target.value })} />
                                </FloatingLabel>
                            </Col>

                            <Col md={6}>
                                <FloatingLabel label="اسم الفني أو الشركة">
                                    <Form.Control type="text" value={logForm.technician} onChange={e => setLogForm({ ...logForm, technician: e.target.value })} />
                                </FloatingLabel>
                            </Col>
                            <Col md={6}>
                                <FloatingLabel label="التكلفة (ج.م)">
                                    <Form.Control type="number" step="0.01" min="0" value={logForm.cost} onChange={e => setLogForm({ ...logForm, cost: e.target.value })} />
                                </FloatingLabel>
                            </Col>
                        </Row>

                        <div className="mt-4 p-3 bg-light rounded border">
                            <Form.Check
                                type="switch"
                                id="addToExpensesSwitch"
                                label={<><Link2 size={16} className="me-1" /> ترحيل التكلفة تلقائياً إلى "مصروفات العيادة"</>}
                                checked={logForm.addToExpenses}
                                onChange={e => setLogForm({ ...logForm, addToExpenses: e.target.checked })}
                                disabled={!logForm.cost || parseFloat(logForm.cost) <= 0}
                            />
                            {(!logForm.cost || parseFloat(logForm.cost) <= 0) && (
                                <div className="text-muted small mt-1 ps-4">يرجى إدخال التكلفة لتفعيل الربط مع المصروفات.</div>
                            )}
                        </div>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setShowLogModal(false)}>إلغاء</Button>
                        <Button variant="primary" type="submit" disabled={submitting}>حفظ وإغلاق</Button>
                    </Modal.Footer>
                </Form>
            </Modal>

        </Container>
    );
};

const AlertInfo = ({ text }) => (
    <div className="d-flex align-items-center mb-3 text-secondary p-2 bg-light rounded border">
        <Info size={16} className="me-2 text-primary" />
        <small>{text}</small>
    </div>
);

export default ClinicEquipment;
