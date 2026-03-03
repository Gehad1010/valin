import React, { useState } from 'react';
import { Card, Table, Button, Form, Row, Col, Badge } from 'react-bootstrap';
import { useFormikContext, FieldArray } from 'formik';
import { Plus, Trash, Eye, Glasses, Package } from 'lucide-react';
import StockPickerModal from './StockPickerModal';

/**
 * ProductSelection
 * Shows two big action buttons (Lens Picker + Frame Picker)
 * above the product items table.
 * 
 * Props:
 *   onOpenLensPicker: () => void
 *   onOpenFramePicker: () => void
 */
const ProductSelection = ({ onOpenLensPicker, onOpenFramePicker }) => {
    const { values, handleChange, setFieldValue } = useFormikContext();
    const [showStockModal, setShowStockModal] = useState(false);

    const getItemIcon = (item) => {
        if (item.type === 'lens') return <Eye size={14} className="text-primary me-1" />;
        if (item.type === 'frame') return <Glasses size={14} className="text-success me-1" />;
        return <Package size={14} className="text-secondary me-1" />;
    };

    const getItemBadge = (item) => {
        if (item.type === 'lens') return <Badge bg="primary" className="me-2" style={{ fontSize: 10 }}>عدسة</Badge>;
        if (item.type === 'frame') return <Badge bg="success" className="me-2" style={{ fontSize: 10 }}>إطار</Badge>;
        return <Badge bg="secondary" className="me-2" style={{ fontSize: 10 }}>أخرى</Badge>;
    };

    return (
        <Card className="mb-3">
            <Card.Header className="bg-white d-flex justify-content-between align-items-center">
                <h5 className="card-title mb-0" style={{ fontSize: 15 }}>المنتجات</h5>
                {values.items?.length > 0 && (
                    <Badge bg="light" text="dark" style={{ fontSize: 12 }}>
                        {values.items.length} صنف
                    </Badge>
                )}
            </Card.Header>
            <Card.Body className="pb-2">
                {/* ─── Big Action Buttons ─── */}
                <Row className="g-2 mb-3">
                    <Col xs={6}>
                        <button
                            type="button"
                            className="btn w-100 picker-btn lens-btn"
                            onClick={onOpenLensPicker}
                        >
                            <Eye size={28} className="mb-2" />
                            <span className="d-block fw-bold" style={{ fontSize: 14 }}>اختيار العدسات</span>
                            <small className="text-muted d-block" style={{ fontSize: 11 }}>فلاتر ذكية + أسعار</small>
                        </button>
                    </Col>
                    <Col xs={6}>
                        <button
                            type="button"
                            className="btn w-100 picker-btn frame-btn"
                            onClick={onOpenFramePicker}
                        >
                            <Glasses size={28} className="mb-2" />
                            <span className="d-block fw-bold" style={{ fontSize: 14 }}>اختيار الإطار</span>
                            <small className="text-muted d-block" style={{ fontSize: 11 }}>موديل + مقاس + سعر</small>
                        </button>
                    </Col>
                </Row>

                {/* ─── Items Table ─── */}
                <FieldArray name="items">
                    {({ remove, push }) => (
                        <div>
                            <div className="table-responsive">
                                <Table className="align-middle mb-0" size="sm">
                                    <thead className="table-light">
                                        <tr>
                                            <th style={{ fontSize: 12 }}>الصنف</th>
                                            <th width="65" style={{ fontSize: 12 }}>الكمية</th>
                                            <th width="100" style={{ fontSize: 12 }}>السعر الأصلي</th>
                                            <th width="100" style={{ fontSize: 12 }}>سعر البيع</th>
                                            <th width="90" style={{ fontSize: 12 }}>الإجمالي</th>
                                            <th width="40"></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {values.items && values.items.length > 0 ? (
                                            values.items.map((item, index) => (
                                                <tr key={index}>
                                                    <td>
                                                        <div className="d-flex align-items-center">
                                                            {getItemBadge(item)}
                                                            <span style={{ fontSize: 13 }} className="fw-bold">
                                                                {item.name}
                                                            </span>
                                                        </div>
                                                        {(item.origin || item.sku) && (
                                                            <small className="text-muted d-block" style={{ fontSize: 11, marginLeft: 42 }}>
                                                                {item.sku && `[${item.sku}] `}
                                                                {item.origin || item.brand} {item.category ? `— ${item.category}` : ''}
                                                            </small>
                                                        )}
                                                    </td>
                                                    <td>
                                                        <Form.Control
                                                            type="number"
                                                            min="1"
                                                            size="sm"
                                                            name={`items.${index}.qty`}
                                                            value={item.qty}
                                                            onChange={(e) => {
                                                                handleChange(e);
                                                                setFieldValue(`items.${index}.total`, item.price * e.target.value);
                                                            }}
                                                            style={{ fontSize: 13 }}
                                                        />
                                                    </td>
                                                    <td className="text-muted" style={{ fontSize: 12 }}>
                                                        {item.originalPrice > 0 && item.originalPrice !== item.price ? (
                                                            <span className="text-decoration-line-through">
                                                                {item.originalPrice}
                                                            </span>
                                                        ) : (
                                                            <span>{item.originalPrice || item.price}</span>
                                                        )}
                                                    </td>
                                                    <td>
                                                        <Form.Control
                                                            type="number"
                                                            min="0"
                                                            size="sm"
                                                            name={`items.${index}.price`}
                                                            value={item.price}
                                                            onChange={(e) => {
                                                                handleChange(e);
                                                                const newPrice = Number(e.target.value);
                                                                setFieldValue(`items.${index}.total`, newPrice * item.qty);
                                                            }}
                                                            style={{ fontSize: 13, fontWeight: 600 }}
                                                        />
                                                        {(item.originalPrice && item.price < item.originalPrice) && (
                                                            <small className="text-success d-block" style={{ fontSize: 10 }}>
                                                                وفر: {item.originalPrice - item.price}
                                                            </small>
                                                        )}
                                                    </td>
                                                    <td className="fw-bold" style={{ fontSize: 13 }}>
                                                        {(item.price * item.qty).toLocaleString()} ج.م
                                                    </td>
                                                    <td>
                                                        <Button type="button" variant="outline-danger" size="sm" onClick={() => remove(index)}
                                                            style={{ padding: '2px 6px' }}>
                                                            <Trash size={14} />
                                                        </Button>
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan="6" className="text-center text-muted py-4" style={{ fontSize: 13 }}>
                                                    <Package size={32} className="mb-2 opacity-25" />
                                                    <br />
                                                    اختر عدسات أو إطار أو منتجات أخرى أعلاه
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </Table>
                            </div>

                            {/* Add Other Item Button */}
                            <button
                                type="button"
                                className="btn btn-light w-100 mt-2 btn-dashed"
                                style={{ position: 'relative', zIndex: 10, cursor: 'pointer', fontSize: 13 }}
                                onClick={() => setShowStockModal(true)}
                            >
                                <Plus size={16} className="me-1" /> إضافة صنف آخر (من المخزون)
                            </button>

                            <StockPickerModal
                                show={showStockModal}
                                onHide={() => setShowStockModal(false)}
                                onSelect={(item) => push(item)}
                            />
                        </div>
                    )}
                </FieldArray>
            </Card.Body>

            <style>{`
                .picker-btn {
                    border: 2px dashed #cbd5e0;
                    border-radius: 12px;
                    padding: 20px 12px;
                    transition: all 0.2s ease;
                    background: #fafbfc;
                    text-align: center;
                }
                .picker-btn:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 4px 12px rgba(0,0,0,0.08);
                }
                .lens-btn {
                    color: #556ee6;
                    border-color: rgba(85, 110, 230, 0.3);
                }
                .lens-btn:hover {
                    background: rgba(85, 110, 230, 0.06);
                    border-color: #556ee6;
                    color: #556ee6;
                }
                .frame-btn {
                    color: #34c38f;
                    border-color: rgba(52, 195, 143, 0.3);
                }
                .frame-btn:hover {
                    background: rgba(52, 195, 143, 0.06);
                    border-color: #34c38f;
                    color: #34c38f;
                }
            `}</style>
        </Card>
    );
};

export default ProductSelection;
