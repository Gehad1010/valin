import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Form, InputGroup, Alert, Spinner } from 'react-bootstrap';
import { Plus, Trash2, Tag, Save } from 'lucide-react';
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';

const DEFAULT_CATEGORIES = [
    { id: 'rent', label: 'إيجار' },
    { id: 'salaries', label: 'رواتب' },
    { id: 'utilities', label: 'مرافق (كهرباء/مياه/انترنت)' },
    { id: 'maintenance', label: 'صيانة' },
    { id: 'supplies', label: 'أدوات ومستلزمات' },
    { id: 'goods', label: 'شراء بضاعة' },
    { id: 'marketing', label: 'تسويق' },
    { id: 'withdrawals', label: 'مسحوبات شخصية' },
    { id: 'other', label: 'أخرى' }
];

const ExpenseCategoryManagement = () => {
    const { userProfile } = useAuth();
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [newCategory, setNewCategory] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchCategories();
        }
    }, [userProfile]);

    const fetchCategories = async () => {
        setLoading(true);
        try {
            const companyRef = doc(db, 'companies', userProfile.companyId);
            const companySnap = await getDoc(companyRef);
            if (companySnap.exists()) {
                const data = companySnap.data();
                // If the field doesn't exist yet, we'll initialize it with defaults if empty
                setCategories(data.expenseCategories || DEFAULT_CATEGORIES);
            }
        } catch (error) {
            console.error("Error fetching expense categories:", error);
            toast.error("فشل تحميل تصنيفات المصروفات");
        }
        setLoading(false);
    };

    const handleAddCategory = async (e) => {
        e.preventDefault();
        if (!newCategory.trim()) return;

        const categoryId = 'cat_' + Date.now();
        const categoryObj = { id: categoryId, label: newCategory.trim() };

        setSaving(true);
        try {
            const companyRef = doc(db, 'companies', userProfile.companyId);

            // If the array is currently empty in state (meaning we might be using defaults but not stored in DB)
            // or if it HAS stored categories, we use arrayUnion.
            // Actually, better to just update the whole array to ensure defaults are saved if first edit.

            const updatedCategories = [...categories, categoryObj];
            await updateDoc(companyRef, {
                expenseCategories: updatedCategories
            });

            setCategories(updatedCategories);
            setNewCategory('');
            toast.success("تم إضافة التصنيف بنجاح");
        } catch (error) {
            console.error("Error adding category:", error);
            toast.error("فشل إضافة التصنيف");
        }
        setSaving(false);
    };

    const handleDeleteCategory = async (catToDelete) => {
        if (!window.confirm(`هل أنت متأكد من حذف تصنيف "${catToDelete.label}"؟`)) return;

        setSaving(true);
        try {
            const companyRef = doc(db, 'companies', userProfile.companyId);
            const updatedCategories = categories.filter(c => c.id !== catToDelete.id);

            await updateDoc(companyRef, {
                expenseCategories: updatedCategories
            });

            setCategories(updatedCategories);
            toast.success("تم حذف التصنيف");
        } catch (error) {
            console.error("Error deleting category:", error);
            toast.error("فشل حذف التصنيف");
        }
        setSaving(false);
    };

    if (loading) return <div className="text-center p-4"><Spinner animation="border" size="sm" /> جاري التحميل...</div>;

    return (
        <Card className="shadow-sm border-0 mt-3">
            <Card.Header className="bg-white py-3">
                <h5 className="mb-0 d-flex align-items-center gap-2">
                    <Tag size={20} className="text-danger" />
                    إدارة تصنيفات المصروفات
                </h5>
            </Card.Header>
            <Card.Body>
                <Alert variant="info" style={{ fontSize: 13 }}>
                    <Tag size={16} className="me-2" />
                    يمكنك هنا تعريف تصنيفات المصروفات الخاصة بك (مثل: حساب المعمل، فواتير، الخ). هذه التصنيفات ستظهر عند تسجيل مصروف جديد.
                </Alert>

                <Form onSubmit={handleAddCategory} className="mb-4">
                    <Form.Label className="fw-bold" style={{ fontSize: 14 }}>إضافة تصنيف جديد</Form.Label>
                    <InputGroup>
                        <Form.Control
                            placeholder="اسم التصنيف (مثال: حساب المعمل)"
                            value={newCategory}
                            onChange={(e) => setNewCategory(e.target.value)}
                            disabled={saving}
                        />
                        <Button variant="danger" type="submit" disabled={saving || !newCategory.trim()}>
                            {saving ? <Spinner animation="border" size="sm" /> : <><Plus size={18} className="me-1" /> إضافة</>}
                        </Button>
                    </InputGroup>
                </Form>

                <div className="table-responsive">
                    <Table hover className="align-middle">
                        <thead className="table-light">
                            <tr>
                                <th>اسم التصنيف</th>
                                <th className="text-center" style={{ width: 100 }}>إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {categories.map((cat) => (
                                <tr key={cat.id}>
                                    <td className="fw-bold">{cat.label}</td>
                                    <td className="text-center">
                                        <Button
                                            variant="light"
                                            size="sm"
                                            className="text-danger p-1"
                                            onClick={() => handleDeleteCategory(cat)}
                                            disabled={saving}
                                        >
                                            <Trash2 size={16} />
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                            {categories.length === 0 && (
                                <tr>
                                    <td colSpan="2" className="text-center py-4 text-muted small">
                                        لا توجد تصنيفات مخصصة. سيتم استخدام التصنيفات الافتراضية.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </div>
            </Card.Body>
        </Card>
    );
};

export default ExpenseCategoryManagement;
