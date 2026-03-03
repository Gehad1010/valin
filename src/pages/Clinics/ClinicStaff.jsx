import React, { useState, useEffect } from 'react';
import { Container, Card, Table, Button, Modal, Form, Badge, Row, Col, FloatingLabel } from 'react-bootstrap';
import { collection, getDocs, doc, setDoc, deleteDoc, serverTimestamp, query, where } from 'firebase/firestore';
import { Users, UserPlus, Trash2, Edit, UserCircle, Clock, CalendarDays, Mail, Shield } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { clinicStaffService } from '../../services/clinicStaffService';
import { createAuthUser } from '../../services/adminAuth';
import { toast } from 'react-toastify';

const WEEK_DAYS = [
    { value: 0, label: 'الأحد' },
    { value: 1, label: 'الإثنين' },
    { value: 2, label: 'الثلاثاء' },
    { value: 3, label: 'الأربعاء' },
    { value: 4, label: 'الخميس' },
    { value: 5, label: 'الجمعة' },
    { value: 6, label: 'السبت' },
];

const SLOT_DURATIONS = [
    { value: 10, label: '10 دقائق' },
    { value: 15, label: '15 دقيقة' },
    { value: 20, label: '20 دقيقة' },
    { value: 30, label: '30 دقيقة' },
    { value: 45, label: '45 دقيقة' },
    { value: 60, label: 'ساعة' },
];

const ClinicStaff = () => {
    const { userProfile } = useAuth();
    const [staff, setStaff] = useState([]);
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(true);

    // Modal State
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    // Form Data
    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        roleId: '', // RBAC Role
        isDoctor: false, // Whether needs a schedule
        email: '',
        password: '',
        schedule: {
            days: [0, 1, 2, 3, 4],
            start: '10:00',
            end: '22:00',
            slotDuration: 30
        }
    });

    useEffect(() => {
        if (userProfile?.clinicId) {
            fetchRoles();
            fetchStaff();
        }
    }, [userProfile]);

    const fetchRoles = async () => {
        try {
            const q = collection(db, 'clinics', userProfile.clinicId, 'roles');
            const snap = await getDocs(q);
            setRoles(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        } catch (error) {
            console.error("Error fetching clinic roles:", error);
        }
    };

    const fetchStaff = async () => {
        setLoading(true);
        try {
            const q = query(collection(db, 'users'), where('clinicId', '==', userProfile.clinicId));
            const snap = await getDocs(q);
            setStaff(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        } catch (error) {
            console.error("Error fetching staff:", error);
            toast.error('حدث خطأ في جلب بيانات الموظفين');
        }
        setLoading(false);
    };

    const handleOpenModal = (person = null) => {
        if (person) {
            if (person.role === 'clinic') {
                toast.warning("هذا هو الحساب الرئيسي للعيادة ولا يمكن تعديله من هنا.");
                return;
            }
            setFormData({
                name: person.name || '',
                phone: person.phone || '',
                roleId: person.clinicRoleId || '',
                isDoctor: !!person.schedule,
                email: person.email || '',
                password: '',
                schedule: person.schedule || { days: [0, 1, 2, 3, 4], start: '10:00', end: '22:00', slotDuration: 30 }
            });
            setEditingId(person.id);
        } else {
            setFormData({
                name: '',
                phone: '',
                roleId: '',
                isDoctor: false,
                email: '',
                password: '',
                schedule: { days: [0, 1, 2, 3, 4], start: '10:00', end: '22:00', slotDuration: 30 }
            });
            setEditingId(null);
        }
        setShowModal(true);
    };

    const handleDayToggle = (dayValue) => {
        setFormData(prev => {
            const currentDays = prev.schedule.days || [];
            const newDays = currentDays.includes(dayValue)
                ? currentDays.filter(d => d !== dayValue)
                : [...currentDays, dayValue];
            return {
                ...prev,
                schedule: { ...prev.schedule, days: newDays }
            };
        });
    };

    const handleSave = async (e) => {
        e.preventDefault();

        if (!editingId && (!formData.email || !formData.password)) {
            return toast.error("يرجى إدخال البريد الإلكتروني وكلمة المرور");
        }
        if (!formData.roleId) return toast.error("يرجى اختيار الدور الوظيفي");

        setSubmitting(true);
        try {
            const selectedRole = roles.find(r => r.id === formData.roleId);
            const permissionsToAssign = selectedRole ? selectedRole.permissions : [];
            const scheduleData = formData.isDoctor ? formData.schedule : null;

            if (editingId) {
                // Update Firestore ONLY
                const userRef = doc(db, 'users', editingId);
                await setDoc(userRef, {
                    name: formData.name,
                    phone: formData.phone,
                    clinicRoleId: formData.roleId,
                    permissions: permissionsToAssign,
                    schedule: scheduleData,
                    updatedAt: serverTimestamp()
                }, { merge: true });
                toast.success('تم التحديث بنجاح');
            } else {
                // Create Auth User & Firestore Doc
                const authResult = await createAuthUser(formData.email, formData.password);
                if (!authResult.success) throw new Error(authResult.error);

                const newUserRef = doc(db, 'users', authResult.uid);
                await setDoc(newUserRef, {
                    name: formData.name,
                    email: formData.email,
                    phone: formData.phone || '',
                    role: 'clinic_staff',
                    clinicId: userProfile.clinicId,
                    companyId: userProfile.companyId || null,
                    clinicRoleId: formData.roleId,
                    permissions: permissionsToAssign,
                    schedule: scheduleData,
                    status: 'active',
                    createdAt: serverTimestamp()
                });
                toast.success('تمت إضافة الموظف بنجاح');
            }
            setShowModal(false);
            fetchStaff();
        } catch (error) {
            console.error("Save error:", error);
            if (error.message?.includes('email-already-in-use')) {
                toast.error("البريد الإلكتروني مستخدم بالفعل");
            } else {
                toast.error('حدث خطأ أثناء الحفظ');
            }
        }
        setSubmitting(false);
    };

    const handleDelete = async (id, name) => {
        if (window.confirm(`هل أنت متأكد من حذف الموظف "${name}"؟`)) {
            try {
                await deleteDoc(doc(db, 'users', id));
                toast.success('تم الحذف بنجاح');
                fetchStaff();
            } catch (error) {
                toast.error('حدث خطأ أثناء الحذف');
            }
        }
    };

    const getRoleName = (staffUser) => {
        if (staffUser.role === 'clinic') return <Badge bg="dark">مدير العيادة الأساسي</Badge>;
        const r = roles.find(r => r.id === staffUser.clinicRoleId);
        return r ? <Badge bg="primary">{r.name}</Badge> : <Badge bg="secondary">غير محدد</Badge>;
    };

    const formatDays = (days) => {
        if (!days || days.length === 0) return 'لم يحدد';
        if (days.length === 7) return 'طوال الأسبوع';
        return days.map(d => WEEK_DAYS.find(wd => wd.value === d)?.label).join('، ');
    };

    return (
        <Container fluid className="py-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h4 className="mb-0 d-flex align-items-center">
                    <Users className="me-2 text-primary" size={24} />
                    إدارة الموظفين والأطباء
                </h4>
                <Button variant="primary" onClick={() => handleOpenModal()} className="shadow-sm">
                    <UserPlus size={18} className="me-1" /> إضافة موظف
                </Button>
            </div>

            {roles.length === 0 && (
                <div className="alert alert-warning d-flex align-items-center mb-4">
                    <Shield size={20} className="me-2" />
                    <strong>ملاحظة:</strong> يرجى التوجه إلى "الأدوار والصلاحيات" وتأسيس أدوار للعيادة لتتمكن من تعيين الموظفين إليها.
                </div>
            )}

            <Card className="shadow-sm border-0">
                <Card.Body className="p-0">
                    <Table responsive hover className="mb-0 align-middle">
                        <thead className="bg-light">
                            <tr>
                                <th className="px-4">الاسم / الايميل</th>
                                <th>الدور الوظيفي</th>
                                <th>جدول العمل المخصص</th>
                                <th className="text-end px-4">إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="4" className="text-center py-5">جاري التحميل...</td></tr>
                            ) : staff.length === 0 ? (
                                <tr>
                                    <td colSpan="4" className="text-center py-5 text-muted">
                                        <UserCircle size={48} className="mb-3 opacity-25 d-block mx-auto" />
                                        <h5>لم تقم بإضافة أي أطباء أو موظفين بعد</h5>
                                        <p>أضف موظفيك لتتمكن من تنظيم العمل والصلاحيات.</p>
                                    </td>
                                </tr>
                            ) : (
                                staff.map(person => (
                                    <tr key={person.id}>
                                        <td className="px-4">
                                            <div className="fw-bold">{person.name}</div>
                                            <div className="text-muted small" dir="ltr">{person.email}</div>
                                        </td>
                                        <td>{getRoleName(person)}</td>
                                        <td>
                                            {person.schedule ? (
                                                <div className="small">
                                                    <div><CalendarDays size={14} className="text-muted me-1" /> {formatDays(person.schedule.days)}</div>
                                                    <div><Clock size={14} className="text-muted me-1 mt-1" /> {person.schedule.start} إلى {person.schedule.end} ({person.schedule.slotDuration} د)</div>
                                                </div>
                                            ) : (
                                                <span className="text-muted small">-</span>
                                            )}
                                        </td>
                                        <td className="text-end px-4">
                                            <div className="d-flex justify-content-end gap-2">
                                                {person.role !== 'clinic' && (
                                                    <>
                                                        <Button variant="outline-primary" size="sm" onClick={() => handleOpenModal(person)}>
                                                            <Edit size={16} />
                                                        </Button>
                                                        <Button variant="outline-danger" size="sm" onClick={() => handleDelete(person.id, person.name)}>
                                                            <Trash2 size={16} />
                                                        </Button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </Table>
                </Card.Body>
            </Card>

            {/* Add/Edit Modal */}
            <Modal show={showModal} onHide={() => setShowModal(false)} centered size="lg" backdrop="static">
                <Form onSubmit={handleSave}>
                    <Modal.Header closeButton className="bg-light">
                        <Modal.Title>{editingId ? 'تعديل بيانات' : 'إضافة شخص جديد'}</Modal.Title>
                    </Modal.Header>
                    <Modal.Body className="p-4 bg-light">
                        <Card className="border-0 shadow-sm mb-3">
                            <Card.Body>
                                <h6 className="fw-bold text-primary mb-3 pb-2 border-bottom">البيانات الأساسية والدخول</h6>
                                <Row>
                                    <Col md={6}>
                                        <FloatingLabel label="الاسم بالكامل *" className="mb-3">
                                            <Form.Control type="text" required value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                                        </FloatingLabel>
                                    </Col>
                                    <Col md={6}>
                                        <FloatingLabel label="رقم الهاتف" className="mb-3">
                                            <Form.Control type="tel" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} />
                                        </FloatingLabel>
                                    </Col>
                                    {!editingId && (
                                        <>
                                            <Col md={6}>
                                                <FloatingLabel label="البريد الإلكتروني *" className="mb-3">
                                                    <Form.Control type="email" required dir="ltr" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} />
                                                </FloatingLabel>
                                            </Col>
                                            <Col md={6}>
                                                <FloatingLabel label="كلمة المرور المؤقتة *" className="mb-3">
                                                    <Form.Control type="password" required minLength="6" value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })} />
                                                </FloatingLabel>
                                            </Col>
                                        </>
                                    )}
                                    {editingId && (
                                        <Col md={12}>
                                            <div className="alert alert-info py-2 small">تعديل بيانات الوصول (الإيميل والباسورد) يتم عبر لوحة التحكم الرئيسية للأمان.</div>
                                        </Col>
                                    )}
                                </Row>
                            </Card.Body>
                        </Card>

                        <Card className="border-0 shadow-sm">
                            <Card.Body>
                                <h6 className="fw-bold text-primary mb-3 pb-2 border-bottom">الصلاحيات والجدول</h6>
                                <FloatingLabel label="الدور (تحديد الصلاحيات للعيادة) *" className="mb-4">
                                    <Form.Select required value={formData.roleId} onChange={e => setFormData({ ...formData, roleId: e.target.value })} className="fw-bold">
                                        <option value="">-- يرجى الاختيار --</option>
                                        {roles.map(r => (
                                            <option key={r.id} value={r.id}>{r.name}</option>
                                        ))}
                                    </Form.Select>
                                </FloatingLabel>

                                <Form.Group className="mb-4">
                                    <Form.Check
                                        type="switch"
                                        id="doctor-toggle"
                                        label={<span className="fw-bold">هذا المستخدم يمتلك جدول مواعيد طبية (طبيب معالج)</span>}
                                        checked={formData.isDoctor}
                                        onChange={e => setFormData({ ...formData, isDoctor: e.target.checked })}
                                        className="mb-2"
                                    />
                                </Form.Group>

                                {/* Doctor Schedule Section */}
                                {formData.isDoctor && (
                                    <div className="p-3 bg-light rounded border border-primary border-opacity-25">
                                        <h6 className="fw-bold mb-3 text-primary"><Clock size={16} className="me-1" /> إعدادات جداول التواجد</h6>
                                        <Form.Group className="mb-3">
                                            <Form.Label className="text-muted small fw-bold">أيام الكشف في العيادة</Form.Label>
                                            <div className="d-flex flex-wrap gap-2">
                                                {WEEK_DAYS.map(day => (
                                                    <Button
                                                        key={day.value}
                                                        variant={formData.schedule?.days?.includes(day.value) ? 'primary' : 'outline-secondary'}
                                                        size="sm"
                                                        className="rounded-pill px-3"
                                                        onClick={() => handleDayToggle(day.value)}
                                                    >
                                                        {day.label}
                                                    </Button>
                                                ))}
                                            </div>
                                            {formData.schedule?.days?.length === 0 && (
                                                <div className="text-danger small mt-1">يجب اختيار يوم عمل واحد على الأقل لجدولة المواعيد.</div>
                                            )}
                                        </Form.Group>
                                        <Row>
                                            <Col sm={4}>
                                                <FloatingLabel label="من الساعة" className="mb-3 mb-sm-0">
                                                    <Form.Control type="time" required={formData.isDoctor} value={formData.schedule?.start || ''} onChange={e => setFormData({ ...formData, schedule: { ...formData.schedule, start: e.target.value } })} />
                                                </FloatingLabel>
                                            </Col>
                                            <Col sm={4}>
                                                <FloatingLabel label="إلى الساعة" className="mb-3 mb-sm-0">
                                                    <Form.Control type="time" required={formData.isDoctor} value={formData.schedule?.end || ''} onChange={e => setFormData({ ...formData, schedule: { ...formData.schedule, end: e.target.value } })} />
                                                </FloatingLabel>
                                            </Col>
                                            <Col sm={4}>
                                                <FloatingLabel label="مدة الفحص (الزيارة)">
                                                    <Form.Select value={formData.schedule?.slotDuration || 30} onChange={e => setFormData({ ...formData, schedule: { ...formData.schedule, slotDuration: parseInt(e.target.value) } })}>
                                                        {SLOT_DURATIONS.map(slot => (
                                                            <option key={slot.value} value={slot.value}>{slot.label}</option>
                                                        ))}
                                                    </Form.Select>
                                                </FloatingLabel>
                                            </Col>
                                        </Row>
                                    </div>
                                )}
                            </Card.Body>
                        </Card>
                    </Modal.Body>
                    <Modal.Footer className="bg-light">
                        <Button variant="secondary" outline onClick={() => setShowModal(false)} disabled={submitting}>إلغاء</Button>
                        <Button variant="primary" type="submit" disabled={submitting || (roles.length === 0) || (formData.isDoctor && formData.schedule?.days?.length === 0)}>
                            {submitting ? 'جاري الحفظ...' : 'حفظ بيانات الموظف'}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        </Container>
    );
};

export default ClinicStaff;
