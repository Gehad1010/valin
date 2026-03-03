import React, { useState, useEffect } from 'react';
import { Container, Card, Table, Button, Modal, Form, Badge, Row, Col } from 'react-bootstrap';
import { labService } from '../../services/labService';
import { useAuth } from '../../context/AuthContext';
import { Plus, Edit, Trash2, Phone, User, DollarSign } from 'lucide-react';
import { toast } from 'react-toastify';

const LabManagement = () => {
    const { userProfile } = useAuth();
    const [labs, setLabs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        address: '',
        contactPerson: '',
        isDefault: false
    });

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
        } catch (error) {
            console.error("Error fetching labs:", error);
            toast.error("فشل تحميل بيانات المعامل");
        }
        setLoading(false);
    };

    const handleOpenModal = (lab = null) => {
        if (lab) {
            setEditing(lab);
            setFormData({
                name: lab.name || '',
                phone: lab.phone || '',
                address: lab.address || '',
                contactPerson: lab.contactPerson || '',
                isDefault: lab.isDefault || false
            });
        } else {
            setEditing(null);
            setFormData({ name: '', phone: '', address: '', contactPerson: '', isDefault: false });
        }
        setShowModal(true);
    };

    const handleSave = async () => {
        if (!formData.name) return toast.error("اسم المعمل مطلوب");

        try {
            const labData = {
                ...formData,
                companyId: userProfile.companyId,
            };

            if (editing) {
                await labService.updateLab(editing.id, labData);
                toast.success("تم تحديث بيانات المعمل");
            } else {
                await labService.createLab(labData);
                toast.success("تم إضافة المعمل بنجاح");
            }
            setShowModal(false);
            fetchLabs();
        } catch (error) {
            console.error("Error saving lab:", error);
            toast.error("حدث خطأ أثناء الحفظ");
        }
    };

    return (
        <Container fluid className="p-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h4 className="mb-0">إدارة المعامل الخارجية</h4>
                <Button variant="primary" onClick={() => handleOpenModal()}>
                    <Plus size={18} className="me-2" />
                    إضافة معمل جديد
                </Button>
            </div>

            <Card className="shadow-sm border-0">
                <Card.Body className="p-0">
                    <Table hover responsive className="mb-0 align-middle">
                        <thead className="table-light">
                            <tr>
                                <th>اسم المعمل</th>
                                <th>المسؤول</th>
                                <th>التواصل</th>
                                <th>الرصيد المستحق</th>
                                <th>الحالة</th>
                                <th>إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {labs.map(lab => (
                                <tr key={lab.id}>
                                    <td>
                                        <div className="fw-bold">{lab.name}</div>
                                        {lab.isDefault && <Badge bg="info" className="ms-1">الافتراضي</Badge>}
                                    </td>
                                    <td>{lab.contactPerson || '-'}</td>
                                    <td>
                                        <div className="small"><Phone size={12} className="me-1" /> {lab.phone || '-'}</div>
                                    </td>
                                    <td className="fw-bold text-danger">
                                        {Number(lab.currentBalance || 0).toLocaleString()} ج.م
                                    </td>
                                    <td><Badge bg="success">نشط</Badge></td>
                                    <td>
                                        <Button variant="light" size="sm" className="text-primary" onClick={() => handleOpenModal(lab)}>
                                            <Edit size={16} />
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                            {labs.length === 0 && !loading && (
                                <tr>
                                    <td colSpan="6" className="text-center py-5 text-muted">لا يوجد معامل مسجلة حالياً</td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </Card.Body>
            </Card>

            <Modal show={showModal} onHide={() => setShowModal(false)} centered dir="rtl">
                <Modal.Header closeButton>
                    <Modal.Title>{editing ? 'تعديل معمل' : 'إضافة معمل جديد'}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Form>
                        <Row>
                            <Col md={12}>
                                <Form.Group className="mb-3">
                                    <Form.Label>اسم المعمل</Form.Label>
                                    <Form.Control
                                        type="text"
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="مثال: معمل الأمل للبصريات"
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>المسؤول</Form.Label>
                                    <Form.Control
                                        type="text"
                                        value={formData.contactPerson}
                                        onChange={e => setFormData({ ...formData, contactPerson: e.target.value })}
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>رقم التليفون / الواتساب</Form.Label>
                                    <Form.Control
                                        type="tel"
                                        value={formData.phone}
                                        onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={12}>
                                <Form.Group className="mb-3">
                                    <Form.Label>العنوان</Form.Label>
                                    <Form.Control
                                        type="text"
                                        value={formData.address}
                                        onChange={e => setFormData({ ...formData, address: e.target.value })}
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={12}>
                                <Form.Check
                                    type="switch"
                                    id="default-lab-switch"
                                    label="تعيين كمعمل افتراضي للأفرع"
                                    checked={formData.isDefault}
                                    onChange={e => setFormData({ ...formData, isDefault: e.target.checked })}
                                />
                            </Col>
                        </Row>
                    </Form>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowModal(false)}>إلغاء</Button>
                    <Button variant="primary" onClick={handleSave}>حفظ البيانات</Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default LabManagement;
