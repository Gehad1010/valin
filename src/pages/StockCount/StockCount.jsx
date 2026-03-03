import React, { useState, useEffect } from 'react';
import { Container, Card, Table, Form, Button, Alert, Badge, Row, Col } from 'react-bootstrap';
import { collection, query, where, getDocs, doc, updateDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { ClipboardCheck, Save, AlertTriangle, Check } from 'lucide-react';
import { toast } from 'react-toastify';

const StockCount = () => {
    const { userProfile } = useAuth();
    const [products, setProducts] = useState([]);
    const [counts, setCounts] = useState({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [filter, setFilter] = useState('all'); // all, variance, zero

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchProducts();
        }
    }, [userProfile]);

    const fetchProducts = async () => {
        setLoading(true);
        try {
            const q = query(
                collection(db, 'products'),
                where('companyId', '==', userProfile.companyId)
            );
            const snap = await getDocs(q);
            const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            data.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
            setProducts(data);
            // Initialize counts with current stock
            const initial = {};
            data.forEach(p => { initial[p.id] = ''; });
            setCounts(initial);
        } catch (error) {
            console.error("Error fetching products:", error);
        }
        setLoading(false);
    };

    const handleCountChange = (productId, value) => {
        setCounts(prev => ({ ...prev, [productId]: value }));
    };

    const getVariance = (product) => {
        const actual = counts[product.id];
        if (actual === '' || actual === undefined) return null;
        return parseInt(actual) - (product.stock || 0);
    };

    const filteredProducts = products.filter(p => {
        if (filter === 'variance') {
            const v = getVariance(p);
            return v !== null && v !== 0;
        }
        if (filter === 'zero') {
            return (p.stock || 0) === 0;
        }
        return true;
    });

    const totalVariance = products.reduce((sum, p) => {
        const v = getVariance(p);
        return sum + (v || 0);
    }, 0);

    const countedItems = products.filter(p => counts[p.id] !== '' && counts[p.id] !== undefined).length;
    const itemsWithVariance = products.filter(p => {
        const v = getVariance(p);
        return v !== null && v !== 0;
    }).length;

    const handleSaveAudit = async (adjustStock = false) => {
        setSaving(true);
        try {
            // Build audit data
            const auditItems = products
                .filter(p => counts[p.id] !== '' && counts[p.id] !== undefined)
                .map(p => ({
                    productId: p.id,
                    productName: p.name,
                    sku: p.sku || '',
                    systemStock: p.stock || 0,
                    actualCount: parseInt(counts[p.id]) || 0,
                    variance: (parseInt(counts[p.id]) || 0) - (p.stock || 0),
                }));

            // Save audit record
            await addDoc(collection(db, 'stockAudits'), {
                companyId: userProfile.companyId,
                date: new Date().toISOString().split('T')[0],
                items: auditItems,
                totalItems: auditItems.length,
                totalVariance,
                adjustedStock: adjustStock,
                auditedBy: userProfile.name || 'Admin',
                createdAt: serverTimestamp(),
            });

            // Adjust stock if requested
            if (adjustStock) {
                const updatePromises = auditItems
                    .filter(item => item.variance !== 0)
                    .map(item => {
                        const productRef = doc(db, 'products', item.productId);
                        return updateDoc(productRef, { stock: item.actualCount });
                    });
                await Promise.all(updatePromises);
            }

            setSaved(true);
            toast?.success?.(adjustStock ? 'تم الحفظ وتعديل المخزون ✅' : 'تم حفظ الجرد ✅');
            if (adjustStock) fetchProducts();
            setTimeout(() => setSaved(false), 3000);
        } catch (error) {
            console.error("Error saving audit:", error);
            toast?.error?.('حدث خطأ أثناء الحفظ');
        }
        setSaving(false);
    };

    if (loading) return <div className="text-center p-5">جاري التحميل...</div>;

    return (
        <Container fluid className="p-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h3 className="mb-0">
                    <ClipboardCheck size={24} className="me-2" />
                    الجرد اليومي
                </h3>
                <div className="d-flex gap-2">
                    <Button variant="outline-primary" onClick={() => handleSaveAudit(false)} disabled={saving || countedItems === 0}>
                        <Save size={18} className="me-2" />
                        حفظ الجرد فقط
                    </Button>
                    <Button variant="primary" onClick={() => handleSaveAudit(true)} disabled={saving || itemsWithVariance === 0}>
                        <Check size={18} className="me-2" />
                        حفظ وتعديل المخزون
                    </Button>
                </div>
            </div>

            {saved && <Alert variant="success" className="mb-3">✅ تم حفظ الجرد بنجاح</Alert>}

            {/* Summary */}
            <Row className="mb-4 g-3">
                <Col md={3}>
                    <Card className="shadow-sm border-0 text-center">
                        <Card.Body>
                            <div className="text-muted small">إجمالي المنتجات</div>
                            <h3 className="fw-bold">{products.length}</h3>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}>
                    <Card className="shadow-sm border-0 text-center">
                        <Card.Body>
                            <div className="text-muted small">تم جردها</div>
                            <h3 className="fw-bold text-primary">{countedItems}</h3>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}>
                    <Card className="shadow-sm border-0 text-center">
                        <Card.Body>
                            <div className="text-muted small">فروقات</div>
                            <h3 className={`fw-bold ${itemsWithVariance > 0 ? 'text-danger' : 'text-success'}`}>{itemsWithVariance}</h3>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}>
                    <Card className="shadow-sm border-0 text-center">
                        <Card.Body>
                            <div className="text-muted small">صافي الفرق</div>
                            <h3 className={`fw-bold ${totalVariance > 0 ? 'text-success' : totalVariance < 0 ? 'text-danger' : ''}`}>
                                {totalVariance > 0 ? '+' : ''}{totalVariance}
                            </h3>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Filter */}
            <Card className="shadow-sm border-0 mb-3">
                <Card.Body className="py-2 d-flex gap-2">
                    <Button variant={filter === 'all' ? 'primary' : 'outline-secondary'} size="sm" onClick={() => setFilter('all')}>
                        الكل ({products.length})
                    </Button>
                    <Button variant={filter === 'variance' ? 'warning' : 'outline-secondary'} size="sm" onClick={() => setFilter('variance')}>
                        فروقات فقط ({itemsWithVariance})
                    </Button>
                    <Button variant={filter === 'zero' ? 'danger' : 'outline-secondary'} size="sm" onClick={() => setFilter('zero')}>
                        مخزون صفر ({products.filter(p => (p.stock || 0) === 0).length})
                    </Button>
                </Card.Body>
            </Card>

            {/* Products Table */}
            <Card className="shadow-sm border-0">
                <Card.Body className="p-0">
                    <Table hover responsive className="mb-0">
                        <thead className="table-light">
                            <tr>
                                <th>#</th>
                                <th>المنتج</th>
                                <th>SKU</th>
                                <th>المخزون (النظام)</th>
                                <th style={{ width: 150 }}>العدد الفعلي</th>
                                <th>الفرق</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredProducts.map((product, idx) => {
                                const variance = getVariance(product);
                                return (
                                    <tr key={product.id} className={variance !== null && variance !== 0 ? 'table-warning' : ''}>
                                        <td>{idx + 1}</td>
                                        <td className="fw-bold">{product.name}</td>
                                        <td className="text-muted">{product.sku || '-'}</td>
                                        <td>
                                            <Badge bg={(product.stock || 0) <= 5 ? 'danger' : 'secondary'}>
                                                {product.stock || 0}
                                            </Badge>
                                        </td>
                                        <td>
                                            <Form.Control
                                                type="number"
                                                size="sm"
                                                min={0}
                                                value={counts[product.id] || ''}
                                                onChange={e => handleCountChange(product.id, e.target.value)}
                                                placeholder="العدد"
                                            />
                                        </td>
                                        <td>
                                            {variance !== null ? (
                                                <span className={`fw-bold ${variance > 0 ? 'text-success' : variance < 0 ? 'text-danger' : 'text-muted'}`}>
                                                    {variance > 0 ? `+${variance}` : variance === 0 ? '✓ متطابق' : variance}
                                                    {variance < 0 && ' ⚠️'}
                                                </span>
                                            ) : (
                                                <span className="text-muted">-</span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                            {filteredProducts.length === 0 && (
                                <tr><td colSpan="6" className="text-center py-4 text-muted">لا توجد منتجات</td></tr>
                            )}
                        </tbody>
                    </Table>
                </Card.Body>
            </Card>
        </Container>
    );
};

export default StockCount;
