import React from 'react';
import { Container, Card } from 'react-bootstrap';
import { Sliders } from 'lucide-react';
import RoleManagement from '../../components/Settings/RoleManagement';

const RolesPermissions = () => {
    return (
        <Container fluid className="p-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h3 className="mb-0">
                    <Sliders size={24} className="me-2 text-primary" />
                    الأدوار والصلاحيات
                </h3>
            </div>

            <Card className="shadow-sm border-0 mt-3">
                <Card.Body>
                    <RoleManagement />
                </Card.Body>
            </Card>
        </Container>
    );
};

export default RolesPermissions;
