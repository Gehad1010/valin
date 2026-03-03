import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Button, Modal, Form, Badge, FloatingLabel } from 'react-bootstrap';
import { collection, query, where, getDocs, addDoc, doc, deleteDoc, serverTimestamp, orderBy } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';
import { Plus, Trash2, Banknote } from 'lucide-react';

const DEFAULT_CLINIC_CATEGORIES = [
    { id: 'salaries', label: 'رواتب' },
    { id: 'rent', label: 'إيجار' },
    { id: 'utilities', label: 'فواتير (كهرباء وانترنت)' },
    { id: 'maintenance', label: 'صيانة أجهزة' },
    { id: 'cleaning', label: 'نظافة' },
    { id: 'other', label: 'أخرى' }
];

const ClinicExpenses = () => {
    const { userProfile, currentUser } = useAuth();
    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [categories, setCategories] = useState(DEFAULT_CLINIC_CATEGORIES);
    const [stats, setStats] = useState({ total: 0, count: 0 });

    // Filters
    const [dateRange, setDateRange] = useState('month'); // today, month, all
    const [selectedCategory, setSelectedCategory] = useState('all');

    // Form Data
    const [formData, setFormData] = useState({
        amount: '',
        category: 'other',
        description: '',
        date: new Date().toISOString().split('T')[0]
    });
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (userProfile?.clinicId) {
            fetchExpenses();

            import('firebase/firestore').then(({ doc, onSnapshot }) => {
                const clinicRef = doc(db, 'clinics', userProfile.clinicId);
                const unsub = onSnapshot(clinicRef, (docSnap) => {
                    if (docSnap.exists()) {
                        const data = docSnap.data();
                        if (data.expenseCategories && data.expenseCategories.length > 0) {
                            setCategories(data.expenseCategories);
                        } else {
                            setCategories(DEFAULT_CLINIC_CATEGORIES);
                        }
                    }
                }, (error) => {
                    console.error("Error syncing clinic categories:", error);
                });
                return () => unsub();
            });
        }
    }, [userProfile, dateRange, selectedCategory]);

    const fetchExpenses = async () => {
        setLoading(true);
        try {
            // We use 'clinicId' to isolate clinic expenses
            const q = query(
                collection(db, 'expenses'),
                where('clinicId', '==', userProfile.clinicId),
                orderBy('date', 'desc')
            );

            const snap = await getDocs(q);
            let data = snap.docs.map(d => ({ id: d.id, ...d.data() }));

            // Filter by Date
            const now = new Date();
            if (dateRange === 'today') {
                const todayStr = now.toISOString().split('T')[0];
                data = data.filter(d => d.date.startsWith(todayStr));
            } else if (dateRange === 'month') {
                const monthStr = now.toISOString().slice(0, 7); // YYYY-MM
                data = data.filter(d => d.date.startsWith(monthStr));
            }

            // Filter by Category
            if (selectedCategory !== 'all') {
                data = data.filter(d => d.category === selectedCategory);
            }

            setExpenses(data);

            // Calculate Stats
            const total = data.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
            setStats({ total, count: data.length });

        } catch (error) {
            console.error("Error fetching expenses:", error);
            // Ignore index errors as we will fix them later or user can click link if needed
        }
        setLoading(false);
    };

    const handleOpenModal = () => {
        setFormData({
            amount: '',
            category: categories[0]?.id || 'other',
            description: '',
            date: new Date().toISOString().split('T')[0]
        });
        setShowModal(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!formData.amount || !formData.category) {
            toast.error("يرجى ملء جميع الحقول المطلوبة");
            return;
        }

        setSubmitting(true);
        try {
            await addDoc(collection(db, 'expenses'), {
                ...formData,
                amount: parseFloat(formData.amount),
                clinicId: userProfile.clinicId,   // Specific to clinic
                branchId: userProfile.branchId || null,
                module: 'clinic',
                createdBy: currentUser.uid,
                createdByName: userProfile.name || 'Unknown',
                createdAt: serverTimestamp()
            });

            toast.success("تم تسجيل المصروف بنجاح");
            setShowModal(false);
            fetchExpenses();
        } catch (error) {
            console.error("Error saving expense:", error);
            toast.error("حدث خطأ أثناء الحفظ");
        }
        setSubmitting(false);
    };

    const handleDelete = async (id) => {
        if (!window.confirm("هل أنت متأكد من حذف هذا المصروف؟")) return;
        try {
            await deleteDoc(doc(db, 'expenses', id));
            toast.success("تم الحذف بنجاح");
            fetchExpenses();
        } catch (error) {
            console.error("Error deleting expense:", error);
            toast.error("فشل الحذف");
        }
    };

    const getCategoryLabel = (id) => categories.find(c => c.id === id)?.label || id;

    return (
        <Container fluid className="p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
                <h3 className="mb-0">
                    <Banknote size={24} className="me-2 text-danger" />
                    مصروفات العيادة
                </h3>
                <Button variant="danger" onClick={handleOpenModal}>
                    <Plus size={18} className="me-2" />
                    تسجيل مصروف
                </Button>
            </div>

            {/* Stats Cards */}
            <Row className="mb-4">
                <Col xs={12} md={4}>
                    <Card className="border-0 shadow-sm bg-danger text-white h-100">
                        <Card.Body>
                            <h6 className="opacity-75">إجمالي المصروفات ({dateRange === 'today' ? 'اليوم' : dateRange === 'month' ? 'هذا الشهر' : 'الكل'})</h6>
                            <h3 className="mb-0">{stats.total.toLocaleString()} جنية</h3>
                            <small>{stats.count} عملية</small>
                        </Card.Body>
                    </Card>
                </Col>
                {/* Category Breakdown (Top 3) */}
                {Object.entries(expenses.reduce((acc, curr) => {
                    const cat = getCategoryLabel(curr.category);
                    acc[cat] = (acc[cat] || 0) + (parseFloat(curr.amount) || 0);
                    return acc;
                }, {}))
                    .sort(([, a], [, b]) => b - a)
                    .slice(0, 3) // Show top 3
                    .map(([label, total], idx) => (
                        <Col xs={6} md={2} key={idx}>
                            <Card className="border-0 shadow-sm h-100">
                                <Card.Body className="text-center p-3">
                                    <h6 className="text-muted small mb-1">{label}</h6>
                                    <h5 className="mb-0 text-danger fw-bold">{total.toLocaleString()}</h5>
                                </Card.Body>
                            </Card>
                        </Col>
                    ))}
            </Row>

            <Card className="border-0 shadow-sm mb-4">
                <Card.Header className="bg-white d-flex justify-content-between align-items-center">
                    <h6 className="mb-0">ملخص حسب التصنيف</h6>
                    <small className="text-muted">لإضافة/تعديل التصنيفات يرجى مراجعة إعدادات العيادة</small>
                </Card.Header>
                <Card.Body>
                    <Row className="g-3">
                        {categories.map(cat => {
                            const total = expenses
                                .filter(e => e.category === cat.id)
                                .reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);

                            if (total === 0) return null;

                            return (
                                <Col md={3} sm={6} key={cat.id}>
                                    <div className="d-flex justify-content-between align-items-center p-2 border rounded bg-light">
                                        <span className="fw-bold">{cat.label}</span>
                                        <span className="text-danger">{total.toLocaleString()} ج.م</span>
                                    </div>
                                </Col>
                            );
                        })}
                        {expenses.length === 0 && !loading && <p className="text-muted small text-center mb-0">لا توجد بيانات للفترة المحددة</p>}
                    </Row>
                </Card.Body>
            </Card>

            {/* Filters */}
            <Card className="border-0 shadow-sm mb-4">
                <Card.Body>
                    <Row className="g-3">
                        <Col xs={12} sm={6}>
                            <FloatingLabel controlId="filterDate" label="الفترة">
                                <Form.Select value={dateRange} onChange={e => setDateRange(e.target.value)}>
                                    <option value="today">اليوم</option>
                                    <option value="month">هذا الشهر</option>
                                    <option value="all">الكل</option>
                                </Form.Select>
                            </FloatingLabel>
                        </Col>
                        <Col xs={12} sm={6}>
                            <FloatingLabel controlId="filterCategory" label="التصنيف">
                                <Form.Select value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)}>
                                    <option value="all">كل التصنيفات</option>
                                    {categories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                                </Form.Select>
                            </FloatingLabel>
                        </Col>
                    </Row>
                </Card.Body>
            </Card>

            {/* List */}
            <Card className="border-0 shadow-sm">
                <Card.Body className="p-0">
                    <div className="table-responsive">
                        <Table hover className="mb-0 align-middle">
                            <thead className="table-light">
                                <tr>
                                    <th className="px-4">التاريخ</th>
                                    <th>التصنيف</th>
                                    <th>الوصف</th>
                                    <th>المبلغ</th>
                                    <th>المسؤول</th>
                                    <th className="text-end px-4">إجراءات</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td colSpan="6" className="text-center py-5">
                                            <div className="spinner-border text-danger" role="status">
                                                <span className="visually-hidden">جاري التحميل...</span>
                                            </div>
                                        </td>
                                    </tr>
                                ) : expenses.length > 0 ? (
                                    expenses.map(expense => (
                                        <tr key={expense.id}>
                                            <td className="px-4">{expense.date}</td>
                                            <td><Badge bg="secondary">{getCategoryLabel(expense.category)}</Badge></td>
                                            <td>{expense.description || '-'}</td>
                                            <td className="fw-bold text-danger">
                                                {parseFloat(expense.amount).toLocaleString()} ج.م
                                            </td>
                                            <td><small className="text-muted">{expense.createdByName}</small></td>
                                            <td className="text-end px-4">
                                                <Button variant="light" size="sm" className="text-danger" onClick={() => handleDelete(expense.id)}>
                                                    <Trash2 size={16} />
                                                </Button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="6" className="text-center py-5 text-muted">
                                            لا توجد مصروفات مسجلة في هذه الفترة
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </Table>
                    </div>
                </Card.Body>
            </Card>

            {/* Add Modal */}
            <Modal show={showModal} onHide={() => setShowModal(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>تسجيل مصروف جديد (عيادة)</Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleSave}>
                    <Modal.Body>
                        <Row className="g-3">
                            <Col md={12}>
                                <Form.Group>
                                    <Form.Label>المبلغ <span className="text-danger">*</span></Form.Label>
                                    <Form.Control
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={formData.amount}
                                        onChange={e => setFormData({ ...formData, amount: e.target.value })}
                                        required
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>التصنيف <span className="text-danger">*</span></Form.Label>
                                    <Form.Select
                                        value={formData.category}
                                        onChange={e => setFormData({ ...formData, category: e.target.value })}
                                        required
                                    >
                                        {categories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                                    </Form.Select>
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>التاريخ <span className="text-danger">*</span></Form.Label>
                                    <Form.Control
                                        type="date"
                                        value={formData.date}
                                        onChange={e => setFormData({ ...formData, date: e.target.value })}
                                        required
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={12}>
                                <Form.Group>
                                    <Form.Label>الوصف / ملاحظات</Form.Label>
                                    <Form.Control
                                        as="textarea"
                                        rows={2}
                                        value={formData.description}
                                        onChange={e => setFormData({ ...formData, description: e.target.value })}
                                        placeholder="تفاصيل المصروف..."
                                    />
                                </Form.Group>
                            </Col>
                        </Row>
                        <div className="mt-3 text-muted small">
                            <Banknote size={14} className="me-1" />
                            هذا المصروف خاص بالعيادة فقط ولن يظهر في إحصائيات المعرض/المحل.
                        </div>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setShowModal(false)}>إلغاء</Button>
                        <Button variant="danger" type="submit" disabled={submitting}>
                            {submitting ? 'جاري الحفظ...' : 'حفظ وسحب من الرصيد'}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        </Container>
    );
};

export default ClinicExpenses;
