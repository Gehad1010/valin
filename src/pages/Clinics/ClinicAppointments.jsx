import React, { useState, useEffect } from 'react';
import { Container, Card, Table, Button, Modal, Form, Badge, Row, Col, FloatingLabel } from 'react-bootstrap';
import { Calendar, Clock, Plus, Trash2, Edit, CheckCircle, UserPlus, FileText, ChevronRight, ChevronLeft, DollarSign, Activity, Undo2, MessageCircle, MapPin } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { appointmentService } from '../../services/appointmentService';
import { clinicStaffService } from '../../services/clinicStaffService';
import { toast } from 'react-toastify';

const ClinicAppointments = () => {
    const { userProfile } = useAuth();
    const navigate = useNavigate();
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

    const [doctors, setDoctors] = useState([]);
    const [selectedDoctorFilter, setSelectedDoctorFilter] = useState('');

    // Modal State
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [clinicSettings, setClinicSettings] = useState(null);
    const [formData, setFormData] = useState({
        patientName: '',
        patientPhone: '',
        birthDate: '',
        age: '',
        doctorId: '',
        doctorName: '',
        date: new Date().toISOString().split('T')[0],
        time: '',
        type: 'عادي',
        cost: 0,
        paymentStatus: 'unpaid',
        notes: ''
    });

    const [weeklySlots, setWeeklySlots] = useState([]);
    const [weekStartDate, setWeekStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [slotsLoading, setSlotsLoading] = useState(false);
    const [slotsError, setSlotsError] = useState(null);

    useEffect(() => {
        if (userProfile?.clinicId) {
            fetchDoctors();
            fetchClinicSettings();
        }
    }, [userProfile]);

    const fetchClinicSettings = async () => {
        try {
            const docRef = doc(db, 'clinics', userProfile.clinicId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                setClinicSettings(docSnap.data());
            }
        } catch (error) {
            console.error("Error fetching clinic settings", error);
        }
    };

    useEffect(() => {
        if (userProfile?.clinicId) {
            fetchAppointments();
        }
    }, [userProfile, selectedDate, selectedDoctorFilter]);

    useEffect(() => {
        if (showModal && formData.doctorId) {
            loadMultiDaySlots();
        } else {
            setWeeklySlots([]);
        }
    }, [formData.doctorId, weekStartDate, showModal]);

    const fetchDoctors = async () => {
        try {
            const docs = await clinicStaffService.getDoctorsByClinic(userProfile.clinicId);
            setDoctors(docs);
        } catch (error) {
            console.error("Error fetching doctors", error);
        }
    };

    const fetchAppointments = async () => {
        setLoading(true);
        try {
            const data = await appointmentService.getAppointments(
                userProfile.clinicId,
                selectedDate,
                selectedDoctorFilter || null
            );
            setAppointments(data);
        } catch (error) {
            toast.error('حدث خطأ في جلب المواعيد');
        }
        setLoading(false);
    };

    const loadMultiDaySlots = async () => {
        if (!formData.doctorId) return;
        setSlotsLoading(true);
        try {
            const selectedDoc = doctors.find(d => d.id === formData.doctorId);
            if (!selectedDoc || !selectedDoc.schedule) {
                setWeeklySlots([]);
                return;
            }

            // We want to fetch slots for 7 days starting from weekStartDate
            const slotsData = await appointmentService.getMultiDaySlots(userProfile.clinicId, formData.doctorId, weekStartDate, 7, selectedDoc.schedule);

            // If editing, ensure the appointment's own current time is shown as available and selected
            if (editingId) {
                const currentAppt = appointments.find(a => a.id === editingId);
                // In case the appointment doesn't exist in current fetch, we could fallback, but skipping for simplicity
                if (currentAppt && currentAppt.doctorId === formData.doctorId) {
                    const dayData = slotsData.find(d => d.date === currentAppt.date);
                    if (dayData) {
                        const currentSlot = dayData.slots.find(s => s.time === currentAppt.time);
                        if (currentSlot) currentSlot.isAvailable = true;
                    }
                }
            }

            setWeeklySlots(slotsData);
            setSlotsError(null);

            // Note: We don't forcefully clear formData.time here because the user might just be navigating weeks
            // but we can ensure time stays selected if it's still available in the new view.
        } catch (error) {
            setWeeklySlots([]);
            if (error.indexUrl) {
                setSlotsError(error.indexUrl);
                toast.error('حدث خطأ: يتطلب هذا الاستعلام إنشاء فهرس في قاعدة البيانات.');
            } else {
                setSlotsError('حدث خطأ في جلب الأوقات المتاحة.');
                toast.error('حدث خطأ في جلب الأوقات المتاحة.');
            }
        }
        setSlotsLoading(false);
    };

    const handleOpenModal = (appointment = null) => {
        const initialDate = appointment?.date || selectedDate;
        if (appointment) {
            setFormData({
                patientName: appointment.patientName || '',
                patientPhone: appointment.patientPhone || '',
                birthDate: appointment.birthDate || '',
                age: appointment.age || '',
                doctorId: appointment.doctorId || '',
                doctorName: appointment.doctorName || '',
                date: appointment.date || new Date().toISOString().split('T')[0],
                time: appointment.time || '',
                type: appointment.type || 'عادي',
                cost: appointment.cost || 0,
                paymentStatus: appointment.paymentStatus || 'unpaid',
                notes: appointment.notes || ''
            });
            setEditingId(appointment.id);
        } else {
            setFormData({
                patientName: '',
                patientPhone: '',
                birthDate: '',
                age: '',
                doctorId: selectedDoctorFilter || (doctors.length === 1 ? doctors[0].id : ''),
                doctorName: '',
                date: initialDate,
                time: '',
                type: 'عادي',
                cost: 0,
                paymentStatus: 'unpaid',
                notes: ''
            });
            setEditingId(null);
        }
        setWeekStartDate(initialDate);
        setShowModal(true);
    };

    const handleDoctorChange = (doctorId) => {
        const doc = doctors.find(d => d.id === doctorId);
        setFormData(prev => ({
            ...prev,
            doctorId: doctorId,
            doctorName: doc ? doc.name : '',
            time: '' // reset time when doctor changes
        }));
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!formData.time) {
            toast.warning('الرجاء اختيار وقت الموعد');
            return;
        }

        setSubmitting(true);
        try {
            // Ensure doctorName is set if array has 1 doctor and wasn't manually changed
            let dataToSave = { ...formData };
            if (dataToSave.doctorId && !dataToSave.doctorName) {
                const doc = doctors.find(d => d.id === dataToSave.doctorId);
                if (doc) dataToSave.doctorName = doc.name;
            }

            if (editingId) {
                await appointmentService.updateAppointment(editingId, dataToSave);
                toast.success('تم تحديث الموعد بنجاح');
            } else {
                await appointmentService.createAppointment(dataToSave, userProfile);
                toast.success('تم حجز الموعد بنجاح');
            }
            setShowModal(false);
            fetchAppointments();
        } catch (error) {
            toast.error('حدث خطأ أثناء الحفظ');
        }
        setSubmitting(false);
    };

    const handleStatusChange = async (id, newStatus) => {
        try {
            await appointmentService.updateStatus(id, newStatus);
            toast.success('تم تحديث حالة الموعد');
            fetchAppointments();
        } catch (error) {
            toast.error('حدث خطأ في تحديث الحالة');
        }
    };

    const handlePaymentToggle = async (appointment) => {
        const newStatus = appointment.paymentStatus === 'paid' ? 'unpaid' : 'paid';
        try {
            await appointmentService.updateAppointment(appointment.id, { paymentStatus: newStatus });
            toast.success(newStatus === 'paid' ? 'تم تأكيد الدفع' : 'تم إلغاء الدفع');
            fetchAppointments();
        } catch (error) {
            toast.error('حدث خطأ في تحديث حالة الدفع');
        }
    };

    const handleWhatsApp = (app) => {
        // Basic phone formatting (ensure it's string, strip spaces)
        let phone = String(app.patientPhone).replace(/\s/g, '');
        // If it looks like a local Egyptian number (01...), prepend country code
        if (phone.startsWith('01') && phone.length === 11) {
            phone = '2' + phone;
        }

        const dateStr = new Date(app.date).toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

        let message = `مرحباً بك ${app.patientName}،\n\n`;
        message += `نود إعلامك بتفاصيل موعدك في عيادتنا:\n`;
        message += `🔹 الطبيب: د. ${app.doctorName || '-'}\n`;
        message += `🔹 التاريخ: ${dateStr}\n`;
        message += `🔹 الوقت: ${app.time}\n\n`;

        if (clinicSettings) {
            if (clinicSettings.name) message += `🔹 العيادة: ${clinicSettings.name}\n`;
            if (clinicSettings.address) message += `🔹 العنوان: ${clinicSettings.address}\n`;
            if (clinicSettings.mapLink) message += `🔹 خريطة الموقع: ${clinicSettings.mapLink}\n`;
            if (clinicSettings.phone) message += `🔹 هاتف التواصل: ${clinicSettings.phone}\n`;
        }

        message += `\nمع تمنياتنا لك بدوام الصحة والعافية.`;

        const encodedMessage = encodeURIComponent(message);
        const url = `https://wa.me/${phone}?text=${encodedMessage}`;
        window.open(url, '_blank');
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'scheduled': return <Badge bg="primary">مجدول</Badge>;
            case 'arrived': return <Badge bg="info" text="dark">في الانتظار (وصل)</Badge>;
            case 'completed': return <Badge bg="success">مكتمل</Badge>;
            case 'cancelled': return <Badge bg="danger">ملغى</Badge>;
            case 'no_show': return <Badge bg="warning" text="dark">لم يحضر</Badge>;
            default: return <Badge bg="secondary">{status}</Badge>;
        }
    };

    const getTypeBadge = (type) => {
        switch (type) {
            case 'عادي': return <Badge bg="light" text="dark" className="border">عادي</Badge>;
            case 'مستعجل': return <Badge bg="danger">مستعجل</Badge>;
            case 'استشارة': return <Badge bg="secondary">استشارة</Badge>;
            case 'متابعة مجانية': return <Badge bg="success">متابعة مجانية</Badge>;
            default: return <Badge bg="light" text="dark" className="border">{type}</Badge>;
        }
    };

    return (
        <Container fluid className="py-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h4 className="mb-0 d-flex align-items-center">
                    <Calendar className="me-2 text-primary" size={24} />
                    المواعيد الذكية
                </h4>
            </div>

            <Row className="mb-4">
                <Col md={4}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Body>
                            <Form.Group>
                                <Form.Label className="fw-bold text-muted small"><Calendar size={14} className="me-1" />تاريخ العرض</Form.Label>
                                <Form.Control
                                    type="date"
                                    value={selectedDate}
                                    onChange={(e) => setSelectedDate(e.target.value)}
                                />
                            </Form.Group>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={4} className="mt-3 mt-md-0">
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Body>
                            <Form.Group>
                                <Form.Label className="fw-bold text-muted small"><UserPlus size={14} className="me-1" />تصفية بالطبيب</Form.Label>
                                <Form.Select
                                    value={selectedDoctorFilter}
                                    onChange={(e) => setSelectedDoctorFilter(e.target.value)}
                                >
                                    <option value="">جميع الأطباء بالعيادة</option>
                                    {doctors.map(doc => (
                                        <option key={doc.id} value={doc.id}>د. {doc.name}</option>
                                    ))}
                                </Form.Select>
                            </Form.Group>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={4} className="d-flex align-items-center justify-content-md-end mt-4 mt-md-0">
                    <Button variant="primary" onClick={() => handleOpenModal()} className="shadow-sm py-2 px-4 w-100 w-md-auto fw-bold" disabled={doctors.length === 0}>
                        <Plus size={18} className="me-1" /> حجز موعد لـ مريض
                    </Button>
                </Col>
            </Row>

            {doctors.length === 0 && !loading && (
                <div className="alert alert-warning border-0 shadow-sm mb-4">
                    <i className="bi bi-exclamation-triangle me-2"></i>
                    <strong>تنبيه:</strong> لم تقم بإضافة أي أطباء للعيادة بعد. يجب إضافة طبيب بجدول عمل أولاً من شاشة (الأطباء والموظفين) لتتمكن من حجز مواعيد.
                </div>
            )}

            <Card className="shadow-sm border-0">
                <Card.Header className="bg-white border-bottom py-3">
                    <h6 className="mb-0 fw-bold text-primary">
                        جدول يوم {new Date(selectedDate).toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                    </h6>
                </Card.Header>
                <Card.Body className="p-0">
                    {loading ? (
                        <div className="text-center py-5">
                            <div className="spinner-border text-primary" role="status">
                                <span className="visually-hidden">جاري التحميل...</span>
                            </div>
                        </div>
                    ) : appointments.length === 0 ? (
                        <div className="text-center py-5 text-muted">
                            <Calendar size={48} className="mb-3 opacity-25 text-primary" />
                            <h5>لا توجد مواعيد محجوزة</h5>
                            <p>لم يتم تسجيل أي حجوزات في هذا اليوم {selectedDoctorFilter ? 'لهذا الطبيب' : 'في العيادة'}.</p>
                        </div>
                    ) : (
                        <Table responsive hover className="mb-0 align-middle">
                            <thead className="bg-light">
                                <tr>
                                    <th className="px-4">الوقت</th>
                                    <th>الطبيب</th>
                                    <th>اسم المريض</th>
                                    <th>رقم الهاتف</th>
                                    <th>النوع والقيمة</th>
                                    <th>الحالة</th>
                                    <th>الدفع</th>
                                    <th className="text-end px-4">إجراءات</th>
                                </tr>
                            </thead>
                            <tbody>
                                {appointments.map(app => (
                                    <tr key={app.id}>
                                        <td className="px-4 fw-bold">
                                            <Badge bg="light" text="dark" className="border px-2 py-1 fs-6">
                                                <Clock size={14} className="me-1 mb-1 text-primary" />
                                                {app.time}
                                            </Badge>
                                        </td>
                                        <td className="text-muted small fw-bold">د. {app.doctorName || '-'}</td>
                                        <td className="fw-bold fs-6">
                                            {app.patientId ? (
                                                <Button
                                                    variant="link"
                                                    className="p-0 text-decoration-none fw-bold text-primary"
                                                    onClick={() => navigate(`/clinic/patients/${app.patientId}`)}
                                                    title="عرض الملف الطبي للمريض"
                                                >
                                                    {app.patientName}
                                                </Button>
                                            ) : (
                                                <span>{app.patientName}</span>
                                            )}
                                        </td>
                                        <td><a href={`tel:${app.patientPhone}`} className="text-decoration-none text-dark" dir="ltr">{app.patientPhone}</a></td>
                                        <td>
                                            <div className="d-flex flex-column gap-1 align-items-start">
                                                {getTypeBadge(app.type)}
                                                {app.cost > 0 ? (
                                                    <span className="small text-muted fw-bold">{app.cost} ج.م</span>
                                                ) : (
                                                    <span className="small text-success fw-bold">مجانًا</span>
                                                )}
                                            </div>
                                        </td>
                                        <td>{getStatusBadge(app.status)}</td>
                                        <td>
                                            <Button
                                                variant={app.paymentStatus === 'paid' ? 'success' : 'outline-secondary'}
                                                size="sm"
                                                onClick={() => handlePaymentToggle(app)}
                                                className="fw-bold"
                                            >
                                                {app.paymentStatus === 'paid' ? 'تم الدفع ✔' : 'لم يدفع'}
                                            </Button>
                                        </td>
                                        <td className="text-end px-4">
                                            <div className="d-flex justify-content-end gap-2">
                                                <Button variant="outline-success" size="sm" onClick={() => handleWhatsApp(app)} title="إرسال تذكير عبر الواتساب">
                                                    <MessageCircle size={16} />
                                                </Button>

                                                {app.status === 'scheduled' && (
                                                    <>
                                                        <Button variant="outline-info" size="sm" onClick={() => handleStatusChange(app.id, 'arrived')} title="تسجيل حضور (في الانتظار)">
                                                            <UserPlus size={16} />
                                                        </Button>
                                                        <Button variant="outline-danger" size="sm" onClick={() => handleStatusChange(app.id, 'cancelled')} title="إلغاء الموعد">
                                                            <Trash2 size={16} />
                                                        </Button>
                                                    </>
                                                )}
                                                {app.status === 'arrived' && (
                                                    <Button variant="outline-success" size="sm" onClick={() => handleStatusChange(app.id, 'completed')} title="تحديد كمكتمل">
                                                        <CheckCircle size={16} />
                                                    </Button>
                                                )}
                                                {(app.status === 'completed' || app.status === 'cancelled') && (
                                                    <Button variant="outline-warning" size="sm" onClick={() => handleStatusChange(app.id, 'scheduled')} title="تراجع (إعادة إلى مجدول)">
                                                        <Undo2 size={16} />
                                                    </Button>
                                                )}
                                                <Button variant="outline-primary" size="sm" onClick={() => handleOpenModal(app)} title="تعديل الموعد">
                                                    <Edit size={16} />
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    )}
                </Card.Body>
            </Card>

            {/* Smart Booking Modal */}
            <Modal show={showModal} onHide={() => setShowModal(false)} centered backdrop="static" size="lg">
                <Form onSubmit={handleSave}>
                    <Modal.Header closeButton className="bg-light">
                        <Modal.Title className="text-primary fw-bold">
                            <Calendar size={20} className="me-2 mb-1" />
                            {editingId ? 'تعديل حجز موعد' : 'حجز موعد ذكي'}
                        </Modal.Title>
                    </Modal.Header>
                    <Modal.Body className="p-4">

                        <Row className="mb-4">
                            <Col md={12}>
                                <FloatingLabel label="اختر الطبيب المعالج *" className="mb-3">
                                    <Form.Select
                                        required
                                        value={formData.doctorId}
                                        onChange={e => handleDoctorChange(e.target.value)}
                                        className="fw-bold"
                                        disabled={editingId != null}
                                    >
                                        <option value="">-- اختر الطبيب --</option>
                                        {doctors.map(doc => (
                                            <option key={doc.id} value={doc.id}>د. {doc.name}</option>
                                        ))}
                                    </Form.Select>
                                </FloatingLabel>
                            </Col>
                        </Row>

                        {/* Smart Slot Picker */}
                        <div className="mb-4 bg-light p-3 rounded border">
                            <div className="d-flex justify-content-between align-items-center mb-3 border-bottom pb-2">
                                <h6 className="fw-bold mb-0"><Clock size={16} className="me-1 text-primary" /> الأوقات المتاحة للحجز</h6>
                                {formData.doctorId && (
                                    <div className="d-flex align-items-center gap-2">
                                        <Button variant="outline-secondary" size="sm" onClick={() => {
                                            const d = new Date(weekStartDate);
                                            d.setDate(d.getDate() - 7);
                                            setWeekStartDate(d.toISOString().split('T')[0]);
                                        }}><ChevronRight size={16} /></Button>
                                        <span className="small fw-bold text-muted">من: {new Date(weekStartDate).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' })}</span>
                                        <Button variant="outline-secondary" size="sm" onClick={() => {
                                            const d = new Date(weekStartDate);
                                            d.setDate(d.getDate() + 7);
                                            setWeekStartDate(d.toISOString().split('T')[0]);
                                        }}><ChevronLeft size={16} /></Button>
                                    </div>
                                )}
                            </div>

                            {!formData.doctorId ? (
                                <div className="text-muted small">يرجى اختيار الطبيب لرؤية المواعيد المتاحة...</div>
                            ) : slotsLoading ? (
                                <div className="text-muted small">جاري التحميل...</div>
                            ) : slotsError ? (
                                <div className="alert alert-danger p-2 small mb-0">
                                    {slotsError.startsWith('http') ? (
                                        <div>
                                            يتطلب هذا العرض إنشاء فهرس (Index) في قاعدة البيانات لأول مرة.
                                            <br />
                                            <a href={slotsError} target="_blank" rel="noopener noreferrer" className="fw-bold text-danger text-decoration-underline">
                                                اضغط هنا لإنشاء الفهرس (يحتاج صلاحيات المطور)
                                            </a>
                                        </div>
                                    ) : (
                                        <span>{slotsError}</span>
                                    )}
                                </div>
                            ) : weeklySlots.length === 0 ? (
                                <div className="text-danger small fw-bold">الطبيب ليس لديه جدول عمل محدد.</div>
                            ) : (
                                <div className="d-flex overflow-auto pb-2 gap-3" style={{ minHeight: '150px' }}>
                                    {weeklySlots.map((dayData, idx) => {
                                        const isWorkDay = dayData.slots.length > 0;
                                        const dateObj = new Date(dayData.date);
                                        const dayName = dateObj.toLocaleDateString('ar-EG', { weekday: 'long' });
                                        const dateNum = dateObj.toLocaleDateString('ar-EG', { month: 'numeric', day: 'numeric' });

                                        return (
                                            <div key={idx} className="d-flex flex-column" style={{ minWidth: '100px' }}>
                                                <div className={`text-center py-2 mb-2 rounded ${isWorkDay ? 'bg-primary text-white' : 'bg-secondary text-white opacity-50'}`}>
                                                    <div className="fw-bold small">{dayName}</div>
                                                    <div className="small">{dateNum}</div>
                                                </div>
                                                {isWorkDay ? (
                                                    <div className="d-flex flex-column gap-2">
                                                        {dayData.slots.map((slot, sIdx) => {
                                                            const isSelected = formData.date === dayData.date && formData.time === slot.time;
                                                            return (
                                                                <Button
                                                                    key={sIdx}
                                                                    variant={isSelected ? "primary" : (slot.isAvailable ? "outline-primary" : "outline-danger")}
                                                                    className={`fw-bold small py-1 ${!slot.isAvailable ? 'opacity-50 text-decoration-line-through' : ''}`}
                                                                    disabled={!slot.isAvailable}
                                                                    onClick={() => setFormData({ ...formData, date: dayData.date, time: slot.time })}
                                                                >
                                                                    {slot.time}
                                                                </Button>
                                                            );
                                                        })}
                                                    </div>
                                                ) : (
                                                    <div className="text-center text-muted small mt-3">إجازة</div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {formData.time && formData.date && (
                                <div className="mt-3 text-success fw-bold small text-center border-top pt-2">
                                    <CheckCircle size={16} className="me-1 mb-1" />
                                    تم اختيار: <span dir="ltr">{formData.time}</span> يوم {new Date(formData.date).toLocaleDateString('ar-EG', { weekday: 'long', month: 'numeric', day: 'numeric' })}
                                </div>
                            )}
                        </div>

                        {/* Patient Details */}
                        <div className="mb-4">
                            <h6 className="fw-bold mb-3 border-bottom pb-2"><UserPlus size={16} className="me-1 text-primary" /> بيانات الحجز والمريض</h6>

                            <Row className="mb-3">
                                <Col md={6}>
                                    <FloatingLabel label="نوع الحجز *" className="mb-3">
                                        <Form.Select
                                            value={formData.type}
                                            onChange={e => {
                                                const newType = e.target.value;
                                                setFormData(prev => ({
                                                    ...prev,
                                                    type: newType,
                                                    cost: newType === 'متابعة مجانية' ? 0 : prev.cost
                                                }));
                                            }}
                                            required
                                        >
                                            <option value="عادي">عادي</option>
                                            <option value="مستعجل">مستعجل</option>
                                            <option value="استشارة">استشارة</option>
                                            <option value="متابعة مجانية">متابعة مجانية</option>
                                        </Form.Select>
                                    </FloatingLabel>
                                </Col>
                                <Col md={6}>
                                    <FloatingLabel label="قيمة الكشف (ج.م) *" className="mb-3">
                                        <Form.Control
                                            type="number"
                                            required
                                            min="0"
                                            value={formData.cost}
                                            onChange={e => setFormData({ ...formData, cost: Number(e.target.value) })}
                                            disabled={formData.type === 'متابعة مجانية'}
                                        />
                                    </FloatingLabel>
                                </Col>
                            </Row>

                            <Row>
                                <Col md={6}>
                                    <FloatingLabel label="اسم المريض بالكامل *" className="mb-3">
                                        <Form.Control
                                            type="text"
                                            required
                                            value={formData.patientName}
                                            onChange={e => setFormData({ ...formData, patientName: e.target.value })}
                                        />
                                    </FloatingLabel>
                                </Col>
                                <Col md={6}>
                                    <FloatingLabel label="رقم هاتف المريض *" className="mb-3">
                                        <Form.Control
                                            type="tel"
                                            required
                                            dir="ltr"
                                            value={formData.patientPhone}
                                            onChange={e => setFormData({ ...formData, patientPhone: e.target.value })}
                                        />
                                    </FloatingLabel>
                                </Col>
                            </Row>

                            <Row>
                                <Col md={6}>
                                    <FloatingLabel label="تاريخ الميلاد" className="mb-3">
                                        <Form.Control
                                            type="date"
                                            value={formData.birthDate}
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
                                    </FloatingLabel>
                                </Col>
                                <Col md={6}>
                                    <FloatingLabel label="العمر" className="mb-3">
                                        <Form.Control
                                            type="number"
                                            value={formData.age}
                                            onChange={e => setFormData({ ...formData, age: e.target.value })}
                                        />
                                    </FloatingLabel>
                                </Col>
                            </Row>
                            <FloatingLabel label="ملاحظات أو سبب الزيارة (اختياري)">
                                <Form.Control
                                    as="textarea"
                                    style={{ height: '80px' }}
                                    value={formData.notes}
                                    onChange={e => setFormData({ ...formData, notes: e.target.value })}
                                />
                            </FloatingLabel>
                        </div>

                    </Modal.Body>
                    <Modal.Footer className="bg-light">
                        <Button variant="secondary" onClick={() => setShowModal(false)} disabled={submitting}>
                            إلغاء التغييرات
                        </Button>
                        <Button variant="primary" type="submit" disabled={submitting || !formData.time}>
                            {submitting ? 'جاري الحفظ...' : 'تأكيد وحفظ الموعد'}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        </Container>
    );
};

export default ClinicAppointments;
