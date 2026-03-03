import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Container, Card, Table, Button, Badge, Modal, Form, Row, Col } from 'react-bootstrap';
import { collection, getDocs, doc, setDoc, updateDoc, deleteDoc, serverTimestamp, query, where, addDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { createAuthUser, sendAuthPasswordReset } from '../../services/adminAuth';
import { Users, Plus, Edit, Shield, Trash2, Lock } from 'lucide-react';
import { toast } from 'react-toastify';
import { PERMISSIONS, DEFAULT_ROLES } from '../../constants/permissions';

const UserManagement = () => {
    // Auth & Permission Checks
    const { userProfile, currentUser } = useAuth();
    const [searchParams] = useSearchParams();

    // Clinics Context
    const queryClinicId = searchParams.get('clinicId');
    const queryClinicName = searchParams.get('clinicName');
    const isClinicMode = !!queryClinicId || userProfile?.role === 'clinic';
    const targetClinicId = queryClinicId || userProfile?.clinicId;

    // Determine target company (Super Admin can view others)
    const queryCompanyId = searchParams.get('companyId');
    const targetCompanyId = !isClinicMode && userProfile?.role === 'super_admin' ? (queryCompanyId || userProfile?.companyId) : userProfile?.companyId;

    const [users, setUsers] = useState([]);
    const [customRoles, setCustomRoles] = useState([]);
    const [branches, setBranches] = useState([]);
    const [labs, setLabs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        role: 'sales',
        branchId: '',
        labId: '',
        password: ''
    });

    // Initial Fetch
    useEffect(() => {
        if (isClinicMode && targetClinicId) {
            fetchUsers();
        } else if (targetCompanyId) {
            fetchCustomRoles();
            fetchBranches();
            fetchLabs();
            fetchUsers();
        }
    }, [targetCompanyId, isClinicMode, targetClinicId]);

    const fetchLabs = async () => {
        try {
            const q = collection(db, 'labs');
            const snap = await getDocs(query(q, where('companyId', '==', targetCompanyId)));
            setLabs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) { console.error("Error labs", e); }
    };

    const fetchCustomRoles = async () => {
        try {
            const q = collection(db, 'companies', targetCompanyId, 'roles');
            const snap = await getDocs(q);
            setCustomRoles(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) { console.error("Error fetching roles", e); }
    };

    const fetchBranches = async () => {
        try {
            const q = query(collection(db, 'branches'), where('companyId', '==', targetCompanyId));
            const snap = await getDocs(q);
            const branchList = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            setBranches(branchList);
        } catch (e) { console.error("Error fetching branches", e); }
    };

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const usersRef = collection(db, 'users');
            let q;
            if (isClinicMode) {
                if (!targetClinicId) return;
                q = query(usersRef, where('clinicId', '==', targetClinicId));
            } else {
                if (!targetCompanyId) return;
                q = query(usersRef, where('companyId', '==', targetCompanyId));
            }
            const querySnapshot = await getDocs(q);
            const usersList = querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setUsers(usersList);
        } catch (error) {
            console.error("Error fetching users:", error);
            toast.error("فشل تحميل بيانات المستخدمين");
        }
        setLoading(false);
    };

    const handleOpenModal = (user = null) => {
        const defaultRole = isClinicMode ? 'clinic' : 'sales';
        if (user) {
            setEditing(user);
            setFormData({
                name: user.name || '',
                email: user.email || '',
                role: user.role || defaultRole,
                branchId: user.branchId || '',
                labId: user.labId || '',
                password: ''
            });
        } else {
            setEditing(null);
            // Default to first branch if available
            const defaultBranch = branches.length > 0 ? branches[0].id : '';
            setFormData({ name: '', email: '', role: defaultRole, branchId: defaultBranch, labId: '', password: '' });
        }
        setShowModal(true);
    };

    const handleDelete = async (userId) => {
        if (!window.confirm("هل أنت متأكد من حذف هذا المستخدم؟ لا يمكن التراجع.")) return;

        try {
            await deleteDoc(doc(db, 'users', userId));
            toast.success("تم حذف المستخدم بنجاح");
            fetchUsers();
        } catch (error) {
            console.error("Error deleting user:", error);
            toast.error("فشل حذف المستخدم");
        }
    };

    const handlePasswordReset = async (email) => {
        if (!window.confirm(`هل تريد إرسال رابط إعادة تعيين كلمة المرور إلى ${email}؟`)) return;

        try {
            await sendAuthPasswordReset(email);
            toast.success("تم إرسال رابط إعادة التعيين بنجاح");
        } catch (error) {
            console.error("Error resetting password:", error);
            toast.error("فشل إرسال الرابط");
        }
    };

    const handleSave = async () => {
        if (!formData.name || !formData.email || (!editing && !formData.password)) {
            toast.error('البيانات الأساسية مطلوبة');
            return;
        }

        setLoading(true);
        try {
            // Determine Permissions
            let assignedPermissions = [];

            if (isClinicMode) {
                assignedPermissions = ['*'];
            } else {
                // Check if Custom Role
                const customRole = customRoles.find(r => r.id === formData.role);
                if (customRole) {
                    assignedPermissions = customRole.permissions || [];
                } else if (DEFAULT_ROLES[formData.role]) {
                    // System Role
                    assignedPermissions = DEFAULT_ROLES[formData.role];
                } else {
                    // Fallback (e.g. admin)
                    assignedPermissions = ['*'];
                }
            }

            // Find/Create Branch Logic (Not needed for clinics)
            let finalBranchId = formData.branchId;
            if (!isClinicMode && !finalBranchId) {
                // Fallback: Use Main Branch Logic
                const branchQuery = query(collection(db, 'branches'), where('companyId', '==', targetCompanyId));
                const branchSnap = await getDocs(branchQuery);

                if (branchSnap.empty) {
                    const brRef = await addDoc(collection(db, 'branches'), {
                        companyId: targetCompanyId,
                        name: 'الفرع الرئيسي',
                        createdAt: serverTimestamp()
                    });
                    finalBranchId = brRef.id;
                } else {
                    finalBranchId = branchSnap.docs[0].id;
                }
            }

            const userData = {
                name: formData.name,
                email: formData.email,
                role: formData.role,
                permissions: assignedPermissions, // Save Permissions
                updatedAt: serverTimestamp()
            };

            if (isClinicMode) {
                userData.clinicId = targetClinicId;
            } else {
                userData.companyId = targetCompanyId;
                userData.branchId = finalBranchId;
                userData.labId = formData.labId || null;
            }

            if (editing) {
                await updateDoc(doc(db, 'users', editing.id), userData);
                toast.success('تم تحديث بيانات المستخدم');
            } else {
                // 1. Create Auth User
                const authResult = await createAuthUser(formData.email, formData.password);
                if (!authResult.success) throw new Error(authResult.error);

                const newUid = authResult.uid;
                // 2. Create Firestore Doc
                await setDoc(doc(db, 'users', newUid), {
                    ...userData,
                    uid: newUid,
                    createdAt: serverTimestamp(),
                    createdBy: currentUser.uid
                });
                toast.success(`تم إنشاء المستخدم بنجاح!`);
            }
            setShowModal(false);
            fetchUsers();
        } catch (error) {
            console.error("Error saving user:", error);
            if (error.code === 'auth/email-already-in-use') {
                toast.error("البريد الإلكتروني مسجل بالفعل!");
            } else {
                toast.error('حدث خطأ أثناء الحفظ');
            }
        } finally {
            setLoading(false);
        }
    };

    // Combine System Roles + Custom Roles for dropdown
    const systemRoles = isClinicMode
        ? [{ value: 'clinic', label: 'طبيب / عيادة (Clinic)' }]
        : [
            { value: 'admin', label: 'مدير (Admin)' },
            { value: 'sales', label: 'مبيعات (Sales)' },
            { value: 'stock', label: 'أمين مخزن (Stock)' },
            { value: 'reporter', label: 'تقارير (Reports)' },
            { value: 'lab', label: 'مسئول معمل (Lab Manager)' },
        ];

    const selectedRoleData = systemRoles.find(r => r.value === formData.role) || customRoles.find(r => r.id === formData.role);
    const isLabRole = !isClinicMode && (formData.role === 'lab' || (selectedRoleData?.permissions?.includes('lab.view')));

    return (
        <Container fluid className="p-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h3 className="mb-0">
                    <Users size={24} className="me-2 text-primary" />
                    إدارة المستخدمين {isClinicMode && queryClinicName ? ` - ${queryClinicName}` : ''}
                </h3>
                <Button onClick={() => handleOpenModal()}>
                    <Plus size={18} className="me-2" />
                    إضافة موظف
                </Button>
            </div>

            <Card className="shadow-sm border-0">
                <Card.Body className="p-0">
                    <Table hover responsive className="mb-0 align-middle">
                        <thead className="table-light">
                            <tr>
                                <th>اسم الموظف</th>
                                <th>البريد الإلكتروني</th>
                                <th>الدور / الصلاحية</th>
                                {!isClinicMode && <th>الفرع</th>}
                                <th>الحالة</th>
                                <th>إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map(user => (
                                <tr key={user.id}>
                                    <td><div className="fw-bold">{user.name}</div></td>
                                    <td>{user.email}</td>
                                    <td>
                                        {/* Display Role Label */}
                                        {systemRoles.find(r => r.value === user.role)?.label ||
                                            customRoles.find(r => r.id === user.role)?.name ||
                                            <Badge bg="secondary">{user.role}</Badge>}
                                    </td>
                                    {!isClinicMode && (
                                        <td>
                                            {branches.find(b => b.id === user.branchId)?.name || <span className="text-muted">-</span>}
                                        </td>
                                    )}
                                    <td><Badge bg="success">نشط</Badge></td>
                                    <td>
                                        <Button variant="light" size="sm" className="text-primary" onClick={() => handleOpenModal(user)}><Edit size={16} /></Button>
                                        <Button variant="light" size="sm" className="text-danger ms-1" onClick={() => handleDelete(user.id)}><Trash2 size={16} /></Button>
                                        <Button variant="light" size="sm" className="text-warning ms-1" onClick={() => handlePasswordReset(user.email)}><Lock size={16} /></Button>
                                    </td>
                                </tr>
                            ))}
                            {users.length === 0 && !loading && (
                                <tr>
                                    <td colSpan="6" className="text-center py-4 text-muted">لا يوجد موظفين مسجلين حالياً</td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </Card.Body>
            </Card>

            <Modal show={showModal} onHide={() => setShowModal(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>{editing ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد'}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Form>
                        <Form.Group className="mb-3">
                            <Form.Label>الاسم</Form.Label>
                            <Form.Control type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label>البريد الإلكتروني</Form.Label>
                            <Form.Control type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} disabled={!!editing} />
                        </Form.Group>
                        {!editing && (
                            <Form.Group className="mb-3">
                                <Form.Label>كلمة المرور</Form.Label>
                                <Form.Control type="password" value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })} />
                            </Form.Group>
                        )}

                        <Row>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>الدور (الصلاحيات)</Form.Label>
                                    <Form.Select value={formData.role} onChange={e => setFormData({ ...formData, role: e.target.value })}>
                                        <optgroup label="أدوار النظام">
                                            {systemRoles.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                                        </optgroup>
                                        {customRoles.length > 0 && !isClinicMode && (
                                            <optgroup label="أدوار مخصصة">
                                                {customRoles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                                            </optgroup>
                                        )}
                                    </Form.Select>
                                </Form.Group>
                            </Col>
                            {!isClinicMode && (
                                <Col md={6}>
                                    <Form.Group className="mb-3">
                                        <Form.Label>الفرع</Form.Label>
                                        <Form.Select value={formData.branchId} onChange={e => setFormData({ ...formData, branchId: e.target.value })}>
                                            <option value="">-- اختر الفرع --</option>
                                            {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                        </Form.Select>
                                    </Form.Group>
                                </Col>
                            )}
                            {isLabRole && (
                                <Col md={12}>
                                    <Form.Group className="mb-3">
                                        <Form.Label className="text-primary fw-bold">تبعاً للمعمل (Lab ID)</Form.Label>
                                        <Form.Select
                                            value={formData.labId || ''}
                                            onChange={e => setFormData({ ...formData, labId: e.target.value })}
                                            required
                                        >
                                            <option value="">-- اختر المعمل --</option>
                                            {labs.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                                        </Form.Select>
                                        <Form.Text className="text-muted small">هذا المستخدم سيرى فقط الطلبات المسندة لهذا المعمل.</Form.Text>
                                    </Form.Group>
                                </Col>
                            )}
                        </Row>

                    </Form>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowModal(false)}>إلغاء</Button>
                    <Button variant="primary" onClick={handleSave}>حفظ</Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default UserManagement;
