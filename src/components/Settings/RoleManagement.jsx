import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Modal, Form, Badge, Row, Col } from 'react-bootstrap';
import { collection, query, getDocs, addDoc, updateDoc, doc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Shield, Plus, Edit, Trash2, Check, Lock } from 'lucide-react';
import { toast } from 'react-toastify';
import { PERMISSIONS, PERMISSION_LABELS, DEFAULT_ROLES } from '../../constants/permissions';

const RoleManagement = () => {
    const { userProfile, currentUser } = useAuth();
    const [customRoles, setCustomRoles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [formData, setFormData] = useState({ name: '', permissions: [] });
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchCustomRoles();
        }
    }, [userProfile]);

    const fetchCustomRoles = async () => {
        setLoading(true);
        try {
            const rolesRef = collection(db, 'companies', userProfile.companyId, 'roles');
            const snap = await getDocs(rolesRef);
            setCustomRoles(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (error) {
            console.error("Error fetching roles:", error);
            // toast.error("فشل تحميل الأدوار المخصصة"); 
            // Silent fail is fine if collection empty
        }
        setLoading(false);
    };

    const handleOpenModal = (role = null) => {
        if (role) {
            setEditing(role);
            setFormData({
                name: role.name,
                permissions: role.permissions || []
            });
        } else {
            setEditing(null);
            setFormData({ name: '', permissions: [] });
        }
        setShowModal(true);
    };

    const handlePermissionToggle = (perm) => {
        setFormData(prev => {
            const exists = prev.permissions.includes(perm);
            if (exists) {
                return { ...prev, permissions: prev.permissions.filter(p => p !== perm) };
            } else {
                return { ...prev, permissions: [...prev.permissions, perm] };
            }
        });
    };

    const handleSelectAll = () => {
        if (formData.permissions.length === Object.keys(PERMISSIONS).length) {
            setFormData(prev => ({ ...prev, permissions: [] }));
        } else {
            setFormData(prev => ({ ...prev, permissions: Object.values(PERMISSIONS) }));
        }
    };

    const handleSave = async () => {
        if (!formData.name) {
            toast.error("اسم الدور مطلوب");
            return;
        }
        if (formData.permissions.length === 0) {
            toast.error("يجب اختيار صلاحية واحدة على الأقل");
            return;
        }

        setSubmitting(true);
        try {
            const roleData = {
                name: formData.name,
                permissions: formData.permissions,
                updatedAt: serverTimestamp(),
                isCustom: true
            };

            const rolesRef = collection(db, 'companies', userProfile.companyId, 'roles');

            if (editing) {
                await updateDoc(doc(rolesRef, editing.id), roleData);
                toast.success("تم تحديث الدور");
            } else {
                await addDoc(rolesRef, {
                    ...roleData,
                    createdAt: serverTimestamp(),
                    createdBy: currentUser.uid
                });
                toast.success("تم إضافة الدور الجديد");
            }
            setShowModal(false);
            fetchCustomRoles();
        } catch (error) {
            console.error("Error saving role:", error);
            toast.error("حدث خطأ أثناء الحفظ");
        }
        setSubmitting(false);
    };

    const handleDelete = async (id) => {
        if (!window.confirm("هل أنت متأكد من حذف هذا الدور؟ قد يتأثر المستخدمون المرتبطون به.")) return;
        try {
            await deleteDoc(doc(db, 'companies', userProfile.companyId, 'roles', id));
            toast.success("تم حذف الدور");
            fetchCustomRoles();
        } catch (error) {
            console.error("Error deleting role:", error);
            toast.error("فشل الحذف");
        }
    };

    // Render grouped permissions
    const renderPermissionGroups = () => {
        // Group logic: Permissions are 'group.action'
        const groups = {};
        Object.values(PERMISSIONS).forEach(perm => {
            const groupName = perm.split('.')[0];
            if (!groups[groupName]) groups[groupName] = [];
            groups[groupName].push(perm);
        });

        // Map group keys to readable titles
        const groupTitles = {
            sales: 'المبيعات والعملاء',
            customers: 'إدارة العملاء',
            inventory: 'المخزون والمنتجات',
            dashboard: 'لوحة التحكم',
            reports: 'التقارير',
            operations: 'العمليات اليومية',
            settings: 'الإعدادات والنظام',
            users: 'الموظفين'
        };

        return Object.keys(groups).map(groupKey => (
            <div key={groupKey} className="mb-4">
                <h6 className="text-primary border-bottom pb-2 mb-3">
                    {groupTitles[groupKey] || groupKey.toUpperCase()}
                </h6>
                <Row>
                    {groups[groupKey].map(perm => (
                        <Col md={6} key={perm} className="mb-2">
                            <Form.Check
                                type="checkbox"
                                id={`perm-${perm}`}
                                label={PERMISSION_LABELS[perm] || perm}
                                checked={formData.permissions.includes(perm)}
                                onChange={() => handlePermissionToggle(perm)}
                            />
                        </Col>
                    ))}
                </Row>
            </div>
        ));
    };

    return (
        <Card className="shadow-sm border-0 mt-3">
            <Card.Body>
                <div className="d-flex justify-content-between align-items-center mb-4">
                    <h5 className="mb-0 text-primary">
                        <Shield size={20} className="me-2" />
                        الأدوار والصلاحيات
                    </h5>
                    <Button variant="success" size="sm" onClick={() => handleOpenModal()}>
                        <Plus size={16} className="me-1" />
                        إضافة دور جديد
                    </Button>
                </div>

                <Table responsive hover className="align-middle">
                    <thead className="table-light">
                        <tr>
                            <th>اسم الدور</th>
                            <th>نوع الدور</th>
                            <th>الصلاحيات</th>
                            <th>إجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        {/* System Roles (Read Only) */}
                        {Object.entries(DEFAULT_ROLES).map(([key, perms]) => (
                            <tr key={key} className="bg-light">
                                <td className="fw-bold">
                                    {key === 'admin' ? 'مدير النظام (Admin)' :
                                        key === 'sales' ? 'مبيعات (Sales default)' :
                                            key === 'stock' ? 'مخازن (Stock default)' :
                                                key === 'reporter' ? 'تقارير (Reporter default)' : key}
                                </td>
                                <td><Badge bg="secondary">نظام افتراضي</Badge></td>
                                <td>
                                    <small className="text-muted">
                                        {key === 'admin' ? 'جميع الصلاحيات (Full Access)' :
                                            `${perms.length} صلاحيات محددة`}
                                    </small>
                                </td>
                                <td>
                                    <Lock size={16} className="text-muted" title="لا يمكن التعديل" />
                                </td>
                            </tr>
                        ))}

                        {/* Custom Roles */}
                        {customRoles.map(role => (
                            <tr key={role.id}>
                                <td className="fw-bold text-primary">{role.name}</td>
                                <td><Badge bg="info">مخصص (Custom)</Badge></td>
                                <td>
                                    <small>{role.permissions?.length || 0} صلاحيات</small>
                                </td>
                                <td>
                                    <Button variant="light" size="sm" className="text-primary me-1" onClick={() => handleOpenModal(role)}>
                                        <Edit size={16} />
                                    </Button>
                                    <Button variant="light" size="sm" className="text-danger" onClick={() => handleDelete(role.id)}>
                                        <Trash2 size={16} />
                                    </Button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </Table>

                {/* Modal */}
                <Modal show={showModal} onHide={() => setShowModal(false)} size="lg" centered>
                    <Modal.Header closeButton>
                        <Modal.Title>{editing ? 'تعديل الدور والصلاحيات' : 'إضافة دور جديد'}</Modal.Title>
                    </Modal.Header>
                    <Modal.Body style={{ maxHeight: '70vh', overflowY: 'auto' }}>
                        <Form>
                            <Form.Group className="mb-4">
                                <Form.Label>اسم الدور <span className="text-danger">*</span></Form.Label>
                                <Form.Control
                                    type="text"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="مثال: مدير مبيعات، مشرف مخازن..."
                                />
                            </Form.Group>

                            <div className="d-flex justify-content-between align-items-center mb-3">
                                <h6 className="mb-0 fw-bold">تحديد الصلاحيات</h6>
                                <Button variant="link" size="sm" onClick={handleSelectAll}>تحديد الكل / إلغاء</Button>
                            </div>

                            <div className="bg-light p-3 rounded">
                                {renderPermissionGroups()}
                            </div>
                        </Form>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setShowModal(false)}>إلغاء</Button>
                        <Button variant="primary" onClick={handleSave} disabled={submitting}>
                            {submitting ? 'جاري الحفظ...' : 'حفظ الصلاحيات'}
                        </Button>
                    </Modal.Footer>
                </Modal>
            </Card.Body>
        </Card>
    );
};

export default RoleManagement;
