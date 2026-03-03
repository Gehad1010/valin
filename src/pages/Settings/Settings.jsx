import React, { useState, useEffect } from 'react';
import { Container, Card, Row, Col, Form, Button, Tabs, Tab, Alert, Modal } from 'react-bootstrap';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Settings as SettingsIcon, Save, Building, FileText, Sliders, MapPin, Image as ImageIcon, Upload, Banknote, Star, HelpCircle, DatabaseBackup } from 'lucide-react';
import { toast } from 'react-toastify';
import BranchManagement from '../../components/Settings/BranchManagement';
import ExpenseCategoryManagement from '../../components/Settings/ExpenseCategoryManagement';
import { seedDemoDatabase } from '../../utils/seedData';
import { labService } from '../../services/labService';

const Settings = () => {
    const { userProfile } = useAuth();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [uploadingLogo, setUploadingLogo] = useState(false);
    const [isSeeding, setIsSeeding] = useState(false);
    const [labs, setLabs] = useState([]);

    const [company, setCompany] = useState({
        name: '',
        phone: '',
        address: '',
        taxNumber: '',
        logoUrl: '',
    });

    const [invoice, setInvoice] = useState({
        headerText: '',
        footerText: '',
        taxRate: 0,
        showLogo: true,
        showTax: false,
    });

    const [preferences, setPreferences] = useState({
        allowNegativeStock: false,
        defaultPaymentMethod: 'cash',
        lowStockThreshold: 5,
        autoRecordVisit: true,
    });

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchSettings();
            fetchLabs();
        }
    }, [userProfile]);

    const fetchLabs = async () => {
        try {
            const data = await labService.getLabs(userProfile.companyId);
            setLabs(data);
        } catch (e) { console.error(e); }
    };

    const fetchSettings = async () => {
        setLoading(true);
        try {
            const companyRef = doc(db, 'companies', userProfile.companyId);
            const companySnap = await getDoc(companyRef);
            if (companySnap.exists()) {
                const data = companySnap.data();
                setCompany({
                    name: data.name || '',
                    phone: data.phone || '',
                    address: data.address || '',
                    taxNumber: data.taxNumber || '',
                    logoUrl: data.logoUrl || '',
                    subscription: data.subscription || { plan: 'free', maxBranches: 10 }, // Data or Default
                });
                if (data.invoiceSettings) {
                    setInvoice(prev => ({ ...prev, ...data.invoiceSettings }));
                }
                if (data.preferences) {
                    setPreferences(prev => ({ ...prev, ...data.preferences }));
                }
            }
        } catch (error) {
            console.error("Error fetching settings:", error);
        }
        setLoading(false);
    };

    const handleLogoUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Validation (Size < 2MB, Type Image)
        if (file.size > 2 * 1024 * 1024) {
            toast.error("حجم الصورة يجب أن لا يتعدى 2 ميجابايت");
            return;
        }
        if (!file.type.startsWith('image/')) {
            toast.error("يرجى اختيار ملف صورة صحيح");
            return;
        }

        setUploadingLogo(true);
        try {
            const formData = new FormData();
            formData.append('file', file);

            const res = await fetch('/upload.php', {
                method: 'POST',
                body: formData,
            });
            const data = await res.json();

            if (data.success && data.url) {
                setCompany(prev => ({ ...prev, logoUrl: data.url }));
                toast.success("تم رفع اللوجو بنجاح (تذكر حفظ الإعدادات)");
            } else {
                throw new Error(data.error || 'Upload failed');
            }
        } catch (error) {
            console.error("Error uploading logo:", error);
            toast.error("فشل رفع اللوجو: " + (error.message || ''));
        }
        setUploadingLogo(false);
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const companyRef = doc(db, 'companies', userProfile.companyId);
            await updateDoc(companyRef, {
                ...company, // Contains name, phone, address, taxNumber, logoUrl
                invoiceSettings: invoice,
                preferences: preferences,
                updatedAt: serverTimestamp(),
            });
            setSaved(true);
            toast?.success?.('تم حفظ الإعدادات بنجاح');
            setTimeout(() => setSaved(false), 3000);
        } catch (error) {
            console.error("Error saving settings:", error);
            toast?.error?.('حدث خطأ أثناء الحفظ');
        }
        setSaving(false);
    };

    const handleSeedDemo = async () => {
        if (!window.confirm("تحذير: هذه العملية ستقوم بتوليد بيانات وهمية ضخمة لشركة (עיون) مرتبطة بعيادة ومعمل لتجربة النظام وإثبات كفاءته.\nلن تتأثر بيانات شركتك الحالية.\n هل تريد الاستمرار؟")) return;

        setIsSeeding(true);
        const toastId = toast.loading("جاري ضخ البيانات الوهمية في قاعدة البيانات...");
        try {
            const res = await seedDemoDatabase();
            if (res.success) {
                toast.update(toastId, { render: `تم إنشاء الشركة بنجاح! كود الشركة: ${res.companyId}`, type: "success", isLoading: false, autoClose: 10000 });
                alert(`Company ID:\n${res.companyId}\n\nتم الانتهاء! يرجى نسخه للحفظ.`);
            } else {
                toast.update(toastId, { render: "حدث خطأ أثناء الضخ", type: "error", isLoading: false, autoClose: 5000 });
            }
        } catch (error) {
            toast.update(toastId, { render: "يوجد مشكلة برمجية بالسكريبت", type: "error", isLoading: false, autoClose: 5000 });
        } finally {
            setIsSeeding(false);
        }
    };

    if (loading) return <div className="text-center p-5">جاري التحميل...</div>;

    return (
        <Container fluid className="p-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h3 className="mb-0">
                    <SettingsIcon size={24} className="me-2" />
                    الإعدادات
                </h3>
                <Button variant="primary" onClick={handleSave} disabled={saving}>
                    <Save size={18} className="me-2" />
                    {saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
                </Button>
            </div>

            {saved && <Alert variant="success" className="mb-3">✅ تم حفظ الإعدادات بنجاح</Alert>}

            <Tabs defaultActiveKey="company" className="mb-4">
                {/* Company Profile */}
                <Tab eventKey="company" title={<><Building size={16} className="me-1" />معلومات الشركة</>}>
                    <Card className="shadow-sm border-0 mt-3">
                        <Card.Body>
                            <Row>
                                <Col md={12} className="mb-4 text-center">
                                    <div className="d-inline-block position-relative">
                                        <div style={{ width: 120, height: 120, borderRadius: '50%', overflow: 'hidden', border: '3px solid #eee', margin: '0 auto' }}>
                                            {company.logoUrl ? (
                                                <img src={company.logoUrl} alt="Company Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                            ) : (
                                                <div className="d-flex align-items-center justify-content-center bg-light text-muted w-100 h-100">
                                                    <ImageIcon size={40} />
                                                </div>
                                            )}
                                        </div>
                                        <div className="mt-2">
                                            <input
                                                type="file"
                                                id="logo-upload"
                                                className="d-none"
                                                accept="image/*"
                                                onChange={handleLogoUpload}
                                                disabled={uploadingLogo}
                                            />
                                            <label htmlFor="logo-upload">
                                                <Button
                                                    variant="outline-primary"
                                                    size="sm"
                                                    as="span"
                                                    disabled={uploadingLogo}
                                                >
                                                    {uploadingLogo ? 'جاري الرفع...' : <><Upload size={14} className="me-1" /> تغيير الشعار</>}
                                                </Button>
                                            </label>
                                        </div>
                                    </div>
                                </Col>
                                <Col md={6}>
                                    <Form.Group className="mb-3">
                                        <Form.Label>اسم الشركة / المحل</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={company.name}
                                            onChange={e => setCompany(p => ({ ...p, name: e.target.value }))}
                                            placeholder="مثال: بريزما للبصريات"
                                        />
                                    </Form.Group>
                                </Col>
                                <Col md={6}>
                                    <Form.Group className="mb-3">
                                        <Form.Label>رقم الهاتف</Form.Label>
                                        <Form.Control
                                            type="tel"
                                            value={company.phone}
                                            onChange={e => setCompany(p => ({ ...p, phone: e.target.value }))}
                                            placeholder="01xxxxxxxxx"
                                        />
                                    </Form.Group>
                                </Col>
                                <Col md={12}>
                                    <Form.Group className="mb-3">
                                        <Form.Label>العنوان</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={company.address}
                                            onChange={e => setCompany(p => ({ ...p, address: e.target.value }))}
                                            placeholder="العنوان الكامل"
                                        />
                                    </Form.Group>
                                </Col>
                                <Col md={6}>
                                    <Form.Group className="mb-3">
                                        <Form.Label>السجل الضريبي</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={company.taxNumber}
                                            onChange={e => setCompany(p => ({ ...p, taxNumber: e.target.value }))}
                                            placeholder="اختياري"
                                        />
                                    </Form.Group>
                                </Col>
                            </Row>
                        </Card.Body>
                    </Card>
                </Tab>

                {/* Branches Management */}
                <Tab eventKey="branches" title={<><MapPin size={16} className="me-1" />إدارة الأفرع</>}>
                    <BranchManagement companySettings={company} />
                </Tab>

                {/* Invoice Settings */}
                <Tab eventKey="invoice" title={<><FileText size={16} className="me-1" />إعدادات الفاتورة</>}>
                    <Card className="shadow-sm border-0 mt-3">
                        <Card.Body>
                            <Row>
                                <Col md={6}>
                                    <Form.Group className="mb-3">
                                        <Form.Label>نص رأس الفاتورة</Form.Label>
                                        <Form.Control
                                            as="textarea"
                                            rows={2}
                                            value={invoice.headerText}
                                            onChange={e => setInvoice(p => ({ ...p, headerText: e.target.value }))}
                                            placeholder="مثال: بريزما للبصريات - أفضل النظارات الطبية والشمسية"
                                        />
                                    </Form.Group>
                                </Col>
                                <Col md={6}>
                                    <Form.Group className="mb-3">
                                        <Form.Label>نص ذيل الفاتورة</Form.Label>
                                        <Form.Control
                                            as="textarea"
                                            rows={2}
                                            value={invoice.footerText}
                                            onChange={e => setInvoice(p => ({ ...p, footerText: e.target.value }))}
                                            placeholder="مثال: شكراً لزيارتكم - الضمان سنة على الإطارات"
                                        />
                                    </Form.Group>
                                </Col>
                                <Col md={4}>
                                    <Form.Group className="mb-3">
                                        <Form.Label>نسبة الضريبة %</Form.Label>
                                        <Form.Control
                                            type="number"
                                            min={0}
                                            max={100}
                                            value={invoice.taxRate}
                                            onChange={e => setInvoice(p => ({ ...p, taxRate: parseFloat(e.target.value) || 0 }))}
                                        />
                                    </Form.Group>
                                </Col>
                                <Col md={4} className="d-flex align-items-center">
                                    <Form.Check
                                        type="switch"
                                        label="إظهار الضريبة في الفاتورة"
                                        checked={invoice.showTax}
                                        onChange={e => setInvoice(p => ({ ...p, showTax: e.target.checked }))}
                                    />
                                </Col>
                                <Col md={4} className="d-flex align-items-center">
                                    <Form.Check
                                        type="switch"
                                        label="إظهار اللوجو"
                                        checked={invoice.showLogo}
                                        onChange={e => setInvoice(p => ({ ...p, showLogo: e.target.checked }))}
                                    />
                                </Col>
                            </Row>
                        </Card.Body>
                    </Card>
                </Tab>

                {/* System Preferences */}
                <Tab eventKey="prefs" title={<><Sliders size={16} className="me-1" />تفضيلات النظام</>}>
                    <Card className="shadow-sm border-0 mt-3">
                        <Card.Body>
                            <Row>
                                <Col md={6}>
                                    <Form.Group className="mb-4">
                                        <Form.Check
                                            type="switch"
                                            label="السماح بالمخزون السالب (بيع حتى لو المخزون صفر)"
                                            checked={preferences.allowNegativeStock}
                                            onChange={e => setPreferences(p => ({ ...p, allowNegativeStock: e.target.checked }))}
                                        />
                                    </Form.Group>
                                </Col>
                                <Col md={6}>
                                    <Form.Group className="mb-4">
                                        <Form.Check
                                            type="switch"
                                            label="تسجيل زيارة العميل تلقائياً مع كل طلب"
                                            checked={preferences.autoRecordVisit}
                                            onChange={e => setPreferences(p => ({ ...p, autoRecordVisit: e.target.checked }))}
                                        />
                                    </Form.Group>
                                </Col>
                                <Col md={6}>
                                    <Form.Group className="mb-3">
                                        <Form.Label>طريقة الدفع الافتراضية</Form.Label>
                                        <Form.Select
                                            value={preferences.defaultPaymentMethod}
                                            onChange={e => setPreferences(p => ({ ...p, defaultPaymentMethod: e.target.value }))}
                                        >
                                            <option value="cash">كاش</option>
                                            <option value="card">فيزا / ماستركارد</option>
                                            <option value="transfer">تحويل بنكي</option>
                                            <option value="instapay">انستاباي</option>
                                        </Form.Select>
                                    </Form.Group>
                                </Col>
                                <Col md={6}>
                                    <Form.Group className="mb-3">
                                        <Form.Label>حد التنبيه لنقص المخزون</Form.Label>
                                        <Form.Control
                                            type="number"
                                            min={0}
                                            value={preferences.lowStockThreshold}
                                            onChange={e => setPreferences(p => ({ ...p, lowStockThreshold: parseInt(e.target.value) || 0 }))}
                                        />
                                        <Form.Text className="text-muted">سيتم تنبيهك عندما يقل المخزون عن هذا العدد</Form.Text>
                                    </Form.Group>
                                </Col>
                                <Col md={6}>
                                    <Form.Group className="mb-3">
                                        <Form.Label className="fw-bold text-primary">المعمل الافتراضي</Form.Label>
                                        <Form.Select
                                            value={preferences.defaultLabId || ''}
                                            onChange={e => setPreferences(p => ({ ...p, defaultLabId: e.target.value }))}
                                        >
                                            <option value="">-- بدون معمل افتراضي --</option>
                                            {labs.map(lab => (
                                                <option key={lab.id} value={lab.id}>{lab.name}</option>
                                            ))}
                                        </Form.Select>
                                        <Form.Text className="text-muted">سيتم اختياره تلقائياً عند إرسال طلبات العدسات للمعامل.</Form.Text>
                                    </Form.Group>
                                </Col>
                            </Row>
                        </Card.Body>
                    </Card>
                </Tab>

                {/* Expense Categories */}
                <Tab eventKey="expenses" title={<><Banknote size={16} className="me-1" />تصنيفات المصروفات</>}>
                    <ExpenseCategoryManagement />
                </Tab>
            </Tabs>

            {/* DEMO SEEDING BUTTON (Super Admin Only) */}
            {userProfile?.role === 'super_admin' && (
                <Card className="shadow-sm border-0 border-top mt-4 mb-4" style={{ borderTopWidth: '4px !important', borderTopColor: '#0dcaf0 !important' }}>
                    <Card.Body>
                        <Alert variant="info" className="mb-0 d-flex flex-column flex-md-row align-items-md-center justify-content-between">
                            <div className="mb-3 mb-md-0">
                                <strong><DatabaseBackup size={20} className="me-2" />توليد بيانات العرض التجريبية (Demo Seeder)</strong>
                                <p className="mb-0 text-muted mt-1">يقوم هذا الزر بإنشاء شركة جديدة بالكامل (عيون) ممتلئة بـ 7 أشهر من الطلبات والعيادات والمصروفات لاستخدامها في العروض التوضيحية للعملاء بأمان تام.</p>
                            </div>
                            <Button variant="dark" onClick={handleSeedDemo} disabled={isSeeding} className="px-4 fw-bold">
                                {isSeeding ? "جاري التوليد (يرجى الانتظار)..." : "توليد بيانات Demo"}
                            </Button>
                        </Alert>
                    </Card.Body>
                </Card>
            )}
        </Container >
    );
};

export default Settings;
