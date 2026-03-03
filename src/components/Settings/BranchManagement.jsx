import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Modal, Form, Badge, ProgressBar } from 'react-bootstrap';
import { collection, query, where, getDocs, addDoc, updateDoc, doc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { MapPin, Plus, Edit, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';

const BranchManagement = ({ companySettings }) => {
    const { userProfile, currentUser } = useAuth();
    const [branches, setBranches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [formData, setFormData] = useState({ name: '', address: '', phone: '' });
    const [submitting, setSubmitting] = useState(false);

    // Limits from subscription (default to 1 if missing)
    const maxBranches = companySettings?.subscription?.maxBranches || 1;
    const canAddBranch = branches.length < maxBranches;

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchBranches();
        }
    }, [userProfile]);

    const fetchBranches = async () => {
        setLoading(true);
        try {
            const q = query(
                collection(db, 'branches'),
                where('companyId', '==', userProfile.companyId)
            );
            const snap = await getDocs(q);
            setBranches(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (error) {
            console.error("Error fetching branches:", error);
            toast.error("فشل تحميل الأفرع");
        }
        setLoading(false);
    };

    const handleOpenModal = (branch = null) => {
        if (branch) {
            setEditing(branch);
            setFormData({
                name: branch.name || '',
                address: branch.address || '',
                phone: branch.phone || ''
            });
        } else {
            if (!canAddBranch) {
                toast.warning(`لقد وصلت للحد الأقصى من الأفرع (${maxBranches})`);
                return;
            }
            setEditing(null);
            setFormData({ name: '', address: '', phone: '' });
        }
        setShowModal(true);
    };

    const handleSave = async () => {
        if (!formData.name) {
            toast.error("اسم الفرع مطلوب");
            return;
        }

        setSubmitting(true);
        try {
            const branchData = {
                ...formData,
                companyId: userProfile.companyId,
                updatedAt: serverTimestamp()
            };

            if (editing) {
                await updateDoc(doc(db, 'branches', editing.id), branchData);
                toast.success("تم تحديث الفرع");
            } else {
                await addDoc(collection(db, 'branches'), {
                    ...branchData,
                    createdAt: serverTimestamp(),
                    createdBy: currentUser.uid
                });
                toast.success("تم إضافة الفرع");
            }
            setShowModal(false);
            fetchBranches();
        } catch (error) {
            console.error("Error saving branch:", error);
            toast.error("حدث خطأ أثناء الحفظ");
        }
        setSubmitting(false);
    };

    const handleDelete = async (id) => {
        if (!window.confirm("هل أنت متأكد من حذف هذا الفرع؟ لا يمكن التراجع.")) return;
        try {
            await deleteDoc(doc(db, 'branches', id));
            toast.success("تم حذف الفرع");
            fetchBranches();
        } catch (error) {
            console.error("Error deleting branch:", error);
            toast.error("فشل الحذف. قد يكون مرتبطاً ببيانات أخرى.");
        }
    };

    return (
        <Card className="shadow-sm border-0 mt-3">
            <Card.Body>
                <div className="d-flex justify-content-between align-items-center mb-4">
                    <h5 className="mb-0 text-primary">
                        <MapPin size={20} className="me-2" />
                        إدارة الأفرع
                        <Badge bg="info" className="ms-2">
                            {branches.length} / {maxBranches === 999 ? '∞' : maxBranches}
                        </Badge>
                    </h5>
                    <Button
                        variant="success"
                        size="sm"
                        onClick={() => handleOpenModal()}
                        disabled={!canAddBranch}
                    >
                        <Plus size={16} className="me-1" />
                        إضافة فرع
                    </Button>
                </div>

                {/* Progress Bar for Limits */}
                {maxBranches < 100 && (
                    <div className="mb-4">
                        <ProgressBar
                            now={(branches.length / maxBranches) * 100}
                            variant={branches.length >= maxBranches ? "danger" : "success"}
                            style={{ height: '5px' }}
                        />
                    </div>
                )}

                <Table responsive hover className="align-middle">
                    <thead className="table-light">
                        <tr>
                            <th>اسم الفرع</th>
                            <th>العنوان</th>
                            <th>الهاتف</th>
                            <th>إجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        {branches.map(branch => (
                            <tr key={branch.id}>
                                <td className="fw-bold">{branch.name}</td>
                                <td className="text-muted small">{branch.address || '-'}</td>
                                <td>{branch.phone || '-'}</td>
                                <td>
                                    <Button variant="light" size="sm" className="text-primary me-1" onClick={() => handleOpenModal(branch)}>
                                        <Edit size={16} />
                                    </Button>
                                    {branches.length > 1 && (
                                        <Button variant="light" size="sm" className="text-danger" onClick={() => handleDelete(branch.id)}>
                                            <Trash2 size={16} />
                                        </Button>
                                    )}
                                </td>
                            </tr>
                        ))}
                        {branches.length === 0 && !loading && (
                            <tr>
                                <td colSpan="4" className="text-center text-muted py-4">
                                    لا يوجد أفرع حالياً
                                </td>
                            </tr>
                        )}
                    </tbody>
                </Table>

                {/* Modal */}
                <Modal show={showModal} onHide={() => setShowModal(false)} centered>
                    <Modal.Header closeButton>
                        <Modal.Title>{editing ? 'تعديل الفرع' : 'إضافة فرع جديد'}</Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        <Form>
                            <Form.Group className="mb-3">
                                <Form.Label>اسم الفرع <span className="text-danger">*</span></Form.Label>
                                <Form.Control
                                    type="text"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="مثال: فرع وسط البلد"
                                />
                            </Form.Group>
                            <Form.Group className="mb-3">
                                <Form.Label>العنوان</Form.Label>
                                <Form.Control
                                    type="text"
                                    value={formData.address}
                                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                                />
                            </Form.Group>
                            <Form.Group className="mb-3">
                                <Form.Label>رقم الهاتف</Form.Label>
                                <Form.Control
                                    type="text"
                                    value={formData.phone}
                                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                />
                            </Form.Group>
                        </Form>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setShowModal(false)}>إلغاء</Button>
                        <Button variant="primary" onClick={handleSave} disabled={submitting}>
                            {submitting ? 'جاري الحفظ...' : 'حفظ'}
                        </Button>
                    </Modal.Footer>
                </Modal>
            </Card.Body>
        </Card>
    );
};

export default BranchManagement;
