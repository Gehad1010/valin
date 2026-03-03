import React from 'react';
import { Container, Row, Col, Button, Navbar, Nav } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const LandingPage = () => {
    const { currentUser } = useAuth();

    return (
        <div className="landing-page min-vh-100 bg-light d-flex flex-column">
            {/* Header / Navbar */}
            <Navbar bg="white" expand="lg" className="shadow-sm py-3">
                <Container>
                    <Navbar.Brand className="fw-bold text-primary fs-4">
                        PrizmaOptics
                    </Navbar.Brand>
                    <Navbar.Toggle aria-controls="basic-navbar-nav" />
                    <Navbar.Collapse id="basic-navbar-nav" className="justify-content-end">
                        <Nav>
                            {currentUser ? (
                                <Link to="/login" className="btn btn-primary px-4 rounded-pill">
                                    الذهاب إلى لوحة التحكم
                                </Link>
                            ) : (
                                <Link to="/login" className="btn btn-primary px-4 rounded-pill">
                                    تسجيل الدخول
                                </Link>
                            )}
                        </Nav>
                    </Navbar.Collapse>
                </Container>
            </Navbar>

            {/* Hero Section */}
            <div className="flex-grow-1 d-flex align-items-center py-5">
                <Container>
                    <Row className="align-items-center justify-content-center text-center">
                        <Col lg={8}>
                            <h1 className="display-4 fw-bold text-dark mb-4" style={{ lineHeight: '1.4' }}>
                                النظام الأذكى لإدارة البصريات الحديثة
                            </h1>
                            <p className="lead text-muted mb-5">
                                منصة متكاملة لإدارة المحلات، ربط المعامل، وإدارة العيادات في مكان واحد.
                                انطلق بأعمالك نحو التحول الرقمي مع PrizmaOptics.
                            </p>

                            {!currentUser && (
                                <Link to="/login" className="btn btn-primary btn-lg px-5 rounded-pill shadow-sm">
                                    ابدأ الآن بتسجيل الدخول
                                </Link>
                            )}
                        </Col>
                    </Row>
                </Container>
            </div>

            {/* Simple Footer */}
            <footer className="bg-white py-4 mt-auto border-top">
                <Container className="text-center">
                    <p className="text-muted mb-0 small">
                        &copy; {new Date().getFullYear()} PrizmaOptics. جميع الحقوق محفوظة.
                    </p>
                </Container>
            </footer>
        </div>
    );
};

export default LandingPage;
