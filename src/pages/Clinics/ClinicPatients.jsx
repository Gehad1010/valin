import React, { useState, useEffect } from 'react';
import { Container, Card, Table, Button, Badge, Modal, Form, Row, Col, InputGroup } from 'react-bootstrap';
import { collection, query, where, getDocs, doc, setDoc, updateDoc, serverTimestamp, orderBy } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Users, Plus, Search, FileText, Activity, Clock, Phone, Edit, ArrowLeft } from 'lucide-react';
import { toast } from 'react-toastify';
import { MEDICAL_CONDITIONS } from '../../constants/medicalConditions';

const ClinicPatients = () => {
    const { userProfile, currentUser } = useAuth();
    const navigate = useNavigate();
    const [patients, setPatients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    // Modal States
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        birthDate: '',
        age: '',
        gender: 'male',
        address: '',
        medicalHistory: [],
        medicalNotes: {
            allergies: '',
            pastSurgeries: '',
            notes: ''
        }
    });

    useEffect(() => {
        if (userProfile?.clinicId) {
            fetchPatients();
        }
    }, [userProfile?.clinicId]);

    const fetchPatients = async () => {
        setLoading(true);
        try {
            const q = query(
                collection(db, 'clinic_patients'),
                where('clinicId', '==', userProfile.clinicId),
                orderBy('updatedAt', 'desc')
            );
            const snap = await getDocs(q);
            setPatients(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (error) {
            console.error("Error fetching patients:", error);
            // Ignore index errors as we will build index later
            if (error.code === 'failed-precondition') {
                toast.info("جاري بناء فهارس البحث... الرجاء المحاولة بعد قليل.");
            } else {
                toast.error("فشل تحميل قائمة المرضى");
            }
        }
        setLoading(false);
    };

    const handleOpenModal = (patient = null) => {
        if (patient) {
            setEditing(patient);
            setFormData({
                name: patient.name || '',
                phone: patient.phone || '',
                birthDate: patient.birthDate || '',
                age: patient.age || '',
                gender: patient.gender || 'male',
                address: patient.address || '',
                medicalHistory: Array.isArray(patient.medicalHistory) ? patient.medicalHistory : [],
                medicalNotes: patient.medicalNotes || {
                    allergies: patient.medicalHistory?.allergies || '',
                    pastSurgeries: patient.medicalHistory?.pastSurgeries || '',
                    notes: patient.medicalHistory?.notes || ''
                }
            });
        } else {
            setEditing(null);
            setFormData({
                name: '', phone: '', birthDate: '', age: '', gender: 'male', address: '',
                medicalHistory: [],
                medicalNotes: { allergies: '', pastSurgeries: '', notes: '' }
            });
        }
        setShowModal(true);
    };

    const handleConditionToggle = (conditionId) => {
        setFormData(prev => ({
            ...prev,
            medicalHistory: prev.medicalHistory.includes(conditionId)
                ? prev.medicalHistory.filter(id => id !== conditionId)
                : [...prev.medicalHistory, conditionId]
        }));
    };

    const handleSave = async () => {
        if (!formData.name || !formData.phone) {
            toast.error('الاسم ورقم الهاتف بيانات مطلوبة');
            return;
        }

        setSubmitting(true);
        try {
            const patientData = {
                clinicId: userProfile.clinicId,
                name: formData.name,
                phone: formData.phone,
                birthDate: formData.birthDate || null,
                age: Number(formData.age) || null,
                gender: formData.gender,
                address: formData.address,
                medicalHistory: formData.medicalHistory,
                medicalNotes: formData.medicalNotes,
                updatedAt: serverTimestamp(),
            };

            if (editing) {
                await updateDoc(doc(db, 'clinic_patients', editing.id), patientData);
                toast.success('تم تحديث بيانات المريض بنجاح');
            } else {
                const newRef = doc(collection(db, 'clinic_patients'));
                await setDoc(newRef, {
                    ...patientData,
                    createdAt: serverTimestamp(),
                    createdBy: currentUser.uid,
                    lastVisitDate: null,
                    totalVisits: 0
                });
                toast.success('تم إضافة مريض جديد بنجاح');
            }
            setShowModal(false);
            fetchPatients();
        } catch (error) {
            console.error("Error saving patient:", error);
            toast.error("حدث خطأ أثناء الحفظ");
        }
        setSubmitting(false);
    };

    const filteredPatients = patients.filter(p =>
        p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.phone?.includes(searchTerm)
    );

    return (
        <Container fluid className="p-4" dir="rtl">
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
                <h3 className="mb-0 text-primary">
                    <Users className="me-2" size={24} />
                    سجل المرضى (EMR)
                </h3>

                <div className="d-flex gap-2">
                    <InputGroup style={{ maxWidth: 300 }}>
                        <InputGroup.Text className="bg-white border-end-0">
                            <Search size={18} className="text-muted" />
                        </InputGroup.Text>
                        <Form.Control
                            placeholder="بحث بالاسم أو الهاتف..."
                            className="border-start-0 ps-0"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </InputGroup>
                    <Button onClick={() => handleOpenModal()} className="d-flex align-items-center">
                        <Plus size={18} className="me-2" />
                        مريض جديد
                    </Button>
                </div>
            </div>

            <Card className="shadow-sm border-0">
                <Card.Body className="p-0">
                    <Table hover responsive className="mb-0 align-middle">
                        <thead className="table-light">
                            <tr>
                                <th>اسم المريض / رقم الملف</th>
                                <th>بيانات الاتصال</th>
                                <th>تاريخ آخر زيارة</th>
                                <th>تاريخ طبي هام</th>
                                <th>إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="5" className="text-center py-5">جاري التحميل...</td></tr>
                            ) : filteredPatients.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="text-center py-5 text-muted">
                                        <Users size={48} className="mb-3 opacity-50" />
                                        <h5>لم يتم العثور على مرضى</h5>
                                        <p>أضف مريض جديد للبدء في تدوين الكشوفات</p>
                                    </td>
                                </tr>
                            ) : (
                                filteredPatients.map(patient => (
                                    <tr key={patient.id}>
                                        <td>
                                            <div className="fw-bold">{patient.name}</div>
                                            <div className="small text-muted d-flex align-items-center">
                                                <FileText size={12} className="me-1" />
                                                ملف: {patient.id.slice(-6).toUpperCase()}
                                                <span className="ms-2">العمر: {patient.age || '-'}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="d-flex align-items-center text-muted">
                                                <Phone size={14} className="me-2" />
                                                <span dir="ltr">{patient.phone}</span>
                                            </div>
                                        </td>
                                        <td>
                                            {patient.lastVisitDate ? (
                                                <div className="small text-muted d-flex align-items-center">
                                                    <Clock size={14} className="me-1" />
                                                    {patient.lastVisitDate?.toDate?.()?.toLocaleDateString('ar-EG') || '-'}
                                                </div>
                                            ) : (
                                                <Badge bg="light" text="dark">لم يزر العيادة بعد</Badge>
                                            )}
                                        </td>
                                        <td>
                                            <div className="d-flex gap-1 flex-wrap" style={{ maxWidth: '250px' }}>
                                                {Array.isArray(patient.medicalHistory) && patient.medicalHistory.map(condId => {
                                                    const cond = MEDICAL_CONDITIONS.find(c => c.id === condId);
                                                    return cond ? (
                                                        <Badge bg="light" text="dark" className="border" key={condId}>
                                                            <span className="me-1">{cond.icon}</span>
                                                            {cond.label}
                                                        </Badge>
                                                    ) : null;
                                                })}
                                                {(!Array.isArray(patient.medicalHistory) || patient.medicalHistory.length === 0) && (
                                                    <span className="small text-muted">-</span>
                                                )}
                                            </div>
                                        </td>
                                        <td>
                                            <Button variant="light" size="sm" className="text-primary hover-bg-primary-subtle" onClick={() => handleOpenModal(patient)}>
                                                <Edit size={16} />
                                            </Button>
                                            <Button
                                                variant="outline-primary"
                                                size="sm"
                                                className="ms-2"
                                                onClick={() => navigate(`/clinic/patients/${patient.id}`)}
                                            >
                                                الملف الطبي
                                                <ArrowLeft size={16} className="ms-1" />
                                            </Button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </Table>
                </Card.Body>
            </Card>

            {/* Add / Edit Patient Modal */}
            <Modal show={showModal} onHide={() => setShowModal(false)} size="lg" centered dir="rtl">
                <Modal.Header closeButton>
                    <Modal.Title>{editing ? 'تعديل بيانات المريض' : 'تسجيل مريض جديد'}</Modal.Title>
                </Modal.Header>
                <Modal.Body className="bg-light">
                    <Form>
                        <Card className="border-0 shadow-sm mb-3">
                            <Card.Body>
                                <h6 className="text-primary mb-3"><Users size={16} className="me-2" />البيانات الأساسية</h6>
                                <Row className="g-3">
                                    <Col md={6}>
                                        <Form.Group>
                                            <Form.Label>الاسم الرباعي <span className="text-danger">*</span></Form.Label>
                                            <Form.Control type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} autoFocus />
                                        </Form.Group>
                                    </Col>
                                    <Col md={6}>
                                        <Form.Group>
                                            <Form.Label>رقم الجوال <span className="text-danger">*</span></Form.Label>
                                            <Form.Control type="text" dir="ltr" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} />
                                        </Form.Group>
                                    </Col>
                                    <Col md={3}>
                                        <Form.Group>
                                            <Form.Label>تاريخ الميلاد</Form.Label>
                                            <Form.Control
                                                type="date"
                                                value={formData.birthDate || ''}
                                                onChange={e => {
                                                    const bDate = e.target.value;
                                                    let calcAge = formData.age;
                                                    if (bDate) {
                                                        const diff = Date.now() - new Date(bDate).getTime();
                                                        calcAge = Math.abs(new Date(diff).getUTCFullYear() - 1970);
                                                    }
                                                    setFormData({ ...formData, birthDate: bDate, age: calcAge });
                                                }}
                                            />
                                        </Form.Group>
                                    </Col>
                                    <Col md={3}>
                                        <Form.Group>
                                            <Form.Label>العمر</Form.Label>
                                            <Form.Control type="number" value={formData.age || ''} onChange={e => setFormData({ ...formData, age: e.target.value })} />
                                        </Form.Group>
                                    </Col>
                                    <Col md={4}>
                                        <Form.Group>
                                            <Form.Label>النوع</Form.Label>
                                            <Form.Select value={formData.gender} onChange={e => setFormData({ ...formData, gender: e.target.value })}>
                                                <option value="male">ذكر</option>
                                                <option value="female">أنثى</option>
                                            </Form.Select>
                                        </Form.Group>
                                    </Col>
                                    <Col md={4}>
                                        <Form.Group>
                                            <Form.Label>العنوان</Form.Label>
                                            <Form.Control type="text" value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} />
                                        </Form.Group>
                                    </Col>
                                </Row>
                            </Card.Body>
                        </Card>

                        <Card className="border-0 shadow-sm">
                            <Card.Body>
                                <h6 className="text-danger mb-3"><Activity size={16} className="me-2" />التاريخ الطبي (General History)</h6>

                                <div className="medical-grid mb-4" style={{ maxHeight: '250px', overflowY: 'auto', paddingRight: '5px', paddingLeft: '5px' }}>
                                    <Row className="g-2">
                                        {MEDICAL_CONDITIONS.map((condition) => (
                                            <Col xs={6} md={4} key={condition.id}>
                                                <div
                                                    className={`p-2 rounded border d-flex align-items-center justify-content-between ${formData.medicalHistory.includes(condition.id) ? 'bg-primary text-white border-primary' : 'bg-white'}`}
                                                    onClick={() => handleConditionToggle(condition.id)}
                                                    style={{ cursor: 'pointer', transition: 'all 0.2s', fontSize: '13px' }}
                                                >
                                                    <div className="d-flex align-items-center">
                                                        <span className="me-2">{condition.icon}</span>
                                                        <span className="fw-bold">{condition.label}</span>
                                                    </div>
                                                    <Form.Check
                                                        type="checkbox"
                                                        checked={formData.medicalHistory.includes(condition.id)}
                                                        onChange={() => { }}
                                                        className="mb-0"
                                                    />
                                                </div>
                                            </Col>
                                        ))}
                                    </Row>
                                </div>

                                <Row className="g-3">
                                    <Col md={6}>
                                        <Form.Group>
                                            <Form.Label>حساسية لعقاقير معينة؟</Form.Label>
                                            <Form.Control as="textarea" rows={2} placeholder="مثال: البنسلين..." value={formData.medicalNotes.allergies} onChange={e => setFormData(s => ({ ...s, medicalNotes: { ...s.medicalNotes, allergies: e.target.value } }))} />
                                        </Form.Group>
                                    </Col>
                                    <Col md={6}>
                                        <Form.Group>
                                            <Form.Label>عمليات جراحية سابقة</Form.Label>
                                            <Form.Control as="textarea" rows={2} placeholder="مثال: مياه بيضاء 2021..." value={formData.medicalNotes.pastSurgeries} onChange={e => setFormData(s => ({ ...s, medicalNotes: { ...s.medicalNotes, pastSurgeries: e.target.value } }))} />
                                        </Form.Group>
                                    </Col>
                                    <Col md={12}>
                                        <Form.Group>
                                            <Form.Label>ملاحظات إضافية (أخرى)</Form.Label>
                                            <Form.Control as="textarea" rows={2} value={formData.medicalNotes.notes} onChange={e => setFormData(s => ({ ...s, medicalNotes: { ...s.medicalNotes, notes: e.target.value } }))} />
                                        </Form.Group>
                                    </Col>
                                </Row>
                            </Card.Body>
                        </Card>

                    </Form>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowModal(false)}>إلغاء</Button>
                    <Button variant="primary" onClick={handleSave} disabled={submitting}>
                        {submitting ? 'جاري الحفظ...' : 'حفظ بيانات المريض'}
                    </Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default ClinicPatients;
