import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner } from 'react-bootstrap';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Formik } from 'formik';
import * as Yup from 'yup';
// import logo from '../assets/images/logo-dark.png'; // Placeholder

const Login = () => {
    const { login, userProfile } = useAuth();
    const navigate = useNavigate();
    const [error, setError] = useState('');
    const [isLoggingIn, setIsLoggingIn] = useState(false);

    // Smart Routing: Watch for userProfile to be populated after successful login
    useEffect(() => {
        if (userProfile) {
            if (userProfile.role === 'super_admin') {
                navigate('/companies'); // System Admin
            } else if (userProfile.labId || userProfile.role === 'lab') {
                navigate('/lab'); // Lab Portal
            } else if (userProfile.clinicId || userProfile.role === 'clinic') {
                navigate('/clinic'); // Future Clinic Portal
            } else {
                navigate('/dashboard'); // Standard Shop Admin / Sales
            }
        }
    }, [userProfile, navigate]);

    const validationSchema = Yup.object().shape({
        email: Yup.string().required('البريد الإلكتروني مطلوب'),
        password: Yup.string().required('كلمة المرور مطلوبة'),
    });

    const handleLogin = async (values, { setSubmitting }) => {
        setError('');
        setIsLoggingIn(true);
        try {
            await login(values.email, values.password);
            // We no longer navigate immediately. The useEffect will trigger 
            // once Firebase auth completes and the context fetches userProfile.
        } catch (err) {
            setError('فشل تسجيل الدخول: تحقق من البيانات');
            console.error(err);
            setIsLoggingIn(false);
        }
        setSubmitting(false);
    };

    return (
        <div className="account-pages my-5 pt-sm-5">
            <Container>
                <Row className="justify-content-center">
                    <Col md={8} lg={6} xl={5}>
                        <Card className="overflow-hidden">
                            <div className="bg-primary-subtle">
                                <Row>
                                    <Col xs={7}>
                                        <div className="text-primary p-4">
                                            <h5 className="text-primary">مرحباً بعودتك!</h5>
                                            <p>سجل الدخول للمتابعة إلى Prisma.</p>
                                        </div>
                                    </Col>
                                    <Col xs={5} className="align-self-end">
                                        {/* Placeholder for illustration */}
                                        <img src="" alt="" className="img-fluid" />
                                    </Col>
                                </Row>
                            </div>
                            <Card.Body className="pt-0">
                                <div className="p-2">
                                    {error && <Alert variant="danger">{error}</Alert>}

                                    {isLoggingIn && !error ? (
                                        <div className="text-center py-5">
                                            <Spinner animation="border" variant="primary" />
                                            <p className="mt-3 mb-0 text-muted">جاري توجيهك إلى النظام...</p>
                                        </div>
                                    ) : (
                                        <Formik
                                            initialValues={{ email: '', password: '' }}
                                            validationSchema={validationSchema}
                                            onSubmit={handleLogin}
                                        >
                                            {({
                                                values,
                                                errors,
                                                touched,
                                                handleChange,
                                                handleBlur,
                                                handleSubmit,
                                                isSubmitting,
                                            }) => (
                                                <Form className="form-horizontal" onSubmit={handleSubmit}>
                                                    <div className="mb-3">
                                                        <Form.Label>البريد الإلكتروني</Form.Label>
                                                        <Form.Control
                                                            type="text"
                                                            name="email"
                                                            placeholder="admin@themesbrand.com"
                                                            onChange={handleChange}
                                                            onBlur={handleBlur}
                                                            value={values.email}
                                                            isInvalid={touched.email && errors.email}
                                                        />
                                                        <Form.Control.Feedback type="invalid">
                                                            {errors.email}
                                                        </Form.Control.Feedback>
                                                    </div>

                                                    <div className="mb-3">
                                                        <Form.Label>كلمة المرور</Form.Label>
                                                        <Form.Control
                                                            type="password"
                                                            name="password"
                                                            placeholder="كلمة المرور"
                                                            onChange={handleChange}
                                                            onBlur={handleBlur}
                                                            value={values.password}
                                                            isInvalid={touched.password && errors.password}
                                                        />
                                                        <Form.Control.Feedback type="invalid">
                                                            {errors.password}
                                                        </Form.Control.Feedback>
                                                    </div>

                                                    <div className="mt-3 d-grid">
                                                        <Button
                                                            variant="primary"
                                                            className="waves-effect waves-light"
                                                            type="submit"
                                                            disabled={isSubmitting}
                                                        >
                                                            تسجيل الدخول
                                                        </Button>
                                                    </div>

                                                    <div className="mt-4 text-center">
                                                        <p className="mb-0">للأغراض التجريبية، استخدم <br /> <strong>mock@test.com</strong> / <strong>password</strong></p>
                                                    </div>
                                                </Form>
                                            )}
                                        </Formik>
                                    )}
                                </div>
                            </Card.Body>
                        </Card>
                    </Col>
                </Row>
            </Container>
        </div>
    );
};

export default Login;
