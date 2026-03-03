import React, { useState, useEffect } from 'react';
import { Container, Card, Table, Button, Form, Badge, Modal, Row, Col, Spinner } from 'react-bootstrap';
import { Plus, Edit, Trash, Save, X, Eye, ChevronDown, ChevronUp } from 'lucide-react';
import { lensService } from '../../services/lensService';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';

/**
 * LensManagement Page
 * Allows admins to manage the lens catalog: Categories, Coatings, and Origins/Prices.
 */
const LensManagement = () => {
    const { userProfile } = useAuth();
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [expandedCat, setExpandedCat] = useState(null); // ID of category being edited/viewed

    // Modal state for Edit/Add Category
    const [showModal, setShowModal] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);

    useEffect(() => {
        if (userProfile?.companyId) {
            loadData();
        }
    }, [userProfile?.companyId]);

    const loadData = async () => {
        setLoading(true);
        try {
            await lensService.seedIfEmpty(userProfile.companyId);
            const data = await lensService.getAll(userProfile.companyId);
            setCategories(data);
        } catch (err) {
            toast.error('خطأ في تحميل البيانات');
        }
        setLoading(false);
    };

    const handleDelete = async (id) => {
        if (window.confirm('هل أنت متأكد من حذف هذه الفئة بالكامل؟')) {
            try {
                await lensService.deleteCategory(id);
                toast.success('تم الحذف بنجاح');
                loadData();
            } catch (err) {
                toast.error('خطأ أثناء الحذف');
            }
        }
    };

    const handleSaveCategory = async (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);
        const nameAr = formData.get('nameAr');
        const sphMin = parseFloat(formData.get('sphMin'));
        const sphMax = parseFloat(formData.get('sphMax'));

        const data = {
            ...editingCategory,
            nameAr,
            sphMin,
            sphMax,
            updatedAt: new Date()
        };

        try {
            if (editingCategory?.id) {
                await lensService.updateCategory(editingCategory.id, data);
            } else {
                await lensService.addCategory(userProfile.companyId, {
                    ...data,
                    name: nameAr, // Simple fallback for English name
                    coatings: [],
                    sortOrder: categories.length + 1
                });
            }
            toast.success('تم الحفظ بنجاح');
            setShowModal(false);
            loadData();
        } catch (err) {
            toast.error('خطأ أثناء الحفظ');
        }
    };

    // --- Coating & Price Inline Editing (Simplified for Sprint 1) ---
    const updateCoatingPrice = async (catIndex, coatingIndex, originIndex, field, value) => {
        const newCats = [...categories];
        const origin = newCats[catIndex].coatings[coatingIndex].origins[originIndex];
        origin[field] = parseFloat(value) || 0;

        try {
            setCategories(newCats);
            await lensService.updateCategory(newCats[catIndex].id, {
                coatings: newCats[catIndex].coatings
            });
            // Debounced toast or silent save
        } catch (err) {
            toast.error('خطأ في تحديث السعر');
        }
    };

    return (
        <Container fluid className="py-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <div>
                    <h4 className="mb-1">إدارة أسعار العدسات</h4>
                    <p className="text-muted small mb-0">تحكم في فئات العدسات، أنواعها، وأسعار المناشئ</p>
                </div>
                <Button variant="primary" onClick={() => { setEditingCategory({}); setShowModal(true); }}>
                    <Plus size={18} className="me-1" /> إضافة فئة جديدة
                </Button>
            </div>

            {loading ? (
                <div className="text-center py-5">
                    <Spinner animation="border" variant="primary" />
                </div>
            ) : (
                <div className="row">
                    {categories.map((cat, catIdx) => (
                        <div key={cat.id} className="col-12 mb-3">
                            <Card className="border-0 shadow-sm">
                                <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center cursor-pointer"
                                    onClick={() => setExpandedCat(expandedCat === cat.id ? null : cat.id)}>
                                    <div className="d-flex align-items-center">
                                        <div className="rounded-circle bg-light p-2 me-3 text-primary">
                                            <Eye size={20} />
                                        </div>
                                        <div>
                                            <h6 className="mb-0 fw-bold">{cat.nameAr}</h6>
                                            <small className="text-muted">نطاق SPH: {cat.sphMin} إلى {cat.sphMax}</small>
                                        </div>
                                    </div>
                                    <div className="d-flex align-items-center gap-2">
                                        <Button variant="link" size="sm" className="text-primary p-0"
                                            onClick={(e) => { e.stopPropagation(); setEditingCategory(cat); setShowModal(true); }}>
                                            <Edit size={16} />
                                        </Button>
                                        <Button variant="link" size="sm" className="text-danger p-0"
                                            onClick={(e) => { e.stopPropagation(); handleDelete(cat.id); }}>
                                            <Trash size={16} />
                                        </Button>
                                        {expandedCat === cat.id ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                                    </div>
                                </Card.Header>

                                {expandedCat === cat.id && (
                                    <Card.Body className="p-0 border-top">
                                        {cat.coatings?.map((coating, coatIdx) => (
                                            <div key={coating.id} className="border-bottom p-3">
                                                <h6 className="fw-bold text-success mb-3">
                                                    طبقة: {coating.name}
                                                </h6>
                                                <div className="table-responsive">
                                                    <Table bordered hover size="sm" className="text-center align-middle">
                                                        <thead className="table-light">
                                                            <tr>
                                                                <th width="30%">المنشأ</th>
                                                                <th width="30%">سعر (من)</th>
                                                                <th width="30%">سعر (إلى)</th>
                                                                <th width="10%"></th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {coating.origins?.map((origin, origIdx) => (
                                                                <tr key={origIdx}>
                                                                    <td className="fw-bold">{origin.name}</td>
                                                                    <td>
                                                                        <Form.Control
                                                                            type="number"
                                                                            size="sm"
                                                                            defaultValue={origin.priceMin}
                                                                            onBlur={(e) => updateCoatingPrice(catIdx, coatIdx, origIdx, 'priceMin', e.target.value)}
                                                                            className="text-center"
                                                                        />
                                                                    </td>
                                                                    <td>
                                                                        <Form.Control
                                                                            type="number"
                                                                            size="sm"
                                                                            defaultValue={origin.priceMax}
                                                                            onBlur={(e) => updateCoatingPrice(catIdx, coatIdx, origIdx, 'priceMax', e.target.value)}
                                                                            className="text-center"
                                                                        />
                                                                    </td>
                                                                    <td>
                                                                        <Badge bg="light" text="dark">ج.م</Badge>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </Table>
                                                </div>
                                            </div>
                                        ))}
                                        <div className="p-3 bg-light text-center">
                                            <Button variant="outline-success" size="sm">
                                                <Plus size={16} /> إضافة نوع طبقة جديد
                                            </Button>
                                        </div>
                                    </Card.Body>
                                )}
                            </Card>
                        </div>
                    ))}
                </div>
            )}

            {/* Modal for Add/Edit Category */}
            <Modal show={showModal} onHide={() => setShowModal(false)} centered>
                <Form onSubmit={handleSaveCategory}>
                    <Modal.Header closeButton>
                        <Modal.Title>{editingCategory?.id ? 'تعديل الفئة' : 'إضافة فئة جديدة'}</Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        <Form.Group className="mb-3">
                            <Form.Label>اسم الفئة بالعربية</Form.Label>
                            <Form.Control name="nameAr" defaultValue={editingCategory?.nameAr} required placeholder="مثلاً: مضغوطة 1.74" />
                        </Form.Group>
                        <Row>
                            <Col xs={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>SPH Min</Form.Label>
                                    <Form.Control name="sphMin" type="number" step="0.25" defaultValue={editingCategory?.sphMin} required />
                                </Form.Group>
                            </Col>
                            <Col xs={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>SPH Max</Form.Label>
                                    <Form.Control name="sphMax" type="number" step="0.25" defaultValue={editingCategory?.sphMax} required />
                                </Form.Group>
                            </Col>
                        </Row>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="light" onClick={() => setShowModal(false)}>إلغاء</Button>
                        <Button variant="primary" type="submit">حفظ التغييرات</Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        </Container>
    );
};

export default LensManagement;
