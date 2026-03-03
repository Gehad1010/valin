import React, { useState } from 'react';
import { Container, Row, Col, Card, Form, Badge, Button } from 'react-bootstrap';
import { Eye, Sun, Shield, Layers, HelpCircle } from 'lucide-react';

const LensConsultant = () => {
    const [sphere, setSphere] = useState('');
    const [cylinder, setCylinder] = useState('');

    // Pre-calculated relative thickness based on SPH power
    const getThicknessRecommendation = () => {
        const power = Math.abs(Number(sphere)) + Math.abs(Number(cylinder));

        let recom = { index: '1.56', desc: 'عدسات عادية (Standard)', color: 'secondary' };
        if (power >= 3.0 && power < 5.0) recom = { index: '1.61', desc: 'نحيفة (Thin)', color: 'primary' };
        if (power >= 5.0 && power < 7.0) recom = { index: '1.67', desc: 'نحيفة جداً (Super Thin)', color: 'warning' };
        if (power >= 7.0) recom = { index: '1.74', desc: 'فائقة النحافة (Ultra Thin)', color: 'danger' };

        return recom;
    };

    const recom = getThicknessRecommendation();

    return (
        <Container fluid className="p-4" dir="rtl">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <div>
                    <h3 className="mb-1 text-primary fw-bold">
                        <Eye size={28} className="me-2" />
                        المستشار البصري الذكي
                    </h3>
                    <p className="text-muted mb-0">أداة تفاعلية لشرح أنواع العدسات والخيارات المتاحة للمريض</p>
                </div>
            </div>

            <Row className="g-4 mb-4">
                {/* 1. AR Coating Simulation */}
                <Col md={6}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Header className="bg-white border-0 pt-4 pb-0">
                            <h5 className="fw-bold d-flex align-items-center text-primary">
                                <Shield size={20} className="me-2 text-primary" />
                                1. طبقة الحماية المتعددة (Anti-Reflective)
                            </h5>
                        </Card.Header>
                        <Card.Body>
                            <p className="text-muted small mb-3">
                                توفر طبقة الـ AR رؤية أكثر صفاءً، وتمنع الانعكاسات المزعجة أثناء القيادة الليلية واستخدام الشاشات.
                            </p>
                            <div className="rounded overflow-hidden border mb-3 position-relative" style={{ height: '240px', backgroundColor: '#f8f9fa' }}>
                                <img
                                    src="file:///C:/Users/gehad/.gemini/antigravity/brain/6a94b42f-188d-4bcc-9327-d0f279330d43/ar_coating_comparison_1771754761020.png"
                                    alt="AR Coating Comparison"
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                                <div className="position-absolute bottom-0 w-100 d-flex text-center text-white" style={{ background: 'rgba(0,0,0,0.6)' }}>
                                    <div className="w-50 p-2 border-end">بدون حماية (وهج وتشتت)</div>
                                    <div className="w-50 p-2 fw-bold text-success">طبقة AR (رؤية نقية)</div>
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>

                {/* 2. Photochromic Simulation */}
                <Col md={6}>
                    <Card className="shadow-sm border-0 h-100">
                        <Card.Header className="bg-white border-0 pt-4 pb-0">
                            <h5 className="fw-bold d-flex align-items-center text-warning">
                                <Sun size={20} className="me-2 text-warning" />
                                2. العدسات المتغيرة (Photochromic / Transition)
                            </h5>
                        </Card.Header>
                        <Card.Body>
                            <p className="text-muted small mb-3">
                                تتكيف العدسة مع الأشعة فوق البنفسجية لتتحول إلى نظارة شمسية في الخارج وتعود شفافة في الداخل.
                            </p>
                            <div className="rounded overflow-hidden border mb-3 position-relative" style={{ height: '240px', backgroundColor: '#f8f9fa' }}>
                                <img
                                    src="file:///C:/Users/gehad/.gemini/antigravity/brain/6a94b42f-188d-4bcc-9327-d0f279330d43/photochromic_glasses_1771754774183.png"
                                    alt="Photochromic Demonstration"
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                                <div className="position-absolute bottom-0 w-100 d-flex text-center text-white" style={{ background: 'rgba(0,0,0,0.6)' }}>
                                    <div className="w-50 p-2 border-end">في الداخل (شفاف)</div>
                                    <div className="w-50 p-2 fw-bold text-warning">في الشمس (داكن)</div>
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* 3. Thickness Recommendation Engine */}
            <Card className="shadow-sm border-0 mb-4 bg-light">
                <Card.Body className="p-4">
                    <Row className="align-items-center">
                        <Col lg={4} className="border-end-lg mb-4 mb-lg-0">
                            <h5 className="fw-bold d-flex align-items-center mb-3 text-info">
                                <Layers size={20} className="me-2 text-info" />
                                3. حاسبة سمك العدسة التقديري
                            </h5>
                            <p className="text-muted small">
                                أدخل مقاسات عين المريض (الأضعف) لتقدير ما إذا كان يحتاج لعدسات مضغوطة.
                            </p>
                            <Form.Group className="mb-2">
                                <Form.Label className="small fw-bold">مقاس كروي (SPH)</Form.Label>
                                <Form.Control
                                    type="number"
                                    step="0.25"
                                    value={sphere}
                                    placeholder="مثال: -4.00"
                                    onChange={(e) => setSphere(e.target.value)}
                                    className="text-center"
                                />
                            </Form.Group>
                            <Form.Group>
                                <Form.Label className="small fw-bold">انحراف (CYL) - اختياري</Form.Label>
                                <Form.Control
                                    type="number"
                                    step="0.25"
                                    value={cylinder}
                                    placeholder="مثال: -1.50"
                                    onChange={(e) => setCylinder(e.target.value)}
                                    className="text-center"
                                />
                            </Form.Group>
                        </Col>

                        <Col lg={8} className="ps-lg-4">
                            <div className="text-center mb-4">
                                <h6 className="text-muted mb-2">ترشيح النظام بناءً على المقاس ({Math.abs(Number(sphere)) + Math.abs(Number(cylinder))} درجة):</h6>
                                <Badge bg={recom.color} className="fs-5 p-3 rounded-pill shadow-sm">
                                    معامل الانكسار الموصى به: {recom.index} - {recom.desc}
                                </Badge>
                            </div>

                            <div className="rounded overflow-hidden border bg-white" style={{ height: '200px' }}>
                                <img
                                    src="file:///C:/Users/gehad/.gemini/antigravity/brain/6a94b42f-188d-4bcc-9327-d0f279330d43/lens_thickness_comparison_1771754789745.png"
                                    alt="Thickness Comparison"
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                            </div>
                        </Col>
                    </Row>
                </Card.Body>
            </Card>

            <Card className="bg-primary bg-opacity-10 border-0 shadow-sm">
                <Card.Body className="d-flex align-items-center p-4">
                    <div className="bg-primary text-white rounded-circle p-3 me-3">
                        <HelpCircle size={24} />
                    </div>
                    <div>
                        <h6 className="fw-bold text-primary mb-1">كيف تستخدم هذه الأداة؟</h6>
                        <p className="mb-0 text-muted small">
                            اعرض هذه الشاشة للمريض لتسهيل فهم الفروقات التقنية. يمكنك دمج خيار الحماية (AR) مع الميزة المتغيرة (Photochromic) مع عدسات مضغوطة (مثال 1.67) للحصول على أفضل راحة وحماية ممكنة بالذات في المقاسات والدرجات العالية.
                        </p>
                    </div>
                </Card.Body>
            </Card>
        </Container>
    );
};

export default LensConsultant;
