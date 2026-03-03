import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container, Card, Row, Col, Badge, Button, Tabs, Tab, Table, Modal, Form } from 'react-bootstrap';
import { collection, doc, getDoc, getDocs, query, where, orderBy, addDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { ArrowRight, User, Phone, Activity, FileText, Plus, Eye, Calendar, Save, Send, Edit } from 'lucide-react';
import { toast } from 'react-toastify';
import { Formik } from 'formik';
import { MEDICAL_CONDITIONS } from '../../constants/medicalConditions';
import PrescriptionForm from '../../components/Sales/PrescriptionForm';
import MedicalHistoryModal from '../../components/Sales/MedicalHistoryModal';

const ClinicPatientDetails = () => {
    const { id: patientId } = useParams();
    const navigate = useNavigate();
    const { userProfile, currentUser } = useAuth();

    const [patient, setPatient] = useState(null);
    const [exams, setExams] = useState([]);
    const [loading, setLoading] = useState(true);

    // Exam Modal State
    const [showExamModal, setShowExamModal] = useState(false);

    // Prizma Link State
    const [showReferralModal, setShowReferralModal] = useState(false);
    const [referralPin, setReferralPin] = useState('');
    const [creatingReferral, setCreatingReferral] = useState(false);

    // Medical History Modal
    const [showMedicalHistoryModal, setShowMedicalHistoryModal] = useState(false);

    // Edit Patient State
    const [showEditModal, setShowEditModal] = useState(false);
    const [updatingPatient, setUpdatingPatient] = useState(false);

    useEffect(() => {
        if (patientId && userProfile?.clinicId) {
            fetchPatientDetails();
        }
    }, [patientId, userProfile?.clinicId]);

    const fetchPatientDetails = async () => {
        setLoading(true);
        try {
            // Fetch Patient Profile
            const pDoc = await getDoc(doc(db, 'clinic_patients', patientId));
            if (pDoc.exists()) {
                const data = pDoc.data();
                if (data.clinicId !== userProfile.clinicId && userProfile.role !== 'super_admin') {
                    toast.error("ليس لديك صلاحية لعرض هذا الملف");
                    navigate('/clinic/patients');
                    return;
                }
                setPatient({ id: pDoc.id, ...data });

                // Fetch Previous Exams
                const examsQuery = query(
                    collection(db, 'clinic_exams'),
                    where('patientId', '==', patientId),
                    where('clinicId', '==', data.clinicId)
                );
                const examsSnap = await getDocs(examsQuery);
                const fetchedExams = examsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

                // Sort locally to avoid Firestore pending serverTimestamp cache errors & composite index requirements
                fetchedExams.sort((a, b) => {
                    const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : Date.now();
                    const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : Date.now();
                    return timeB - timeA;
                });

                setExams(fetchedExams);
            } else {
                toast.error("المريض غير موجود");
                navigate('/clinic/patients');
            }
        } catch (error) {
            console.error("Error fetching patient:", error);
            if (error.code === 'failed-precondition') {
                toast.info("جاري بناء فهارس البحث... الرجاء المحاولة بعد قليل.");
            } else {
                toast.error("فشل تحميل بيانات المريض");
            }
        }
        setLoading(false);
    };

    const handleCreateReferral = async (exam) => {
        setCreatingReferral(true);
        try {
            // Generate a 6-digit random PIN
            const pin = Math.floor(100000 + Math.random() * 900000).toString();

            const newReferral = {
                clinicId: userProfile.clinicId,
                patientId: patientId,
                examId: exam.id,
                patientName: patient.name,
                patientPhone: patient.phone,
                dob: patient.birthDate || null,
                medicalHistory: patient.medicalHistory || [],
                prescription: exam.prescription,
                pin: pin,
                status: 'pending',
                createdAt: serverTimestamp(),
                doctorId: exam.doctorId,
                doctorName: exam.doctorName
            };

            await addDoc(collection(db, 'clinic_referrals'), newReferral);

            setReferralPin(pin);
            setShowReferralModal(true);
            toast.success("تم إرسال المقاس بنجاح لـ Prizma Link");
        } catch (error) {
            console.error("Error creating referral:", error);
            toast.error("حدث خطأ أثناء إرسال المقاس");
        }
        setCreatingReferral(false);
    };



    if (loading) return <Container className="p-5 text-center">جاري تحميل الملف الطبي...</Container>;
    if (!patient) return null;

    return (
        <Container fluid className="p-4" dir="rtl">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <div className="d-flex align-items-center">
                    <Button variant="link" className="text-decoration-none p-0 me-3 text-secondary" onClick={() => navigate('/clinic/patients')}>
                        <ArrowRight size={24} />
                    </Button>
                    <h3 className="mb-0 text-primary d-flex align-items-center">
                        <User className="me-2" size={24} />
                        الملف الطبي للمريض: <span className="text-dark ms-2">{patient.name}</span>
                    </h3>
                </div>
                <Button variant="primary" onClick={() => setShowExamModal(true)}>
                    <Eye size={18} className="me-2" />
                    تسجيل كشف جديد
                </Button>
            </div>

            <Row className="g-4">
                {/* Patient Summary Widget */}
                <Col md={4} lg={3}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-center mb-3 border-bottom pb-2">
                                <h6 className="text-muted mb-0">بطاقة المريض</h6>
                                <Button variant="link" size="sm" className="p-0 text-primary" onClick={() => setShowEditModal(true)}>
                                    <Edit size={16} />
                                </Button>
                            </div>

                            <div className="mb-3 d-flex align-items-center">
                                <FileText size={16} className="text-primary me-2" />
                                <span className="text-muted me-2">رقم الملف:</span>
                                <span className="fw-bold">{patient.id.slice(-6).toUpperCase()}</span>
                            </div>

                            <div className="mb-3 d-flex align-items-center">
                                <User size={16} className="text-primary me-2" />
                                <span className="text-muted me-2">العمر / النوع:</span>
                                <span className="fw-bold">{patient.age ? `${patient.age} سنة` : '-'} / {patient.gender === 'male' ? 'ذكر' : 'أنثى'}</span>
                            </div>

                            <div className="mb-4 d-flex align-items-center">
                                <Phone size={16} className="text-primary me-2" />
                                <span className="text-muted me-2">الجوال:</span>
                                <span className="fw-bold" dir="ltr">{patient.phone}</span>
                            </div>

                            <h6 className="text-danger mb-3 border-bottom pb-2 mt-4">
                                <Activity size={16} className="me-2" /> التاريخ الطبي
                            </h6>
                            <div className="d-flex flex-wrap gap-2 mb-3">
                                {Array.isArray(patient.medicalHistory) && patient.medicalHistory.length > 0 ? (
                                    patient.medicalHistory.map(condId => {
                                        const cond = MEDICAL_CONDITIONS.find(c => c.id === condId);
                                        return cond ? (
                                            <Badge bg="light" text="dark" className="border d-flex align-items-center p-2" key={condId}>
                                                <span className="me-1">{cond.icon}</span> {cond.label}
                                            </Badge>
                                        ) : null;
                                    })
                                ) : (
                                    <span className="text-muted small">لا توجد حالات مسجلة</span>
                                )}
                            </div>

                            {patient.medicalNotes?.allergies && (
                                <div className="mb-2">
                                    <strong className="small text-muted d-block">حساسية:</strong>
                                    <span className="small">{patient.medicalNotes.allergies}</span>
                                </div>
                            )}
                            {patient.medicalNotes?.pastSurgeries && (
                                <div className="mb-2">
                                    <strong className="small text-muted d-block">عمليات سابقة:</strong>
                                    <span className="small">{patient.medicalNotes.pastSurgeries}</span>
                                </div>
                            )}
                        </Card.Body>
                    </Card>
                </Col>

                {/* Exams History Area */}
                <Col md={8} lg={9}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Body className="p-0">
                            <Tabs defaultActiveKey="exams" className="border-bottom p-3 pb-0" id="patient-tabs">
                                <Tab eventKey="exams" title={<><Eye size={16} className="me-1" /> سجل الكشوفات (Visits)</>}>
                                    <div className="p-3">
                                        {exams.length === 0 ? (
                                            <div className="text-center py-5 text-muted">
                                                <Calendar size={48} className="mb-3 opacity-50" />
                                                <h5>لا يوجد سجل زيارات سابق</h5>
                                                <p>سيتم عرض أرشيف جميع كشوفات المريض هنا.</p>
                                            </div>
                                        ) : (
                                            exams.map((exam, index) => (
                                                <Card key={exam.id} className="mb-3 border-light shadow-sm">
                                                    <Card.Header className="bg-light d-flex justify-content-between align-items-center py-2">
                                                        <div className="fw-bold text-primary">
                                                            كشف رقم {exams.length - index}
                                                            <span className="text-muted ms-2 fw-normal fs-6">
                                                                د. {exam.doctorName}
                                                            </span>
                                                        </div>
                                                        <div className="text-muted small">
                                                            {exam.createdAt?.toDate?.()?.toLocaleString('ar-EG')}
                                                        </div>
                                                    </Card.Header>
                                                    <Card.Body>
                                                        {exam.complaint && (
                                                            <div className="mb-3">
                                                                <strong className="text-muted me-2">الشكوى:</strong>
                                                                <span>{exam.complaint}</span>
                                                            </div>
                                                        )}

                                                        {/* Simple Table for Prescription Display */}
                                                        {(exam.prescription?.OD?.sph || exam.prescription?.OS?.sph) && (
                                                            <div className="mb-3">
                                                                <div className="d-flex justify-content-between align-items-center mb-2">
                                                                    <strong className="text-primary">مقاسات النظر (Refraction)</strong>
                                                                    <Button
                                                                        variant="outline-primary"
                                                                        size="sm"
                                                                        className="d-flex align-items-center py-1 px-2"
                                                                        disabled={creatingReferral}
                                                                        onClick={() => handleCreateReferral(exam)}
                                                                    >
                                                                        <Send size={14} className="me-2" />
                                                                        {creatingReferral ? 'جاري الإرسال...' : 'إرسال المقاس (Prizma Link)'}
                                                                    </Button>
                                                                </div>
                                                                <Table size="sm" bordered hover className="text-center" style={{ maxWidth: '600px' }}>
                                                                    <thead className="table-light">
                                                                        <tr>
                                                                            <th>العين</th>
                                                                            <th>SPH</th>
                                                                            <th>CYL</th>
                                                                            <th>AXIS</th>
                                                                            <th>ADD</th>
                                                                            <th>VA</th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody>
                                                                        <tr>
                                                                            <td className="fw-bold text-danger">OD (يمنى)</td>
                                                                            <td dir="ltr">{exam.prescription.OD?.sph}</td>
                                                                            <td dir="ltr">{exam.prescription.OD?.cyl}</td>
                                                                            <td dir="ltr">{exam.prescription.OD?.axis}</td>
                                                                            <td dir="ltr">{exam.prescription.OD?.add}</td>
                                                                            <td dir="ltr" className="text-danger fw-bold">{exam.prescription.OD?.va}</td>
                                                                        </tr>
                                                                        <tr>
                                                                            <td className="fw-bold text-primary">OS (يسرى)</td>
                                                                            <td dir="ltr">{exam.prescription.OS?.sph}</td>
                                                                            <td dir="ltr">{exam.prescription.OS?.cyl}</td>
                                                                            <td dir="ltr">{exam.prescription.OS?.axis}</td>
                                                                            <td dir="ltr">{exam.prescription.OS?.add}</td>
                                                                            <td dir="ltr" className="text-primary fw-bold">{exam.prescription.OS?.va}</td>
                                                                        </tr>
                                                                    </tbody>
                                                                </Table>
                                                                {(exam.prescription.pdFar || exam.prescription.pdNear || exam.prescription.pd) && (
                                                                    <div className="small text-muted mt-2"><strong className="me-1">PD (Far/Near):</strong> {exam.prescription.pdFar || exam.prescription.pd || '---'} / {exam.prescription.pdNear || '---'} mm</div>
                                                                )}
                                                            </div>
                                                        )}

                                                        {exam.diagnoses?.length > 0 && (
                                                            <div className="mb-3">
                                                                <strong className="text-muted d-block mb-1">التشخيص (Diagnosis):</strong>
                                                                <div className="d-flex flex-wrap gap-1">
                                                                    {exam.diagnoses.map((diag, i) => (
                                                                        <Badge bg="secondary" key={i}>{diag}</Badge>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}

                                                        <Row className="mt-3 g-2">
                                                            <Col md={6}>
                                                                <div className="p-2 border rounded bg-light border-0">
                                                                    <strong className="text-muted d-block small">القطاع الأمامي (Anterior):</strong>
                                                                    <span className="small">{exam.segments?.anterior || 'Normal'}</span>
                                                                </div>
                                                            </Col>
                                                            <Col md={6}>
                                                                <div className="p-2 border rounded bg-light border-0">
                                                                    <strong className="text-muted d-block small">القطاع الخلفي (Posterior):</strong>
                                                                    <span className="small">{exam.segments?.posterior || 'Normal'}</span>
                                                                </div>
                                                            </Col>
                                                        </Row>

                                                        {(exam.plan || exam.notes) && (
                                                            <div className="mt-3 pt-3 border-top">
                                                                {exam.plan && <p className="mb-1"><strong className="text-muted me-2">خطة العلاج:</strong> {exam.plan}</p>}
                                                                {exam.notes && <p className="mb-1"><strong className="text-muted me-2">ملاحظات:</strong> {exam.notes}</p>}
                                                            </div>
                                                        )}
                                                    </Card.Body>
                                                </Card>
                                            ))
                                        )}
                                    </div>
                                </Tab>
                                <Tab eventKey="media" title={<><FileText size={16} className="me-1" /> المرفقات والصور</>}>
                                    <div className="p-5 text-center text-muted">
                                        <p>سيتم إضافة معرض الصور الطبية (Fundus / OCT) في التحديث القادم.</p>
                                    </div>
                                </Tab>
                            </Tabs>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* NEW EXAM MODAL */}
            <Formik
                initialValues={{
                    complaint: '', diagnoses: [],
                    prescription: { OD: { sph: '', cyl: '', axis: '', add: '', va: '' }, OS: { sph: '', cyl: '', axis: '', add: '', va: '' }, pdFar: '', pdNear: '' },
                    segments: { anterior: 'Normal', posterior: 'Normal' },
                    plan: '', notes: '',
                    birthDate: patient.birthDate || '',
                    age: patient.age || ''
                }}
                onSubmit={async (values, { setSubmitting, resetForm }) => {
                    try {
                        const newExam = {
                            clinicId: userProfile.clinicId,
                            patientId: patientId,
                            doctorId: currentUser.uid,
                            doctorName: userProfile.name || currentUser.displayName || 'Doctor',
                            ...values,
                            createdAt: serverTimestamp()
                        };

                        await addDoc(collection(db, 'clinic_exams'), newExam);

                        const patientUpdate = {
                            lastVisitDate: serverTimestamp(),
                            totalVisits: (patient.totalVisits || 0) + 1
                        };

                        // Update birthDate/age if provided/changed
                        if (values.birthDate) {
                            patientUpdate.birthDate = values.birthDate;
                            patientUpdate.age = values.age;
                        }

                        await updateDoc(doc(db, 'clinic_patients', patientId), patientUpdate);

                        toast.success("تم تسجيل الكشف الطبي بنجاح");
                        setShowExamModal(false);
                        resetForm();
                        fetchPatientDetails();
                    } catch (error) {
                        console.error("Error saving exam:", error);
                        toast.error("حدث خطأ أثناء حفظ الكشف");
                    }
                    setSubmitting(false);
                }}
            >
                {({ values, setFieldValue, isSubmitting, handleSubmit, resetForm }) => (
                    <Modal show={showExamModal} onHide={() => { setShowExamModal(false); resetForm(); }} size="xl" centered dir="rtl">
                        <Modal.Header closeButton className="bg-light">
                            <Modal.Title className="text-primary d-flex align-items-center">
                                <Eye size={20} className="me-2" />
                                تسجيل كشف سريري جديد
                            </Modal.Title>
                        </Modal.Header>
                        <Modal.Body className="p-4">
                            <Row className="g-4">
                                {/* Right Column: Refraction */}
                                <Col xl={8} lg={12}>
                                    <PrescriptionForm includeVA={true} />

                                    <Row className="g-3 mt-1">
                                        <Col md={6}>
                                            <Form.Group>
                                                <Form.Label className="fw-bold text-muted">القطاع الأمامي (Anterior Segment)</Form.Label>
                                                <Form.Control as="textarea" rows={3} placeholder="Normal cornea, AC deep/quiet, Lens clear..." value={values.segments.anterior} onChange={e => setFieldValue('segments.anterior', e.target.value)} />
                                            </Form.Group>
                                        </Col>
                                        <Col md={6}>
                                            <Form.Group>
                                                <Form.Label className="fw-bold text-muted">القطاع الخلفي (Posterior Segment / Fundus)</Form.Label>
                                                <Form.Control as="textarea" rows={3} placeholder="CDR 0.3, Macula flat/healthy..." value={values.segments.posterior} onChange={e => setFieldValue('segments.posterior', e.target.value)} />
                                            </Form.Group>
                                        </Col>
                                    </Row>
                                </Col>

                                {/* Left Column: Complaint & Diagnosis */}
                                <Col xl={4} lg={12}>
                                    <Row className="mb-4">
                                        <Col md={6}>
                                            <Form.Group>
                                                <Form.Label className="fw-bold text-dark">تاريخ الميلاد</Form.Label>
                                                <Form.Control
                                                    type="date"
                                                    value={values.birthDate}
                                                    onChange={e => {
                                                        const bDate = e.target.value;
                                                        let calcAge = values.age;
                                                        if (bDate) {
                                                            const diff = Date.now() - new Date(bDate).getTime();
                                                            calcAge = Math.abs(new Date(diff).getUTCFullYear() - 1970);
                                                        }
                                                        setFieldValue('birthDate', bDate);
                                                        setFieldValue('age', calcAge);
                                                    }}
                                                />
                                            </Form.Group>
                                        </Col>
                                        <Col md={6}>
                                            <Form.Group>
                                                <Form.Label className="fw-bold text-dark">العمر</Form.Label>
                                                <Form.Control
                                                    type="number"
                                                    value={values.age}
                                                    onChange={e => setFieldValue('age', e.target.value)}
                                                />
                                            </Form.Group>
                                        </Col>
                                    </Row>

                                    <div className="mb-4 d-flex justify-content-between align-items-center bg-light p-2 rounded border">
                                        <span className="fw-bold text-danger d-flex align-items-center">
                                            <Activity size={18} className="me-2" /> الحالة المرضية للعميل
                                        </span>
                                        <Button
                                            variant="outline-danger"
                                            size="sm"
                                            onClick={() => setShowMedicalHistoryModal(true)}
                                            className="d-flex align-items-center"
                                        >
                                            <Edit size={14} className="me-1" /> إضافة / تعديل الحالات
                                        </Button>
                                    </div>

                                    <Form.Group className="mb-4">
                                        <Form.Label className="fw-bold text-dark">الشكوى الرئيسية (Chief Complaint)</Form.Label>
                                        <Form.Control as="textarea" rows={2} placeholder="مثال: زغللة في الرؤية البعيدة منذ اسبوعين..." value={values.complaint} onChange={e => setFieldValue('complaint', e.target.value)} />
                                    </Form.Group>

                                    <Form.Group className="mb-4">
                                        <Form.Label className="fw-bold text-dark">التشخيص (Diagnosis)</Form.Label>
                                        <Form.Control
                                            type="text"
                                            placeholder="اكتب التشخيص هنا (مثال: Myopia with Astigmatism)"
                                            value={values.diagnoses[0] || ''}
                                            onChange={e => setFieldValue('diagnoses', e.target.value ? [e.target.value] : [])}
                                        />
                                        <Form.Text className="text-muted">يمكنك كتابة التشخيص السريري الرئيسي هنا.</Form.Text>
                                    </Form.Group>

                                    <Form.Group className="mb-4">
                                        <Form.Label className="fw-bold text-dark">خطة العلاج (Treatment Plan)</Form.Label>
                                        <Form.Control as="textarea" rows={3} placeholder="وصفة نظارة طبية + قطرات ترطيب..." value={values.plan} onChange={e => setFieldValue('plan', e.target.value)} />
                                    </Form.Group>

                                    <Form.Group>
                                        <Form.Label className="fw-bold text-dark">ملاحظات سريرية أخرى</Form.Label>
                                        <Form.Control as="textarea" rows={2} value={values.notes} onChange={e => setFieldValue('notes', e.target.value)} />
                                    </Form.Group>
                                </Col>
                            </Row>
                        </Modal.Body>
                        <Modal.Footer className="bg-light">
                            <Button variant="secondary" onClick={() => { setShowExamModal(false); resetForm(); }}>إلغاء</Button>
                            <Button variant="primary" onClick={handleSubmit} disabled={isSubmitting}>
                                <Save size={18} className="me-2" />
                                {isSubmitting ? 'جاري الحفظ...' : 'حفظ الكشف الطبي'}
                            </Button>
                        </Modal.Footer>
                    </Modal>
                )}
            </Formik>

            {/* EDIT PATIENT MODAL */}
            <Modal show={showEditModal} onHide={() => setShowEditModal(false)} size="lg" centered dir="rtl">
                <Modal.Header closeButton className="bg-light">
                    <Modal.Title className="text-primary d-flex align-items-center">
                        <Edit size={20} className="me-2" />
                        تعديل بيانات المريض
                    </Modal.Title>
                </Modal.Header>
                <Formik
                    initialValues={{
                        name: patient.name || '',
                        phone: patient.phone || '',
                        gender: patient.gender || 'male',
                        birthDate: patient.birthDate || '',
                        age: patient.age || '',
                        medicalHistory: Array.isArray(patient.medicalHistory) ? patient.medicalHistory : [],
                        medicalNotes: {
                            allergies: patient.medicalNotes?.allergies || '',
                            pastSurgeries: patient.medicalNotes?.pastSurgeries || '',
                            notes: patient.medicalNotes?.notes || ''
                        }
                    }}
                    onSubmit={async (values) => {
                        setUpdatingPatient(true);
                        try {
                            await updateDoc(doc(db, 'clinic_patients', patientId), values);
                            toast.success("تم تحديث بيانات المريض بنجاح");
                            setShowEditModal(false);
                            fetchPatientDetails();
                        } catch (error) {
                            console.error("Error updating patient:", error);
                            toast.error("حدث خطأ أثناء التحديث");
                        }
                        setUpdatingPatient(false);
                    }}
                >
                    {({ values, setFieldValue, handleSubmit }) => (
                        <>
                            <Modal.Body className="p-4">
                                <Row className="g-3">
                                    <Col md={6}>
                                        <Form.Group>
                                            <Form.Label className="fw-bold">اسم المريض</Form.Label>
                                            <Form.Control value={values.name} onChange={e => setFieldValue('name', e.target.value)} />
                                        </Form.Group>
                                    </Col>
                                    <Col md={6}>
                                        <Form.Group>
                                            <Form.Label className="fw-bold">رقم الجوال</Form.Label>
                                            <Form.Control value={values.phone} onChange={e => setFieldValue('phone', e.target.value)} />
                                        </Form.Group>
                                    </Col>
                                    <Col md={4}>
                                        <Form.Group>
                                            <Form.Label className="fw-bold">تاريخ الميلاد</Form.Label>
                                            <Form.Control
                                                type="date"
                                                value={values.birthDate}
                                                onChange={e => {
                                                    const bDate = e.target.value;
                                                    let calcAge = values.age;
                                                    if (bDate) {
                                                        const diff = Date.now() - new Date(bDate).getTime();
                                                        calcAge = Math.abs(new Date(diff).getUTCFullYear() - 1970);
                                                    }
                                                    setFieldValue('birthDate', bDate);
                                                    setFieldValue('age', calcAge);
                                                }}
                                            />
                                        </Form.Group>
                                    </Col>
                                    <Col md={4}>
                                        <Form.Group>
                                            <Form.Label className="fw-bold">العمر</Form.Label>
                                            <Form.Control type="number" value={values.age} onChange={e => setFieldValue('age', e.target.value)} />
                                        </Form.Group>
                                    </Col>
                                    <Col md={4}>
                                        <Form.Group>
                                            <Form.Label className="fw-bold">النوع</Form.Label>
                                            <Form.Select value={values.gender} onChange={e => setFieldValue('gender', e.target.value)}>
                                                <option value="male">ذكر</option>
                                                <option value="female">أنثى</option>
                                            </Form.Select>
                                        </Form.Group>
                                    </Col>
                                </Row>

                                <hr className="my-4" />
                                <h6 className="text-danger mb-3 d-flex align-items-center">
                                    <Activity size={18} className="me-2" />
                                    التاريخ الطبي والأمراض المزمنة
                                </h6>

                                <div className="medical-grid mb-4" style={{ maxHeight: '180px', overflowY: 'auto', paddingRight: '5px' }}>
                                    <Row className="g-2">
                                        {MEDICAL_CONDITIONS.map((condition) => (
                                            <Col xs={6} md={4} key={condition.id}>
                                                <div
                                                    className={`p-2 rounded border d-flex align-items-center justify-content-between ${values.medicalHistory.includes(condition.id) ? 'bg-primary text-white border-primary' : 'bg-white'}`}
                                                    onClick={() => {
                                                        const current = values.medicalHistory;
                                                        const updated = current.includes(condition.id)
                                                            ? current.filter(id => id !== condition.id)
                                                            : [...current, condition.id];
                                                        setFieldValue('medicalHistory', updated);
                                                    }}
                                                    style={{ cursor: 'pointer', transition: 'all 0.2s', fontSize: '13px' }}
                                                >
                                                    <div className="d-flex align-items-center">
                                                        <span className="me-2">{condition.icon}</span>
                                                        <span className="fw-bold">{condition.label}</span>
                                                    </div>
                                                    <Form.Check
                                                        type="checkbox"
                                                        checked={values.medicalHistory.includes(condition.id)}
                                                        onChange={() => { }}
                                                        className="mb-0"
                                                        readOnly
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
                                            <Form.Control as="textarea" rows={2} value={values.medicalNotes.allergies} onChange={e => setFieldValue('medicalNotes.allergies', e.target.value)} />
                                        </Form.Group>
                                    </Col>
                                    <Col md={6}>
                                        <Form.Group>
                                            <Form.Label>عمليات جراحية سابقة</Form.Label>
                                            <Form.Control as="textarea" rows={2} value={values.medicalNotes.pastSurgeries} onChange={e => setFieldValue('medicalNotes.pastSurgeries', e.target.value)} />
                                        </Form.Group>
                                    </Col>
                                </Row>
                            </Modal.Body>
                            <Modal.Footer className="bg-light">
                                <Button variant="secondary" onClick={() => setShowEditModal(false)}>إلغاء</Button>
                                <Button variant="primary" onClick={handleSubmit} disabled={updatingPatient}>
                                    <Save size={18} className="me-2" />
                                    {updatingPatient ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                                </Button>
                            </Modal.Footer>
                        </>
                    )}
                </Formik>
            </Modal>

            {/* Prizma Link PIN Modal */}
            <Modal show={showReferralModal} onHide={() => setShowReferralModal(false)} centered dir="rtl">
                <Modal.Header closeButton className="bg-primary text-white border-bottom-0">
                    <Modal.Title className="d-flex align-items-center">
                        <Send size={20} className="me-2" />
                        Prizma Link
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body className="text-center p-5">
                    <h5 className="text-muted mb-4">تم إرسال مقاس النظارة بنجاح. أرجو إعطاء هذا الكود السري للمريض لاستخدامه في المحل.</h5>
                    <div
                        className="bg-light border rounded text-primary fw-bold"
                        style={{ fontSize: '3rem', letterSpacing: '8px', padding: '20px' }}
                    >
                        {referralPin.substring(0, 3)}-{referralPin.substring(3, 6)}
                    </div>
                </Modal.Body>
                <Modal.Footer className="justify-content-center border-top-0">
                    <Button variant="outline-secondary" size="lg" onClick={() => setShowReferralModal(false)} className="w-50">
                        إغلاق
                    </Button>
                </Modal.Footer>
            </Modal>

            {/* Medical History Modal Integration */}
            <MedicalHistoryModal
                show={showMedicalHistoryModal}
                onHide={() => setShowMedicalHistoryModal(false)}
                customer={patient}
                disableDbSave={true}
                onUpdate={async (selectedConditions) => {
                    await updateDoc(doc(db, 'clinic_patients', patientId), {
                        medicalHistory: selectedConditions
                    });
                    setPatient(prev => ({ ...prev, medicalHistory: selectedConditions }));
                    fetchPatientDetails();
                }}
            />
        </Container >
    );
};

export default ClinicPatientDetails;
