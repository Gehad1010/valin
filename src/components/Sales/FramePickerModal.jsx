import React, { useState } from 'react';
import { Modal, Button, Form, Row, Col } from 'react-bootstrap';
import { Glasses, Check } from 'lucide-react';

/**
 * FramePickerModal (Sprint 1: Manual Entry)
 * Simple modal for entering frame details manually.
 * 
 * Props:
 *   show: boolean
 *   onHide: () => void
 *   onSelect: (frameItem) => void — called when employee adds a frame
 */

const FRAME_SHAPES = ['بيضاوي', 'مربع', 'مستطيل', 'دائري', 'كات آي', 'أفياتور', 'أخرى'];
const FRAME_TYPES = ['رجالي', 'حريمي', 'أطفال', 'يونيسيكس'];
const FRAME_MATERIALS = ['بلاستيك', 'معدن', 'تيتانيوم', 'أسيتات', 'أخرى'];

const FramePickerModal = ({ show, onHide, onSelect }) => {
    const [form, setForm] = useState({
        model: '',
        shape: '',
        type: '',
        material: '',
        size: '',     // e.g., "52-18-140" (Eye-Bridge-Temple)
        color: '',
        price: '',
        notes: ''
    });

    const handleChange = (field, value) => {
        setForm(prev => ({ ...prev, [field]: value }));
    };

    const handleSubmit = () => {
        const price = parseFloat(form.price) || 0;
        if (!price) {
            alert('يجب إدخال السعر');
            return;
        }

        const nameParts = [
            form.model || 'إطار',
            form.shape,
            form.type,
            form.color
        ].filter(Boolean);

        const frameItem = {
            type: 'frame',
            name: nameParts.join(' — '),
            model: form.model,
            shape: form.shape,
            frameType: form.type,
            material: form.material,
            size: form.size,
            color: form.color,
            notes: form.notes,
            price: price,
            originalPrice: price,
            qty: 1,
            total: price
        };

        onSelect(frameItem);
        resetAndClose();
    };

    const resetAndClose = () => {
        setForm({
            model: '', shape: '', type: '', material: '',
            size: '', color: '', price: '', notes: ''
        });
        onHide();
    };

    return (
        <Modal
            show={show}
            onHide={resetAndClose}
            fullscreen="sm-down"
            size="md"
            centered
            className="frame-picker-modal"
        >
            <Modal.Header className="py-2 border-0" style={{ background: '#34c38f' }}>
                <Modal.Title className="text-white" style={{ fontSize: 16 }}>
                    <Glasses size={18} className="me-2" />
                    اختيار الإطار
                </Modal.Title>
                <button className="btn-close btn-close-white" onClick={resetAndClose} />
            </Modal.Header>

            <Modal.Body>
                <Row className="g-3">
                    {/* Model */}
                    <Col xs={12}>
                        <Form.Group>
                            <Form.Label className="fw-bold" style={{ fontSize: 13 }}>
                                الموديل / الاسم
                            </Form.Label>
                            <Form.Control
                                type="text"
                                value={form.model}
                                onChange={e => handleChange('model', e.target.value)}
                                placeholder="مثلاً: Ray-Ban RB5228"
                                autoFocus
                            />
                        </Form.Group>
                    </Col>

                    {/* Shape + Type */}
                    <Col xs={6}>
                        <Form.Group>
                            <Form.Label className="fw-bold" style={{ fontSize: 13 }}>الشكل</Form.Label>
                            <Form.Select
                                value={form.shape}
                                onChange={e => handleChange('shape', e.target.value)}
                            >
                                <option value="">اختر...</option>
                                {FRAME_SHAPES.map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </Form.Select>
                        </Form.Group>
                    </Col>
                    <Col xs={6}>
                        <Form.Group>
                            <Form.Label className="fw-bold" style={{ fontSize: 13 }}>النوع</Form.Label>
                            <Form.Select
                                value={form.type}
                                onChange={e => handleChange('type', e.target.value)}
                            >
                                <option value="">اختر...</option>
                                {FRAME_TYPES.map(t => (
                                    <option key={t} value={t}>{t}</option>
                                ))}
                            </Form.Select>
                        </Form.Group>
                    </Col>

                    {/* Material + Color */}
                    <Col xs={6}>
                        <Form.Group>
                            <Form.Label className="fw-bold" style={{ fontSize: 13 }}>الخامة</Form.Label>
                            <Form.Select
                                value={form.material}
                                onChange={e => handleChange('material', e.target.value)}
                            >
                                <option value="">اختر...</option>
                                {FRAME_MATERIALS.map(m => (
                                    <option key={m} value={m}>{m}</option>
                                ))}
                            </Form.Select>
                        </Form.Group>
                    </Col>
                    <Col xs={6}>
                        <Form.Group>
                            <Form.Label className="fw-bold" style={{ fontSize: 13 }}>اللون</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.color}
                                onChange={e => handleChange('color', e.target.value)}
                                placeholder="مثلاً: أسود"
                            />
                        </Form.Group>
                    </Col>

                    {/* Size */}
                    <Col xs={6}>
                        <Form.Group>
                            <Form.Label className="fw-bold" style={{ fontSize: 13 }}>
                                المقاس <small className="text-muted fw-normal">(Eye-Bridge-Temple)</small>
                            </Form.Label>
                            <Form.Control
                                type="text"
                                value={form.size}
                                onChange={e => handleChange('size', e.target.value)}
                                placeholder="52-18-140"
                            />
                        </Form.Group>
                    </Col>

                    {/* Price */}
                    <Col xs={6}>
                        <Form.Group>
                            <Form.Label className="fw-bold text-danger" style={{ fontSize: 13 }}>
                                السعر (ج.م) *
                            </Form.Label>
                            <Form.Control
                                type="number"
                                value={form.price}
                                onChange={e => handleChange('price', e.target.value)}
                                placeholder="0"
                                className="fw-bold"
                                style={{ fontSize: 16 }}
                            />
                        </Form.Group>
                    </Col>

                    {/* Notes */}
                    <Col xs={12}>
                        <Form.Group>
                            <Form.Label className="fw-bold" style={{ fontSize: 13 }}>ملاحظات</Form.Label>
                            <Form.Control
                                as="textarea"
                                rows={2}
                                value={form.notes}
                                onChange={e => handleChange('notes', e.target.value)}
                                placeholder="ملاحظات إضافية..."
                            />
                        </Form.Group>
                    </Col>
                </Row>
            </Modal.Body>

            <Modal.Footer className="border-0 pt-0">
                <Button variant="light" onClick={resetAndClose} className="me-2">
                    إلغاء
                </Button>
                <Button
                    variant="success"
                    onClick={handleSubmit}
                    className="d-flex align-items-center gap-1"
                    disabled={!form.price}
                >
                    <Check size={18} /> إضافة للطلب
                </Button>
            </Modal.Footer>
        </Modal>
    );
};

export default FramePickerModal;
