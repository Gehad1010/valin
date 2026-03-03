import React from 'react';
import { Table, Button, Badge, Form, InputGroup } from 'react-bootstrap';
import { Edit, Trash2, Search } from 'lucide-react';

const ProductTable = ({ products, onEdit, onDelete, searchTerm, onSearchChange }) => {

    // Filter products based on search term
    const filteredProducts = products.filter(p =>
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.sku.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const getTypeLabel = (type) => {
        const types = {
            frame: 'إطار',
            sunglass: 'نظارة شمسية',
            lens: 'عدسة',
            contact_lens: 'عدسة لاصقة',
            solution: 'محلول',
            accessory: 'اكسسوار'
        };
        return types[type] || type;
    };

    return (
        <div className="bg-white p-3 rounded shadow-sm">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="mb-0">قائمة المنتجات ({filteredProducts.length})</h5>
                <div style={{ width: '300px' }}>
                    <InputGroup>
                        <InputGroup.Text><Search size={18} /></InputGroup.Text>
                        <Form.Control
                            placeholder="بحث بالاسم أو الكود..."
                            value={searchTerm}
                            onChange={(e) => onSearchChange(e.target.value)}
                        />
                    </InputGroup>
                </div>
            </div>

            <Table hover responsive className="align-middle">
                <thead className="table-light">
                    <tr>
                        <th>المنتج</th>
                        <th>الكود (SKU)</th>
                        <th>النوع</th>
                        <th>السعر</th>
                        <th>الكمية</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>
                <tbody>
                    {filteredProducts.length === 0 ? (
                        <tr>
                            <td colSpan="6" className="text-center py-4 text-muted">
                                لا توجد منتجات مطابقة
                            </td>
                        </tr>
                    ) : (
                        filteredProducts.map(product => (
                            <tr key={product.id}>
                                <td>
                                    <div className="fw-bold">{product.name}</div>
                                    <small className="text-muted">{product.brand}</small>
                                </td>
                                <td><Badge bg="light" text="dark" className="border">{product.sku}</Badge></td>
                                <td>{getTypeLabel(product.type)}</td>
                                <td>{product.price} ج.م</td>
                                <td>
                                    <Badge bg={product.stock > 0 ? "success" : "danger"}>
                                        {product.stock}
                                    </Badge>
                                </td>
                                <td>
                                    <div className="d-flex gap-2">
                                        <Button variant="outline-primary" size="sm" onClick={() => onEdit(product)}>
                                            <Edit size={16} />
                                        </Button>
                                        <Button variant="outline-danger" size="sm" onClick={() => onDelete(product.id)}>
                                            <Trash2 size={16} />
                                        </Button>
                                    </div>
                                </td>
                            </tr>
                        ))
                    )}
                </tbody>
            </Table>
        </div>
    );
};

export default ProductTable;
