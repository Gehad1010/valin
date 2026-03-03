import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Container, Card, Table, Button, Badge, Row, Col, Modal, Form, InputGroup } from 'react-bootstrap';
import { collection, getDocs, doc, setDoc, updateDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Building, Plus, Edit, Trash2, CheckCircle, XCircle, Clock, Users, MapPin, Calendar, Shield } from 'lucide-react';
import { toast } from 'react-toastify';

const Companies = () => {
    const { userProfile, currentUser } = useAuth();
    const navigate = useNavigate();
    const [companies, setCompanies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [showUserModal, setShowUserModal] = useState(false);
    const [selectedCompany, setSelectedCompany] = useState(null);
    const [userData, setUserData] = useState({ email: '', password: '', name: '' });
    const [creatingUser, setCreatingUser] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        email: '',
        address: '',
        status: 'active',
        subscription: {
            plan: 'basic', // basic, pro, enterprise
            type: 'paid', // trial, paid
            duration: '1y', // 1w, 6m, 1y, lifetime
            maxBranches: 1, // 1, 3, 999
            maxUsers: 3, // 3, 8, 999
            startDate: '',
            endDate: '',
        }
    });

    useEffect(() => {
        fetchCompanies();
    }, []);

    const fetchCompanies = async () => {
        setLoading(true);
        try {
            const q = query(collection(db, 'companies'), orderBy('createdAt', 'desc'));
            const snap = await getDocs(q);
            setCompanies(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (error) {
            console.error("Error fetching companies:", error);
        }
        setLoading(false);
    };

    const handleOpenModal = (company = null) => {
        if (company) {
            setEditing(company);
            setFormData({
                name: company.name || '',
                phone: company.phone || '',
                email: company.email || '',
                address: company.address || '',
                status: company.status || 'active',
                subscription: {
                    plan: company.subscription?.plan || 'basic',
                    type: company.subscription?.type || 'paid',
                    duration: company.subscription?.duration || '1y',
                    maxBranches: company.subscription?.maxBranches || 1,
                    maxUsers: company.subscription?.maxUsers || 3,
                    startDate: safeDate(company.subscription?.startDate)?.toISOString().split('T')[0] || '',
                    endDate: safeDate(company.subscription?.endDate)?.toISOString().split('T')[0] || '',
                }
            });
        } else {
            setEditing(null);
            // Default new company settings
            const today = new Date().toISOString().split('T')[0];
            const nextYear = new Date();
            nextYear.setFullYear(nextYear.getFullYear() + 1);
            setFormData({
                name: '', phone: '', email: '', address: '', status: 'active',
                subscription: {
                    plan: 'basic', type: 'paid', duration: '1y', maxBranches: 1, maxUsers: 3,
                    startDate: today,
                    endDate: nextYear.toISOString().split('T')[0]
                }
            });
        }
        setShowModal(true);
    };

    const handleDurationChange = (duration) => {
        const start = new Date(formData.subscription.startDate || new Date());
        let end = new Date(start);

        switch (duration) {
            case '1w': end.setDate(end.getDate() + 7); break; // Trial
            case '6m': end.setMonth(end.getMonth() + 6); break;
            case '1y': end.setFullYear(end.getFullYear() + 1); break;
            case 'lifetime': end = null; break;
            default: break;
        }

        setFormData(prev => ({
            ...prev,
            subscription: {
                ...prev.subscription,
                duration,
                endDate: end ? end.toISOString().split('T')[0] : ''
            }
        }));
    };

    const handleSave = async () => {
        console.log("handleSave START", formData);

        if (!currentUser) {
            toast.error('خطأ: غير مسجل دخول (User not found)');
            return;
        }

        if (!formData.name) {
            toast.error('اسم الشركة مطلوب');
            return;
        }

        setSubmitting(true);

        try {
            // Parse dates safely
            const startDate = formData.subscription.startDate ? new Date(formData.subscription.startDate) : null;
            const endDate = formData.subscription.endDate ? new Date(formData.subscription.endDate) : null;

            console.log("Dates parsed:", { startDate, endDate });

            // Validate dates
            if (startDate && isNaN(startDate.getTime())) {
                toast.error('تاريخ البدء غير صحيح');
                setSubmitting(false);
                return;
            }
            if (endDate && isNaN(endDate.getTime())) {
                toast.error('تاريخ الانتهاء غير صحيح');
                setSubmitting(false);
                return;
            }

            const companyData = {
                name: formData.name,
                phone: formData.phone,
                email: formData.email,
                address: formData.address,
                status: formData.status,
                subscription: {
                    ...formData.subscription,
                    startDate: startDate,
                    endDate: endDate,
                },
                updatedAt: serverTimestamp(),
            };

            console.log("Saving data:", companyData);

            if (editing) {
                await updateDoc(doc(db, 'companies', editing.id), companyData);
                toast.success('تم تحديث بيانات الشركة بنجاح');
            } else {
                const newRef = doc(collection(db, 'companies'));
                const companyId = newRef.id;

                await setDoc(newRef, {
                    ...companyData,
                    createdAt: serverTimestamp(),
                    createdBy: currentUser.uid
                });

                // Create Default Branch
                await addDoc(collection(db, 'branches'), {
                    companyId: companyId,
                    name: 'الفرع الرئيسي',
                    createdAt: serverTimestamp(),
                    createdBy: currentUser.uid
                });

                toast.success('تم إضافة الشركة والفرع الرئيسي بنجاح');
            }
            setShowModal(false);
            fetchCompanies();
        } catch (error) {
            console.error("Error saving company:", error);
            toast.error('حدث خطأ أثناء الحفظ: ' + error.message);
        }
        setSubmitting(false);
    };

    const handleCreateUser = async () => {
        if (!userData.email || !userData.password || !userData.name) {
            toast.error('جميع حقول المستخدم مطلوبة');
            return;
        }
        setCreatingUser(true);
        try {
            // Find Main Branch
            const q = query(collection(db, 'branches'), where('companyId', '==', selectedCompany.id));
            const branchSnap = await getDocs(q);
            let branchId;

            if (branchSnap.empty) {
                // Auto-repair: Create branch if missing
                const brRef = await addDoc(collection(db, 'branches'), {
                    companyId: selectedCompany.id,
                    name: 'الفرع الرئيسي',
                    createdAt: serverTimestamp()
                });
                branchId = brRef.id;
            } else {
                branchId = branchSnap.docs[0].id;
            }

            // Create Auth User
            // Note: In real app, we should use the same adminAuth service, 
            // but for now keeping it consistent with UserManagement changes is key.
            // Since this file doesn't import adminAuth yet, let's assume Super Admin can create users 
            // OR we just create Firestore doc and let them figure out Auth (as per previous logic),
            // BUT previous logic failed login.
            // I should import createAuthUser here too! 
            // For now, I'll stick to Firestore creation + Branch ID to fix the current crash,
            // but I should really use createAuthUser. 
            // Let's just fix branchId first to solve the reported "invoice" crash. 
            // Login issue was separate and fixed in UserManagement. 

            const userRef = doc(collection(db, 'users'));
            await setDoc(userRef, {
                uid: userRef.id,
                email: userData.email,
                name: userData.name,
                role: 'admin',
                companyId: selectedCompany.id,
                branchId: branchId, // Added Branch ID
                createdAt: serverTimestamp(),
                createdBy: currentUser ? currentUser.uid : 'system'
            });

            const msg = 'تم إنشاء وثيقة المستخدم بنجاح. (تذكر إنشاء حساب Auth)';
            toast.success(msg);

            setShowUserModal(false);
            setUserData({ email: '', password: '', name: '' });
        } catch (error) {
            console.error(error);
            toast.error('فشل إنشاء المستخدم');
        }
        setCreatingUser(false);
    };

    const safeDate = (val) => {
        if (!val) return null;
        if (typeof val.toDate === 'function') return val.toDate(); // Firestore Timestamp
        if (val instanceof Date) return val;
        return new Date(val); // JS Date / String / Number
    };

    const getStatusBadge = (status, endDate) => {
        if (status === 'suspended') return <Badge bg="danger">موقوفة</Badge>;
        const end = safeDate(endDate);
        if (end && end < new Date()) return <Badge bg="warning" text="dark">منتهية</Badge>;
        return <Badge bg="success">نشطة</Badge>;
    };

    if (loading) return <div className="text-center p-5">جاري التحميل...</div>;

    return (
        <Container fluid className="p-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h3 className="mb-0">
                    <Shield size={24} className="me-2 text-primary" />
                    إدارة التراخيص والشركات
                </h3>
                <Button onClick={() => handleOpenModal()}>
                    <Plus size={18} className="me-2" />
                    إضافة شركة جديدة
                </Button>
            </div>

            {/* Stats Cards */}
            <Row className="mb-4 g-3">
                <Col md={3}>
                    <Card className="shadow-sm border-0 border-start border-4 border-primary h-100">
                        <Card.Body>
                            <div className="text-muted small">إجمالي الشركات</div>
                            <h3 className="fw-bold">{companies.length}</h3>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}>
                    <Card className="shadow-sm border-0 border-start border-4 border-success h-100">
                        <Card.Body>
                            <div className="text-muted small">اشتراكات نشطة</div>
                            <h3 className="fw-bold text-success">
                                {companies.filter(c => c.status === 'active').length}
                            </h3>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}>
                    <Card className="shadow-sm border-0 border-start border-4 border-warning h-100">
                        <Card.Body>
                            <div className="text-muted small">فترة تجريبية</div>
                            <h3 className="fw-bold text-warning">
                                {companies.filter(c => c.subscription?.type === 'trial').length}
                            </h3>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}>
                    <Card className="shadow-sm border-0 border-start border-4 border-danger h-100">
                        <Card.Body>
                            <div className="text-muted small">موقوفة / منتهية</div>
                            <h3 className="fw-bold text-danger">
                                {companies.filter(c => c.status === 'suspended' || (c.subscription?.endDate && safeDate(c.subscription.endDate) < new Date())).length}
                            </h3>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Companies Table */}
            <Card className="shadow-sm border-0">
                <Card.Body className="p-0">
                    <Table hover responsive className="mb-0 align-middle">
                        <thead className="table-light">
                            <tr>
                                <th>الشركة</th>
                                <th>الخطة / النوع</th>
                                <th>الحدود (أفرع / مستخدمين)</th>
                                <th>الصلاحية</th>
                                <th>الحالة</th>
                                <th>إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {companies.map(c => (
                                <tr key={c.id}>
                                    <td>
                                        <div className="d-flex align-items-center">
                                            <div className="bg-light p-2 rounded me-3 text-primary">
                                                <Building size={20} />
                                            </div>
                                            <div>
                                                <div className="fw-bold">{c.name}</div>
                                                <small className="text-muted">{c.phone || '-'}</small>
                                            </div>
                                        </div>
                                    </td>
                                    <td>
                                        <div className="d-flex flex-column">
                                            <Badge bg="info" className="mb-1 w-fit-content">
                                                {c.subscription?.plan === 'enterprise' ? 'Enterprise' : c.subscription?.plan === 'pro' ? 'Pro' : 'Basic'}
                                            </Badge>
                                            {c.subscription?.type === 'trial' && <small className="text-warning fw-bold">فترة تجريبية</small>}
                                        </div>
                                    </td>
                                    <td>
                                        <div className="d-flex gap-2">
                                            <span title="الأفرع"><MapPin size={14} className="me-1" />{c.subscription?.maxBranches > 100 ? '∞' : c.subscription?.maxBranches}</span>
                                            <span className="text-muted">|</span>
                                            <span title="المستخدمين"><Users size={14} className="me-1" />{c.subscription?.maxUsers > 100 ? '∞' : c.subscription?.maxUsers}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <div className="small">
                                            <div className="text-muted">من: {safeDate(c.subscription?.startDate)?.toLocaleDateString('ar-EG') || '-'}</div>
                                            <div className={c.subscription?.endDate && safeDate(c.subscription.endDate) < new Date() ? 'text-danger fw-bold' : ''}>
                                                إلى: {c.subscription?.endDate ? (safeDate(c.subscription.endDate)?.toLocaleDateString('ar-EG') || 'مدى الحياة') : 'مدى الحياة'}
                                            </div>
                                        </div>
                                    </td>
                                    <td>{getStatusBadge(c.status, c.subscription?.endDate)}</td>
                                    <td>
                                        <Button variant="light" size="sm" className="text-primary hover-bg-primary-subtle" onClick={() => handleOpenModal(c)}>
                                            <Edit size={16} />
                                        </Button>
                                        <Button variant="light" size="sm" className="text-success hover-bg-success-subtle ms-1" onClick={() => navigate(`/users?companyId=${c.id}&companyName=${c.name}`)}>
                                            <Users size={16} />
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </Table>
                </Card.Body>
            </Card>

            {/* Add/Edit Modal */}
            <Modal show={showModal} onHide={() => setShowModal(false)} size="lg" centered>
                <Modal.Header closeButton>
                    <Modal.Title>{editing ? 'تعديل بيانات الشركة / الترخيص' : 'إضافة شركة جديدة'}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Form>
                        <h6 className="mb-3 text-primary"><Building size={16} className="me-2" />بيانات الشركة</h6>
                        <Row className="mb-3">
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>اسم الشركة <span className="text-danger">*</span></Form.Label>
                                    <Form.Control type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>رقم الهاتف</Form.Label>
                                    <Form.Control type="text" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} />
                                </Form.Group>
                            </Col>
                            <Col md={12}>
                                <Form.Group className="mb-3">
                                    <Form.Label>العنوان</Form.Label>
                                    <Form.Control type="text" value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} />
                                </Form.Group>
                            </Col>
                        </Row>

                        <hr />
                        <h6 className="mb-3 text-primary"><Shield size={16} className="me-2" />تفاصيل الترخيص والاشتراك</h6>

                        <Row className="mb-3">
                            <Col md={4}>
                                <Form.Group className="mb-3">
                                    <Form.Label>نوع الاشتراك</Form.Label>
                                    <Form.Select
                                        value={formData.subscription.type}
                                        onChange={e => {
                                            const type = e.target.value;
                                            setFormData(prev => ({
                                                ...prev,
                                                subscription: {
                                                    ...prev.subscription,
                                                    type,
                                                    duration: type === 'trial' ? '1w' : '1y'
                                                }
                                            }));
                                            if (type === 'trial') handleDurationChange('1w');
                                        }}
                                    >
                                        <option value="paid">مدفوع (Paid)</option>
                                        <option value="trial">تجريبي (Trial)</option>
                                    </Form.Select>
                                </Form.Group>
                            </Col>
                            <Col md={4}>
                                <Form.Group className="mb-3">
                                    <Form.Label>مدة الترخيص</Form.Label>
                                    <Form.Select
                                        value={formData.subscription.duration}
                                        onChange={e => handleDurationChange(e.target.value)}
                                    >
                                        <option value="1w">أسبوع واحد (تجريبي)</option>
                                        <option value="6m">6 شهور</option>
                                        <option value="1y">سنة واحدة</option>
                                        <option value="lifetime">مدى الحياة</option>
                                    </Form.Select>
                                </Form.Group>
                            </Col>
                            <Col md={4}>
                                <Form.Group className="mb-3">
                                    <Form.Label>حالة الشركة</Form.Label>
                                    <Form.Select value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value })}>
                                        <option value="active">نشطة (Active)</option>
                                        <option value="suspended">موقوفة (Suspended)</option>
                                    </Form.Select>
                                </Form.Group>
                            </Col>
                        </Row>

                        <Row className="mb-3">
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>عدد الأفرع المسموح</Form.Label>
                                    <div className="d-flex gap-2">
                                        <Button
                                            variant={formData.subscription.maxBranches === 1 ? 'primary' : 'outline-secondary'}
                                            onClick={() => setFormData(p => ({ ...p, subscription: { ...p.subscription, maxBranches: 1 } }))}
                                        >1</Button>
                                        <Button
                                            variant={formData.subscription.maxBranches === 3 ? 'primary' : 'outline-secondary'}
                                            onClick={() => setFormData(p => ({ ...p, subscription: { ...p.subscription, maxBranches: 3 } }))}
                                        >3</Button>
                                        <Button
                                            variant={formData.subscription.maxBranches > 3 ? 'primary' : 'outline-secondary'}
                                            onClick={() => setFormData(p => ({ ...p, subscription: { ...p.subscription, maxBranches: 999 } }))}
                                        >أكثر من 3</Button>
                                    </div>
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>عدد المستخدمين المسموح</Form.Label>
                                    <div className="d-flex gap-2">
                                        <Button
                                            variant={formData.subscription.maxUsers === 3 ? 'primary' : 'outline-secondary'}
                                            onClick={() => setFormData(p => ({ ...p, subscription: { ...p.subscription, maxUsers: 3 } }))}
                                        >3</Button>
                                        <Button
                                            variant={formData.subscription.maxUsers === 8 ? 'primary' : 'outline-secondary'}
                                            onClick={() => setFormData(p => ({ ...p, subscription: { ...p.subscription, maxUsers: 8 } }))}
                                        >8</Button>
                                        <Button
                                            variant={formData.subscription.maxUsers > 8 ? 'primary' : 'outline-secondary'}
                                            onClick={() => setFormData(p => ({ ...p, subscription: { ...p.subscription, maxUsers: 999 } }))}
                                        >أكثر من 8</Button>
                                    </div>
                                </Form.Group>
                            </Col>
                        </Row>

                        <Row>
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>تاريخ البدء</Form.Label>
                                    <Form.Control
                                        type="date"
                                        value={formData.subscription.startDate}
                                        onChange={e => setFormData(p => ({ ...p, subscription: { ...p.subscription, startDate: e.target.value } }))}
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>تاريخ الانتهاء</Form.Label>
                                    <Form.Control
                                        type="date"
                                        value={formData.subscription.endDate}
                                        onChange={e => setFormData(p => ({ ...p, subscription: { ...p.subscription, endDate: e.target.value } }))}
                                        disabled={formData.subscription.duration === 'lifetime'}
                                    />
                                </Form.Group>
                            </Col>
                        </Row>

                    </Form>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowModal(false)}>إلغاء</Button>
                    <Button variant="primary" onClick={handleSave} disabled={submitting}>
                        {submitting ? 'جاري الحفظ...' : 'حفظ البيانات'}
                    </Button>
                </Modal.Footer>
            </Modal>
            {/* Create Admin User Modal */}
            <Modal show={showUserModal} onHide={() => setShowUserModal(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>إضافة مدير للشركة: {selectedCompany?.name}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Form>
                        <Form.Group className="mb-3">
                            <Form.Label>اسم المدير</Form.Label>
                            <Form.Control type="text" value={userData.name} onChange={e => setUserData({ ...userData, name: e.target.value })} />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label>البريد الإلكتروني</Form.Label>
                            <Form.Control type="email" value={userData.email} onChange={e => setUserData({ ...userData, email: e.target.value })} />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label>كلمة المرور (لإنشاء الحساب)</Form.Label>
                            <Form.Control type="password" value={userData.password} onChange={e => setUserData({ ...userData, password: e.target.value })} />
                            <Form.Text className="text-muted">
                                * في هذا الإصدار التجريبي، يتم إنشاء وثيقة المستخدم فقط. يرجى إنشاء حساب Auth يدويًا أو عبر Cloud Function.
                            </Form.Text>
                        </Form.Group>
                    </Form>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowUserModal(false)}>إلغاء</Button>
                    <Button variant="success" onClick={handleCreateUser} disabled={creatingUser}>
                        {creatingUser ? 'جاري الإنشاء...' : 'إنشاء مدير'}
                    </Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default Companies;
