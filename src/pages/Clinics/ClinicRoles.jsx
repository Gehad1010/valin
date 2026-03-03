import React, { useState, useEffect } from 'react';
import { Container, Card, Table, Button, Modal, Form, Badge, Row, Col } from 'react-bootstrap';
import { collection, getDocs, doc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Shield, Plus, Edit, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { PERMISSIONS, PERMISSION_LABELS } from '../../constants/permissions';

const ClinicRoles = () => {
    const { userProfile } = useAuth();
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);

    const [formData, setFormData] = useState({
        name: '',
        permissions: []
    });
    const [submitting, setSubmitting] = useState(false);

    // Grouping Clinic Permissions for the UI Checkboxes
    const permissionsMap = {
        'الرئيسية والمواعيد': [
            PERMISSIONS.CLINIC_VIEW_DASHBOARD,
            PERMISSIONS.CLINIC_MANAGE_APPOINTMENTS
        ],
        'العمليات الطبية (EMR)': [
            PERMISSIONS.CLINIC_VIEW_EMR
        ],
        'الحسابات والإدارة': [
            PERMISSIONS.CLINIC_MANAGE_EXPENSES,
            PERMISSIONS.CLINIC_DAILY_CLOSE,
            PERMISSIONS.CLINIC_MANAGE_EQUIPMENT
        ],
        'تقارير وإعدادات': [
            PERMISSIONS.CLINIC_VIEW_REPORTS,
            PERMISSIONS.CLINIC_MANAGE_STAFF,
            PERMISSIONS.CLINIC_MANAGE_SETTINGS
        ]
    };

    useEffect(() => {
        if (userProfile?.clinicId) {
            fetchRoles();
        }
    }, [userProfile?.clinicId]);

    const fetchRoles = async () => {
        setLoading(true);
        try {
            // Fetch custom clinic roles stored under the specific clinic
            const q = collection(db, 'clinics', userProfile.clinicId, 'roles');
            const snap = await getDocs(q);
            setRoles(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        } catch (error) {
            console.error("Error fetching clinic roles:", error);
            toast.error("فشل تحميل قائمة الأدوار");
        }
        setLoading(false);
    };

    const handleShowModal = (role = null) => {
        if (role) {
            setEditing(role.id);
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

    const handleCloseModal = () => {
        setShowModal(false);
        setEditing(null);
    };

    const handlePermissionToggle = (permissionId) => {
        setFormData(prev => {
            const perms = [...prev.permissions];
            if (perms.includes(permissionId)) {
                return { ...prev, permissions: perms.filter(p => p !== permissionId) };
            } else {
                perms.push(permissionId);
                return { ...prev, permissions: perms };
            }
        });
    };

    const handleSelectAllGroup = (groupPerms, checked) => {
        setFormData(prev => {
            let newPerms = [...prev.permissions];
            if (checked) {
                // add all in group that aren't already there
                groupPerms.forEach(p => {
                    if (!newPerms.includes(p)) newPerms.push(p);
                });
            } else {
                // remove all in group
                newPerms = newPerms.filter(p => !groupPerms.includes(p));
            }
            return { ...prev, permissions: newPerms };
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.name.trim()) return toast.error("يرجى إدخال اسم الدور");
        if (formData.permissions.length === 0) return toast.warning("يرجى تحديد صلاحية واحدة على الأقل");

        setSubmitting(true);
        try {
            const roleId = editing || formData.name.toLowerCase().replace(/\s+/g, '_') + '_' + Date.now();
            const roleRef = doc(db, 'clinics', userProfile.clinicId, 'roles', roleId);

            await setDoc(roleRef, {
                name: formData.name.trim(),
                permissions: formData.permissions,
                updatedAt: serverTimestamp(),
                ...(editing ? {} : { createdAt: serverTimestamp() })
            }, { merge: true });

            toast.success(editing ? "تم تحديث الصلاحيات بنجاح" : "تم إضافة الدور بنجاح");
            fetchRoles();
            handleCloseModal();
        } catch (error) {
            console.error("Error saving role:", error);
            toast.error("حدث خطأ أثناء حفظ الصلاحيات");
        }
        setSubmitting(false);
    };

    const handleDelete = async (roleId, roleName) => {
        if (window.confirm(`هل أنت متأكد من حذف الدور "${roleName}"؟ (الموظفين بهذا الدور سيفقدون صلاحياتهم حتى تعيين دور آخر)`)) {
            try {
                await deleteDoc(doc(db, 'clinics', userProfile.clinicId, 'roles', roleId));
                toast.success("تم الحذف بنجاح");
                fetchRoles();
            } catch (error) {
                console.error("Error deleting role:", error);
                toast.error("فشل حذف الدور");
            }
        }
    };

    return (
        <Container fluid className="px-4 py-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <div>
                    <h3 className="mb-1 text-dark fw-bold d-flex align-items-center gap-2">
                        <Shield size={24} className="text-primary" />
                        الأدوار والصلاحيات
                    </h3>
                    <p className="text-muted mb-0">إنشاء أدوار وظيفية مخصصة لموظفي عيادتك</p>
                </div>
                <Button variant="primary" onClick={() => handleShowModal()}>
                    <Plus size={18} className="me-2" /> دور جديد
                </Button>
            </div>

            <Card className="shadow-sm border-0">
                <Card.Body className="p-0">
                    <Table hover responsive className="mb-0 align-middle">
                        <thead className="table-light">
                            <tr>
                                <th>اسم الدور (الوظيفة)</th>
                                <th>عدد الصلاحيات الممنوحة</th>
                                <th className="text-end">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {/* Default Admin Role for presentation */}
                            <tr>
                                <td className="fw-bold text-primary">مدير العيادة (الأساسي)</td>
                                <td>
                                    <Badge bg="success" className="p-2">جميع الصلاحيات (الوصول الكامل)</Badge>
                                </td>
                                <td className="text-end text-muted small">افتراضي (لا يمكن تعديله)</td>
                            </tr>

                            {loading ? (
                                <tr><td colSpan="3" className="text-center py-4">جاري التحميل...</td></tr>
                            ) : roles.length > 0 ? (
                                roles.map(role => (
                                    <tr key={role.id}>
                                        <td className="fw-bold">{role.name}</td>
                                        <td>
                                            <Badge bg="secondary" className="p-2">
                                                {role.permissions?.length || 0} صلاحيات
                                            </Badge>
                                        </td>
                                        <td className="text-end">
                                            <Button variant="light" size="sm" className="me-2 text-primary border" onClick={() => handleShowModal(role)}>
                                                <Edit size={16} /> تعديل
                                            </Button>
                                            <Button variant="light" size="sm" className="text-danger border" onClick={() => handleDelete(role.id, role.name)}>
                                                <Trash2 size={16} /> حذف
                                            </Button>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="3" className="text-center py-5 text-muted">
                                        لا توجد أدوار إضافية مسجلة. يمكنك إنشاء أدوار مثل "موظف استقبال" أو "تمريض".
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </Card.Body>
            </Card>

            <Modal show={showModal} onHide={handleCloseModal} size="lg" backdrop="static">
                <Form onSubmit={handleSubmit}>
                    <Modal.Header closeButton>
                        <Modal.Title>{editing ? 'تعديل الصلاحيات' : 'إضافة دور وظيفي جديد'}</Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        <Form.Group className="mb-4">
                            <Form.Label className="fw-bold text-primary">اسم الدور الوظيفي *</Form.Label>
                            <Form.Control
                                type="text"
                                required
                                value={formData.name}
                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                                placeholder="مثال: الاستقبال، التمريض، طبيب زائر..."
                            />
                        </Form.Group>

                        <h6 className="fw-bold text-primary mb-3 pb-2 border-bottom">تحديد الصلاحيات</h6>

                        <Row className="g-4">
                            {Object.entries(permissionsMap).map(([groupName, groupPerms]) => {
                                const isAllChecked = groupPerms.every(p => formData.permissions.includes(p));

                                return (
                                    <Col md={6} key={groupName}>
                                        <Card className="h-100 border-0 bg-light shadow-sm">
                                            <Card.Body>
                                                <div className="d-flex justify-content-between align-items-center mb-3">
                                                    <h6 className="fw-bold mb-0 text-dark">{groupName}</h6>
                                                    <Form.Check
                                                        type="switch"
                                                        id={`group-${groupName}`}
                                                        label={<span className="small text-muted">تحديد الكل</span>}
                                                        checked={isAllChecked}
                                                        onChange={(e) => handleSelectAllGroup(groupPerms, e.target.checked)}
                                                    />
                                                </div>
                                                <div className="d-flex flex-column gap-2 border-top pt-2">
                                                    {groupPerms.map(permKey => (
                                                        <Form.Check
                                                            key={permKey}
                                                            type="checkbox"
                                                            id={`perm-${permKey}`}
                                                            label={PERMISSION_LABELS[permKey] || permKey}
                                                            checked={formData.permissions.includes(permKey)}
                                                            onChange={() => handlePermissionToggle(permKey)}
                                                            className="text-secondary"
                                                        />
                                                    ))}
                                                </div>
                                            </Card.Body>
                                        </Card>
                                    </Col>
                                );
                            })}
                        </Row>
                        <div className="text-secondary small mt-4">
                            * تحذير: الموظف الخاضع لهذا الدور لن يرى أي قوائم أو شاشات في النظام إلا تلك المحددة أعلاه فقط.
                        </div>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="light" className="border" onClick={handleCloseModal} disabled={submitting}>إلغاء</Button>
                        <Button variant="primary" type="submit" disabled={submitting}>
                            {submitting ? 'جاري الحفظ...' : 'حفظ الدور'}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        </Container>
    );
};

export default ClinicRoles;
