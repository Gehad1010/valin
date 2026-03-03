import React from 'react';
import { Modal, Button, Form, Row, Col } from 'react-bootstrap';
import { Formik } from 'formik';
import * as Yup from 'yup';

const ProductModal = ({ show, onHide, onSubmit, initialValues, isEditing }) => {

    const validationSchema = Yup.object().shape({
        name: Yup.string().required('اسم المنتج مطلوب'),
        sku: Yup.string().required('كود المنتج (SKU) مطلوب'),
        price: Yup.number().required('سعر البيع مطلوب').min(0, 'يجب أن يكون رقماً موجباً'),
        cost: Yup.number().min(0, 'يجب أن يكون رقماً موجباً'),
        stock: Yup.number().required('الكمية الحالية مطلوبة').integer('يجب أن يكون رقماً صحيحاً'),
        type: Yup.string().required('نوع المنتج مطلوب')
    });

    const defaultValues = {
        name: '',
        sku: '',
        price: '',
        cost: '',
        stock: 0,
        type: 'frame', // frame, sunglass, lens, contact_lens, solution, accessory
        brand: ''
    };

    return (
        <Modal show={show} onHide={onHide} centered dir="rtl">
            <Modal.Header closeButton>
                <Modal.Title>{isEditing ? 'تعديل منتج' : 'إضافة منتج جديد'}</Modal.Title>
            </Modal.Header>
            <Formik
                initialValues={initialValues || defaultValues}
                validationSchema={validationSchema}
                onSubmit={onSubmit}
                enableReinitialize
            >
                {({ handleSubmit, handleChange, values, errors, touched, isSubmitting }) => (
                    <Form onSubmit={handleSubmit}>
                        <Modal.Body>
                            <Row className="mb-3">
                                <Col md={6}>
                                    <Form.Group>
                                        <Form.Label>اسم المنتج</Form.Label>
                                        <Form.Control
                                            type="text"
                                            name="name"
                                            value={values.name}
                                            onChange={handleChange}
                                            isInvalid={touched.name && !!errors.name}
                                        />
                                        <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
                                    </Form.Group>
                                </Col>
                                <Col md={6}>
                                    <Form.Group>
                                        <Form.Label>كود (SKU)</Form.Label>
                                        <Form.Control
                                            type="text"
                                            name="sku"
                                            value={values.sku}
                                            onChange={handleChange}
                                            isInvalid={touched.sku && !!errors.sku}
                                        />
                                        <Form.Control.Feedback type="invalid">{errors.sku}</Form.Control.Feedback>
                                    </Form.Group>
                                </Col>
                            </Row>

                            <Row className="mb-3">
                                <Col md={6}>
                                    <Form.Group>
                                        <Form.Label>النوع</Form.Label>
                                        <Form.Select
                                            name="type"
                                            value={values.type}
                                            onChange={handleChange}
                                        >
                                            <option value="frame">إطار طبي (Frame)</option>
                                            <option value="sunglass">نظارة شمسية</option>
                                            <option value="lens">عدسات طبية (Lenses)</option>
                                            <option value="contact_lens">عدسات لاصقة</option>
                                            <option value="solution">محلول</option>
                                            <option value="accessory">اكسسوار</option>
                                        </Form.Select>
                                    </Form.Group>
                                </Col>
                                <Col md={6}>
                                    <Form.Group>
                                        <Form.Label>الماركة / البراند</Form.Label>
                                        <Form.Control
                                            type="text"
                                            name="brand"
                                            value={values.brand}
                                            onChange={handleChange}
                                        />
                                    </Form.Group>
                                </Col>
                            </Row>

                            <Row className="mb-3">
                                <Col md={4}>
                                    <Form.Group>
                                        <Form.Label>سعر البيع</Form.Label>
                                        <Form.Control
                                            type="number"
                                            name="price"
                                            value={values.price}
                                            onChange={handleChange}
                                            isInvalid={touched.price && !!errors.price}
                                        />
                                    </Form.Group>
                                </Col>
                                <Col md={4}>
                                    <Form.Group>
                                        <Form.Label>سعر التكلفة</Form.Label>
                                        <Form.Control
                                            type="number"
                                            name="cost"
                                            value={values.cost}
                                            onChange={handleChange}
                                        />
                                    </Form.Group>
                                </Col>
                                <Col md={4}>
                                    <Form.Group>
                                        <Form.Label>الكمية (Stock)</Form.Label>
                                        <Form.Control
                                            type="number"
                                            name="stock"
                                            value={values.stock}
                                            onChange={handleChange}
                                            isInvalid={touched.stock && !!errors.stock}
                                        />
                                    </Form.Group>
                                </Col>
                            </Row>

                        </Modal.Body>
                        <Modal.Footer>
                            <Button variant="secondary" onClick={onHide}>إلغاء</Button>
                            <Button variant="primary" type="submit" disabled={isSubmitting}>
                                {isEditing ? 'حفظ التعديلات' : 'إضافة المنتج'}
                            </Button>
                        </Modal.Footer>
                    </Form>
                )}
            </Formik>
        </Modal>
    );
};

export default ProductModal;
