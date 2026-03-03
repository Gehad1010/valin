import React, { useState, useEffect } from 'react';
import { Container, Card, Table, Button, Modal, Form, Badge, Row, Col, FloatingLabel, Tabs, Tab, Spinner } from 'react-bootstrap';
import { Settings, Plus, Trash2, Banknote, MapPin, Phone, Building2, Clock, Upload, Image as ImageIcon } from 'lucide-react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';

const DEFAULT_CLINIC_CATEGORIES = [
    { id: 'salaries', label: 'رواتب' },
    { id: 'rent', label: 'إيجار' },
    { id: 'utilities', label: 'فواتير (كهرباء وانترنت)' },
    { id: 'maintenance', label: 'صيانة أجهزة' },
    { id: 'cleaning', label: 'نظافة' },
    { id: 'other', label: 'أخرى' }
];

const WEEK_DAYS = [
    { value: 0, label: 'الأحد' },
    { value: 1, label: 'الإثنين' },
    { value: 2, label: 'الثلاثاء' },
    { value: 3, label: 'الأربعاء' },
    { value: 4, label: 'الخميس' },
    { value: 5, label: 'الجمعة' },
    { value: 6, label: 'السبت' },
];

const ClinicSettings = () => {
    const { userProfile } = useAuth();

    // UI State
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [activeTab, setActiveTab] = useState('profile');

    // Profile State
    const [profileData, setProfileData] = useState({
        name: '',
        phone: '',
        email: '',
        address: '',
        mapLink: '',
        logoUrl: '',
        workingHours: {
            days: [0, 1, 2, 3, 4], // Default Sun-Thu
            start: '10:00',
            end: '22:00'
        }
    });
    const [uploadingLogo, setUploadingLogo] = useState(false);

    // Expenses State
    const [expenseCategories, setExpenseCategories] = useState([]);
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [newCategoryLabel, setNewCategoryLabel] = useState('');

    useEffect(() => {
        if (userProfile?.clinicId) {
            fetchClinicSettings();
        }
    }, [userProfile]);

    const fetchClinicSettings = async () => {
        setLoading(true);
        try {
            const docRef = doc(db, 'clinics', userProfile.clinicId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const data = docSnap.data();

                // Populate Profile
                setProfileData({
                    name: data.name || '',
                    phone: data.phone || '',
                    email: data.email || '',
                    address: data.address || '',
                    mapLink: data.mapLink || '',
                    logoUrl: data.logoUrl || '',
                    workingHours: data.workingHours || { days: [0, 1, 2, 3, 4], start: '10:00', end: '22:00' }
                });

                // Populate Expense Categories
                setExpenseCategories(data.expenseCategories || DEFAULT_CLINIC_CATEGORIES);
            } else {
                setExpenseCategories(DEFAULT_CLINIC_CATEGORIES);
            }
        } catch (error) {
            console.error("Error fetching clinic settings:", error);
            toast.error("حدث خطأ أثناء تحميل الإعدادات");
        }
        setLoading(false);
    };

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const docRef = doc(db, 'clinics', userProfile.clinicId);
            await updateDoc(docRef, {
                name: profileData.name.trim(),
                phone: profileData.phone.trim(),
                email: profileData.email.trim(),
                address: profileData.address.trim(),
                mapLink: profileData.mapLink.trim(),
                workingHours: profileData.workingHours
            });
            toast.success("تم تحديث بيانات العيادة بنجاح");
        } catch (error) {
            console.error("Error saving profile:", error);
            toast.error("حدث خطأ أثناء حفظ البيانات");
        }
        setSaving(false);
    };

    const handleLogoUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Basic validation
        if (!file.type.startsWith('image/')) {
            toast.warning("الرجاء اختيار صورة صالحة");
            return;
        }

        setUploadingLogo(true);
        try {
            const storageRef = ref(storage, `clinics/${userProfile.clinicId}/logo_${Date.now()}`);
            await uploadBytes(storageRef, file);
            const url = await getDownloadURL(storageRef);

            setProfileData(prev => ({ ...prev, logoUrl: url }));
            await updateDoc(doc(db, 'clinics', userProfile.clinicId), { logoUrl: url });
            toast.success("تم رفع الشعار بنجاح");
        } catch (error) {
            console.error("Error uploading logo:", error);
            toast.error("حدث خطأ أثناء رفع الشعار");
        }
        setUploadingLogo(false);
    };

    const handleRemoveLogo = async () => {
        if (!window.confirm("هل أنت متأكد من مسح الشعار؟")) return;
        setUploadingLogo(true);
        try {
            setProfileData(prev => ({ ...prev, logoUrl: '' }));
            await updateDoc(doc(db, 'clinics', userProfile.clinicId), { logoUrl: '' });
            toast.success("تم مسح الشعار");
        } catch (err) {
            console.error("Error removing logo", err);
            toast.error("فشل مسح الشعار");
        }
        setUploadingLogo(false);
    };

    const toggleWorkingDay = (dayValue) => {
        setProfileData(prev => {
            const currentDays = prev.workingHours.days || [];
            const newDays = currentDays.includes(dayValue)
                ? currentDays.filter(d => d !== dayValue)
                : [...currentDays, dayValue].sort();
            return {
                ...prev,
                workingHours: { ...prev.workingHours, days: newDays }
            };
        });
    };

    const handleAddCategory = async (e) => {
        e.preventDefault();
        if (!newCategoryLabel.trim()) return;

        setSaving(true);
        try {
            const newCat = {
                id: `cat_${Date.now()}`,
                label: newCategoryLabel.trim()
            };
            const updatedCategories = [...expenseCategories, newCat];

            const docRef = doc(db, 'clinics', userProfile.clinicId);
            await updateDoc(docRef, {
                expenseCategories: updatedCategories
            });

            setExpenseCategories(updatedCategories);
            setNewCategoryLabel('');
            setShowCategoryModal(false);
            toast.success("تم إضافة التصنيف بنجاح");
        } catch (error) {
            console.error("Error adding category:", error);
            toast.error("فشل إضافة التصنيف");
        }
        setSaving(false);
    };

    const handleDeleteCategory = async (idToDelete) => {
        if (expenseCategories.length <= 1) {
            toast.warning("يجب أن يكون هناك تصنيف واحد على الأقل");
            return;
        }

        if (!window.confirm("هل أنت متأكد من حذف هذا التصنيف؟ ملاحظة: المصروفات التي استخدمت هذا التصنيف ستبقى محتفظة به كنص.")) return;

        try {
            const updatedCategories = expenseCategories.filter(c => c.id !== idToDelete);
            const docRef = doc(db, 'clinics', userProfile.clinicId);
            await updateDoc(docRef, {
                expenseCategories: updatedCategories
            });
            setExpenseCategories(updatedCategories);
            toast.success("تم الحذف بنجاح");
        } catch (error) {
            console.error("Error deleting category:", error);
            toast.error("فشل حذف التصنيف");
        }
    };

    if (loading) {
        return (
            <Container fluid className="py-4 text-center">
                <Spinner variant="primary" animation="border" />
                <div className="mt-2 text-muted">جاري تحميل إعدادات العيادة...</div>
            </Container>
        );
    }

    return (
        <Container fluid className="py-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h4 className="mb-0 d-flex align-items-center">
                    <Settings className="me-2 text-primary" size={24} />
                    إعدادات العيادة
                </h4>
            </div>

            <Tabs
                activeKey={activeTab}
                onSelect={(k) => setActiveTab(k)}
                className="mb-4"
                variant="pills"
            >
                <Tab eventKey="profile" title={<span><Building2 size={16} className="me-2" /> البيانات الأساسية</span>}>
                    <Card className="shadow-sm border-0 mb-4">
                        <Card.Body className="p-4">
                            <Form onSubmit={handleSaveProfile}>
                                <Row className="mb-4">
                                    <Col md={12} className="text-center mb-4">
                                        <div className="d-inline-block position-relative">
                                            <div
                                                className="rounded-circle bg-light d-flex align-items-center justify-content-center border"
                                                style={{ width: '120px', height: '120px', overflow: 'hidden' }}
                                            >
                                                {uploadingLogo ? (
                                                    <Spinner size="sm" variant="primary" animation="border" />
                                                ) : profileData.logoUrl ? (
                                                    <img src={profileData.logoUrl} alt="Clinic Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                ) : (
                                                    <ImageIcon size={40} className="text-muted opacity-50" />
                                                )}
                                            </div>
                                            <div className="mt-3">
                                                <input
                                                    type="file"
                                                    id="logo-upload"
                                                    className="d-none"
                                                    accept="image/*"
                                                    onChange={handleLogoUpload}
                                                    disabled={uploadingLogo}
                                                />
                                                <Button
                                                    variant="outline-primary"
                                                    size="sm"
                                                    className="rounded-pill px-3"
                                                    onClick={() => document.getElementById('logo-upload').click()}
                                                    disabled={uploadingLogo}
                                                >
                                                    <Upload size={14} className="me-2" />
                                                    تغيير الشعار
                                                </Button>
                                                {profileData.logoUrl && (
                                                    <Button
                                                        variant="link"
                                                        size="sm"
                                                        className="text-danger d-block w-100 mt-1"
                                                        onClick={handleRemoveLogo}
                                                        disabled={uploadingLogo}
                                                    >
                                                        إزالة
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </Col>

                                    <Col md={6} className="mb-3">
                                        <FloatingLabel label="اسم العيادة / المركز">
                                            <Form.Control
                                                type="text"
                                                required
                                                placeholder="اسم العيادة"
                                                value={profileData.name}
                                                onChange={e => setProfileData({ ...profileData, name: e.target.value })}
                                            />
                                        </FloatingLabel>
                                    </Col>
                                    <Col md={6} className="mb-3">
                                        <FloatingLabel label="الهاتف / الجوال">
                                            <Form.Control
                                                type="tel"
                                                required
                                                placeholder="رقم الجوال"
                                                value={profileData.phone}
                                                onChange={e => setProfileData({ ...profileData, phone: e.target.value })}
                                            />
                                        </FloatingLabel>
                                    </Col>
                                    <Col md={6} className="mb-3">
                                        <FloatingLabel label="البريد الإلكتروني (اختياري)">
                                            <Form.Control
                                                type="email"
                                                placeholder="البريد الإلكتروني"
                                                value={profileData.email}
                                                onChange={e => setProfileData({ ...profileData, email: e.target.value })}
                                            />
                                        </FloatingLabel>
                                    </Col>
                                    <Col md={6} className="mb-3">
                                        <FloatingLabel label="العنوان التفصيلي">
                                            <Form.Control
                                                type="text"
                                                placeholder="العنوان"
                                                value={profileData.address}
                                                onChange={e => setProfileData({ ...profileData, address: e.target.value })}
                                            />
                                        </FloatingLabel>
                                    </Col>
                                    <Col md={12} className="mb-3">
                                        <FloatingLabel label="رابط الموقع على خرائط جوجل">
                                            <Form.Control
                                                type="url"
                                                placeholder="رابط جوجل ماب"
                                                value={profileData.mapLink}
                                                onChange={e => setProfileData({ ...profileData, mapLink: e.target.value })}
                                            />
                                        </FloatingLabel>
                                        <Form.Text className="text-muted ps-2">
                                            <MapPin size={12} className="me-1" />
                                            للحصول على الرابط: افتح Google Maps ➔ ابحث عن موقعك ➔ اضغط "مشاركة" ➔ انسخ الرابط.
                                        </Form.Text>
                                    </Col>
                                </Row>

                                <hr className="my-4 text-muted" />

                                <h6 className="fw-bold mb-3 d-flex align-items-center">
                                    <Clock size={18} className="me-2 text-primary" />
                                    ساعات وأيام العمل
                                </h6>
                                <Card className="bg-light border-0 px-3 py-4 mb-4">
                                    <Row>
                                        <Col md={12} className="mb-4">
                                            <Form.Label className="fw-bold fs-6 mb-3 text-secondary">أيام العمل الأسبوعية</Form.Label>
                                            <div className="d-flex flex-wrap gap-3">
                                                {WEEK_DAYS.map(day => (
                                                    <Form.Check
                                                        key={`day-${day.value}`}
                                                        type="checkbox"
                                                        id={`day-${day.value}`}
                                                        label={day.label}
                                                        checked={(profileData.workingHours.days || []).includes(day.value)}
                                                        onChange={() => toggleWorkingDay(day.value)}
                                                        className="user-select-none custom-control-inline px-3 py-2 bg-white rounded border shadow-sm"
                                                    />
                                                ))}
                                            </div>
                                        </Col>
                                        <Col md={6}>
                                            <Form.Label className="text-secondary fw-bold">وقت بدء العمل</Form.Label>
                                            <Form.Control
                                                type="time"
                                                value={profileData.workingHours.start}
                                                onChange={e => setProfileData({
                                                    ...profileData,
                                                    workingHours: { ...profileData.workingHours, start: e.target.value }
                                                })}
                                            />
                                        </Col>
                                        <Col md={6}>
                                            <Form.Label className="text-secondary fw-bold">وقت انتهاء العمل</Form.Label>
                                            <Form.Control
                                                type="time"
                                                value={profileData.workingHours.end}
                                                onChange={e => setProfileData({
                                                    ...profileData,
                                                    workingHours: { ...profileData.workingHours, end: e.target.value }
                                                })}
                                            />
                                        </Col>
                                    </Row>
                                </Card>

                                <div className="text-end mt-4">
                                    <Button variant="primary" type="submit" disabled={saving} className="px-5 shadow-sm">
                                        {saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
                                    </Button>
                                </div>
                            </Form>
                        </Card.Body>
                    </Card>
                </Tab>

                <Tab eventKey="expenses" title={<span><Banknote size={16} className="me-2" /> تصنيفات المصروفات</span>}>
                    <Card className="shadow-sm border-0 mb-4">
                        <Card.Header className="bg-white d-flex justify-content-between align-items-center py-3">
                            <h6 className="mb-0 fw-bold d-flex align-items-center">
                                تصنيفات المصروفات المالية للعيادة
                            </h6>
                            <Button variant="outline-primary" size="sm" onClick={() => setShowCategoryModal(true)}>
                                <Plus size={16} className="me-1" /> إضافة تصنيف
                            </Button>
                        </Card.Header>
                        <Card.Body className="p-0">
                            <Table hover className="mb-0 border-top-0">
                                <tbody>
                                    {expenseCategories.map(cat => (
                                        <tr key={cat.id}>
                                            <td className="ps-4 align-middle">{cat.label}</td>
                                            <td className="text-end pe-4">
                                                <Button
                                                    variant="light"
                                                    size="sm"
                                                    className="text-danger p-1 border-0"
                                                    onClick={() => handleDeleteCategory(cat.id)}
                                                    title="حذف التصنيف"
                                                >
                                                    <Trash2 size={18} />
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                    {expenseCategories.length === 0 && (
                                        <tr>
                                            <td colSpan={2} className="text-center py-4 text-muted">
                                                لا يوجد تصنيفات مسجلة
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </Table>
                        </Card.Body>
                    </Card>
                </Tab>
            </Tabs>

            {/* Add Category Modal */}
            <Modal show={showCategoryModal} onHide={() => setShowCategoryModal(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>إضافة تصنيف مصروفات جديد</Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleAddCategory}>
                    <Modal.Body>
                        <FloatingLabel label="اسم التصنيف (مثال: بوفيه وضيافة)">
                            <Form.Control
                                type="text"
                                required
                                value={newCategoryLabel}
                                onChange={(e) => setNewCategoryLabel(e.target.value)}
                                placeholder="اسم التصنيف"
                                autoFocus
                            />
                        </FloatingLabel>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setShowCategoryModal(false)}>إلغاء</Button>
                        <Button variant="primary" type="submit" disabled={saving || !newCategoryLabel.trim()}>
                            {saving ? 'جاري الحفظ...' : 'إضافة'}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>

        </Container>
    );
};

export default ClinicSettings;
