import React, { useState, useEffect } from 'react';
import { Modal, Form, Table, Button, Badge, InputGroup, Spinner, Row, Col } from 'react-bootstrap';
import { Search, Package, Check, Plus } from 'lucide-react';
import { dbService } from '../../services/db';
import { useAuth } from '../../context/AuthContext';

const StockPickerModal = ({ show, onHide, onSelect }) => {
    const { userProfile } = useAuth();
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    const [manualItem, setManualItem] = useState({ name: '', price: '' });

    useEffect(() => {
        if (show && userProfile?.companyId) {
            fetchProducts();
        }
    }, [show, userProfile]);

    const fetchProducts = async () => {
        setLoading(true);
        try {
            const data = await dbService.getAllByCompany('products', userProfile.companyId);
            // Only show active products
            setProducts(data.filter(p => p.status !== 'deleted'));
        } catch (error) {
            console.error("Error fetching products:", error);
        }
        setLoading(false);
    };

    const filteredProducts = products.filter(p =>
        p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.sku?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.brand?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleSelect = (product) => {
        onSelect({
            type: 'other',
            productId: product.id,
            name: product.name,
            qty: 1,
            price: product.price || 0,
            originalPrice: product.price || 0,
            category: product.type || 'item',
            brand: product.brand || '',
            sku: product.sku || ''
        });
        onHide();
    };

    const handleManualAdd = () => {
        if (!manualItem.name || !manualItem.price) return;
        onSelect({
            type: 'other',
            productId: 'manual',
            name: manualItem.name,
            qty: 1,
            price: Number(manualItem.price),
            originalPrice: Number(manualItem.price),
            category: 'manual',
            brand: '',
            sku: ''
        });
        setManualItem({ name: '', price: '' });
        onHide();
    };

    const getTypeLabel = (type) => {
        const types = {
            frame: 'إطار',
            sunglass: 'نظارة شمسية',
            lens: 'عدسة',
            contact_lens: 'عدسة لاصقة',
            solution: 'محلول',
            accessory: 'اكسسوار',
            manual: 'يدوي'
        };
        return types[type] || type;
    };

    return (
        <Modal show={show} onHide={onHide} size="lg" centered scrollable>
            <Modal.Header closeButton className="bg-light">
                <Modal.Title style={{ fontSize: 18 }}>
                    <Package size={20} className="me-2 text-primary" />
                    اختيار من المخزون
                </Modal.Title>
            </Modal.Header>
            <Modal.Body className="p-0">
                <div className="p-3 border-bottom sticky-top bg-white">
                    <InputGroup>
                        <InputGroup.Text className="bg-transparent border-end-0">
                            <Search size={18} className="text-muted" />
                        </InputGroup.Text>
                        <Form.Control
                            placeholder="بحث بالاسم، الكود، أو البراند..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="border-start-0 ps-0"
                        />
                    </InputGroup>
                </div>

                {loading ? (
                    <div className="text-center py-5">
                        <Spinner animation="border" variant="primary" />
                        <p className="mt-2 text-muted">جاري تحميل المنتجات...</p>
                    </div>
                ) : (
                    <div className="table-responsive" style={{ maxHeight: '350px' }}>
                        <Table hover className="mb-0 align-middle">
                            <thead className="table-light">
                                <tr>
                                    <th className="ps-3" style={{ fontSize: 12 }}>المنتج</th>
                                    <th style={{ fontSize: 12 }}>النوع</th>
                                    <th style={{ fontSize: 12 }}>السعر</th>
                                    <th style={{ fontSize: 12 }}>المخزون</th>
                                    <th className="text-center" style={{ width: 80 }}>إدراج</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredProducts.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="text-center py-5 text-muted">
                                            {searchTerm ? 'لا توجد نتائج تطابق بحثك' : 'المخزون فارغ'}
                                        </td>
                                    </tr>
                                ) : (
                                    filteredProducts.map(product => (
                                        <tr key={product.id} onClick={() => handleSelect(product)} style={{ cursor: 'pointer' }}>
                                            <td className="ps-3">
                                                <div className="fw-bold" style={{ fontSize: 14 }}>{product.name}</div>
                                                <small className="text-muted">{product.brand} {product.sku ? `(${product.sku})` : ''}</small>
                                            </td>
                                            <td>
                                                <Badge bg="light" text="dark" className="border">
                                                    {getTypeLabel(product.type)}
                                                </Badge>
                                            </td>
                                            <td className="fw-bold text-primary">{product.price} ج.م</td>
                                            <td>
                                                <Badge bg={product.stock > 0 ? "success" : "danger"} pill>
                                                    {product.stock}
                                                </Badge>
                                            </td>
                                            <td className="text-center">
                                                <Button variant="outline-primary" size="sm" className="rounded-circle p-1">
                                                    <Check size={16} />
                                                </Button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </Table>
                    </div>
                )}

                {/* Manual Entry Section */}
                <div className="p-3 bg-light border-top">
                    <h6 className="mb-3 text-secondary" style={{ fontSize: 14 }}>
                        <Plus size={16} className="me-1" /> إدخال صنف غير موجود بالمخزن
                    </h6>
                    <Row className="g-2">
                        <Col sm={7}>
                            <Form.Control
                                size="sm"
                                placeholder="اسم الصنف (مثلاً: تنظيف نظارة)"
                                value={manualItem.name}
                                onChange={(e) => setManualItem({ ...manualItem, name: e.target.value })}
                            />
                        </Col>
                        <Col sm={3}>
                            <Form.Control
                                size="sm"
                                type="number"
                                placeholder="السعر"
                                value={manualItem.price}
                                onChange={(e) => setManualItem({ ...manualItem, price: e.target.value })}
                            />
                        </Col>
                        <Col sm={2}>
                            <Button
                                variant="primary"
                                size="sm"
                                className="w-100"
                                onClick={handleManualAdd}
                                disabled={!manualItem.name || !manualItem.price}
                            >
                                إضافة
                            </Button>
                        </Col>
                    </Row>
                </div>
            </Modal.Body>
            <Modal.Footer className="bg-light py-2">
                <Button variant="secondary" onClick={onHide} size="sm">إغلاق</Button>
            </Modal.Footer>
        </Modal>
    );
};

export default StockPickerModal;
