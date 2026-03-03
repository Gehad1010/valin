import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Button, Modal, Form, Badge, FloatingLabel } from 'react-bootstrap';
import { collection, query, where, getDocs, getDoc, addDoc, doc, updateDoc, deleteDoc, serverTimestamp, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';
import { Plus, Filter, Trash2, Edit, Calendar, Banknote, Building, Tag } from 'lucide-react';
import { PERMISSIONS } from '../../constants/permissions';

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

const Expenses = () => {
    const { userProfile, currentUser, hasPermission } = useAuth();
    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [branches, setBranches] = useState([]);
    const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
    const [stats, setStats] = useState({ total: 0, count: 0 });

    // Filters
    const [dateRange, setDateRange] = useState('month'); // today, week, month, all
    const [selectedBranch, setSelectedBranch] = useState('all');
    const [selectedCategory, setSelectedCategory] = useState('all');

    // Form Data
    const [formData, setFormData] = useState({
        amount: '',
        category: 'supplies',
        description: '',
        branchId: '',
        date: new Date().toISOString().split('T')[0]
    });
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchBranches();
            fetchExpenses();

            // Real-time categories sync
            const companyRef = doc(db, 'companies', userProfile.companyId);
            const unsub = onSnapshot(companyRef, (doc) => {
                if (doc.exists()) {
                    const data = doc.data();
                    if (data.expenseCategories && data.expenseCategories.length > 0) {
                        setCategories(data.expenseCategories);
                    }
                }
            }, (error) => {
                console.error("Error syncing categories:", error);
            });

            return () => unsub();
        }
    }, [userProfile, dateRange, selectedBranch, selectedCategory]);


    const fetchBranches = async () => {
        try {
            const q = query(collection(db, 'branches'), where('companyId', '==', userProfile.companyId));
            const snap = await getDocs(q);
            setBranches(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (error) {
            console.error("Error fetching branches:", error);
        }
    };

    const fetchExpenses = async () => {
        setLoading(true);
        try {
            let q = query(
                collection(db, 'expenses'),
                where('companyId', '==', userProfile.companyId),
                orderBy('date', 'desc')
            );

            // Apply Date Filter (Client-side filtering for simplicity with composite index limits, or basic server query)
            // For now, let's fetch recent and filter in memory to avoid index explosion, unless data is huge.
            // Better: use startAt/endAt if possible. Let's stick to memory for MVP < 1000 items.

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

            // Filter by Branch
            if (selectedBranch !== 'all') {
                data = data.filter(d => d.branchId === selectedBranch);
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
            toast.error("فشل تحميل المصروفات");
        }
        setLoading(false);
    };

    const handleOpenModal = () => {
        // Find a safe default category
        const defaultCat = categories.find(c => c.id === 'supplies') || categories[0];

        setFormData({
            amount: '',
            category: defaultCat?.id || 'other',
            description: '',
            branchId: userProfile.branchId || (branches[0]?.id) || '',
            date: new Date().toISOString().split('T')[0]
        });
        setShowModal(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!formData.amount || !formData.category || !formData.branchId) {
            toast.error("يرجى ملء جميع الحقول المطلوبة");
            return;
        }

        setSubmitting(true);
        try {
            await addDoc(collection(db, 'expenses'), {
                ...formData,
                amount: parseFloat(formData.amount),
                companyId: userProfile.companyId,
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

    const getBranchName = (id) => branches.find(b => b.id === id)?.name || 'N/A';
    const getCategoryLabel = (id) => categories.find(c => c.id === id)?.label || id;

    if (!hasPermission(PERMISSIONS.VIEW_EXPENSES)) {
        return <div className="text-center p-5"><h3>ليس لديك صلاحية لعرض هذه الصفحة</h3></div>;
    }

    return (
        <Container fluid className="p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
                <h3 className="mb-0">
                    <Banknote size={24} className="me-2 text-danger" />
                    المصروفات
                </h3>
                {hasPermission(PERMISSIONS.MANAGE_EXPENSES) && (
                    <Button variant="danger" onClick={handleOpenModal}>
                        <Plus size={18} className="me-2" />
                        تسجيل مصروف
                    </Button>
                )}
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
                    const cat = categories.find(c => c.id === curr.category)?.label || curr.category;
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

            {/* Full Category Breakdown Toggle (Optional, or just list above is enough? User asked 'place to see each category total') */}
            {/* Let's double check if they want a full table. "place to see each category total". 
                I will add a collapse or just a dedicated row for all categories if > 0.
            */}
            <Card className="border-0 shadow-sm mb-4">
                <Card.Header className="bg-white"><h6 className="mb-0">ملخص حسب التصنيف</h6></Card.Header>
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
                        {expenses.length === 0 && <p className="text-muted small text-center mb-0">لا توجد بيانات</p>}
                    </Row>
                </Card.Body>
            </Card>

            {/* Filters */}
            <Card className="border-0 shadow-sm mb-4">
                <Card.Body>
                    <Row className="g-3">
                        <Col xs={12} sm={4} md={3}>
                            <FloatingLabel controlId="filterDate" label="الفترة">
                                <Form.Select value={dateRange} onChange={e => setDateRange(e.target.value)}>
                                    <option value="today">اليوم</option>
                                    <option value="month">هذا الشهر</option>
                                    <option value="all">الكل</option>
                                </Form.Select>
                            </FloatingLabel>
                        </Col>
                        <Col xs={12} sm={4} md={3}>
                            <FloatingLabel controlId="filterBranch" label="الفرع">
                                <Form.Select value={selectedBranch} onChange={e => setSelectedBranch(e.target.value)}>
                                    <option value="all">كل الأفرع</option>
                                    {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                </Form.Select>
                            </FloatingLabel>
                        </Col>
                        <Col xs={12} sm={4} md={3}>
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
                    {/* Desktop Table */}
                    <div className="d-none d-md-block">
                        <Table hover responsive className="mb-0 align-middle">
                            <thead className="table-light">
                                <tr>
                                    <th>التاريخ</th>
                                    <th>التصنيف</th>
                                    <th>الوصف</th>
                                    <th>المبلغ</th>
                                    <th>الفرع</th>
                                    <th>المسؤول</th>
                                    <th>إجراءات</th>
                                </tr>
                            </thead>
                            <tbody>
                                {expenses.length > 0 ? (
                                    expenses.map(expense => (
                                        <tr key={expense.id}>
                                            <td>{expense.date}</td>
                                            <td><Badge bg="secondary">{getCategoryLabel(expense.category)}</Badge></td>
                                            <td>{expense.description || '-'}</td>
                                            <td className="fw-bold text-danger">
                                                {parseFloat(expense.amount).toLocaleString()} ج.م
                                            </td>
                                            <td>{getBranchName(expense.branchId)}</td>
                                            <td><small className="text-muted">{expense.createdByName}</small></td>
                                            <td>
                                                {hasPermission(PERMISSIONS.MANAGE_EXPENSES) && (
                                                    <Button variant="light" size="sm" className="text-danger" onClick={() => handleDelete(expense.id)}>
                                                        <Trash2 size={16} />
                                                    </Button>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="7" className="text-center py-5 text-muted">
                                            لا توجد مصروفات مسجلة في هذه الفترة
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </Table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="d-md-none p-2">
                        {expenses.length > 0 ? (
                            expenses.map(expense => (
                                <div key={expense.id} className="mobile-data-card">
                                    <div className="mdc-header">
                                        <div>
                                            <Badge bg="secondary" className="mb-1">{getCategoryLabel(expense.category)}</Badge>
                                            <div className="mdc-subtitle">{expense.date}</div>
                                        </div>
                                        <span className="fw-bold text-danger" style={{ fontSize: '1rem' }}>
                                            {parseFloat(expense.amount).toLocaleString()} ج.م
                                        </span>
                                    </div>
                                    {expense.description && (
                                        <div className="text-muted small mb-1">{expense.description}</div>
                                    )}
                                    <div className="mdc-footer">
                                        <small className="text-muted">{getBranchName(expense.branchId)}</small>
                                        <div className="d-flex align-items-center gap-2">
                                            <small className="text-muted">{expense.createdByName}</small>
                                            {hasPermission(PERMISSIONS.MANAGE_EXPENSES) && (
                                                <Button variant="light" size="sm" className="text-danger p-1" onClick={() => handleDelete(expense.id)}>
                                                    <Trash2 size={14} />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p className="text-center text-muted py-4">لا توجد مصروفات مسجلة في هذه الفترة</p>
                        )}
                    </div>
                </Card.Body>
            </Card>

            {/* Add Modal */}
            <Modal show={showModal} onHide={() => setShowModal(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>تسجيل مصروف جديد</Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleSave}>
                    <Modal.Body>
                        <Row className="g-3">
                            <Col md={6}>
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
                                    <Form.Label>التاريخ</Form.Label>
                                    <Form.Control
                                        type="date"
                                        value={formData.date}
                                        onChange={e => setFormData({ ...formData, date: e.target.value })}
                                        required
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>الفرع <span className="text-danger">*</span></Form.Label>
                                    <Form.Select
                                        value={formData.branchId}
                                        onChange={e => setFormData({ ...formData, branchId: e.target.value })}
                                        required
                                    >
                                        <option value="">اختر الفرع</option>
                                        {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                    </Form.Select>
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
                            سيتم خصم هذا المبلغ من "المتوقع في الدرج" عند تقفيل اليومية لهذا الفرع.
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

export default Expenses;
