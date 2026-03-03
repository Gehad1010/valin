import React from 'react';
import { Container, Card } from 'react-bootstrap';
import { ArrowLeftRight } from 'lucide-react';

const ClinicReferrals = () => {
    return (
        <Container fluid className="p-4" dir="rtl">
            <h3 className="mb-4 text-primary d-flex align-items-center">
                <ArrowLeftRight className="me-2" size={24} />
                الإحالات الصادرة (Prizma Link)
            </h3>
            <Card className="shadow-sm border-0">
                <Card.Body className="text-center p-5 text-muted">
                    <h5>جاري العمل على هذه الشاشة...</h5>
                    <p>هنا سيتم استعراض جميع المقاسات التي تم إرسالها لمركز النظارات، وتتبع حالتها (تم التفصيل، قيد الانتظار).</p>
                </Card.Body>
            </Card>
        </Container>
    );
};

export default ClinicReferrals;
