import React, { useState, useEffect } from 'react';
import { Modal, Form, Button, Row, Col } from 'react-bootstrap';
import { Activity, Save } from 'lucide-react';
import { customerService } from '../../services/customerService';
import { toast } from 'react-toastify';

import { MEDICAL_CONDITIONS } from '../../constants/medicalConditions';

const MedicalHistoryModal = ({ show, onHide, customer, onUpdate, disableDbSave = false }) => {
    const [selectedConditions, setSelectedConditions] = useState([]);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (customer?.medicalHistory) {
            setSelectedConditions(customer.medicalHistory);
        } else {
            setSelectedConditions([]);
        }
    }, [customer, show]);

    const handleToggle = (conditionId) => {
        setSelectedConditions(prev =>
            prev.includes(conditionId)
                ? prev.filter(id => id !== conditionId)
                : [...prev, conditionId]
        );
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            // If customer exists in DB and we shouldn't bypass DB save, update their profile immediately
            if (customer?.id && !disableDbSave) {
                await customerService.update(customer.id, {
                    medicalHistory: selectedConditions
                });
            }

            // Always update parent form state (works for both new and existing customers)
            onUpdate(selectedConditions);
            onHide();
        } catch (error) {
            console.error("Error saving medical history:", error);
            alert("فشل حفظ الحالة المرضية");
        }
        setSaving(false);
    };

    return (
        <Modal show={show} onHide={onHide} centered>
            <Modal.Header closeButton className="bg-info text-white p-3">
                <Modal.Title style={{ fontSize: 18 }}>
                    <Activity size={20} className="me-2" />
                    الحالة المرضية للعميل
                </Modal.Title>
            </Modal.Header>
            <Modal.Body className="bg-light p-4">
                <p className="text-muted mb-4" style={{ fontSize: 13 }}>
                    اختر الحالات المرضية الخاصة بالعميل {customer?.name}:
                </p>
                <div className="medical-grid">
                    <Row>
                        {MEDICAL_CONDITIONS.map((condition) => (
                            <Col xs={6} key={condition.id} className="mb-3">
                                <div
                                    className={`condition-item p-2 rounded border d-flex align-items-center justify-content-between ${selectedConditions.includes(condition.id) ? 'bg-primary text-white border-primary' : 'bg-white'}`}
                                    onClick={() => handleToggle(condition.id)}
                                    style={{ cursor: 'pointer', transition: 'all 0.2s' }}
                                >
                                    <div className="d-flex align-items-center">
                                        <span className="me-2" style={{ fontSize: 16 }}>{condition.icon}</span>
                                        <span className="fw-bold" style={{ fontSize: 14 }}>{condition.label}</span>
                                    </div>
                                    <Form.Check
                                        type="checkbox"
                                        checked={selectedConditions.includes(condition.id)}
                                        onChange={() => { }} // Controlled by parent div click
                                        className="mb-0"
                                    />
                                </div>
                            </Col>
                        ))}
                    </Row>
                </div>
            </Modal.Body>
            <Modal.Footer className="bg-white">
                <Button variant="secondary" onClick={onHide} size="sm">إلغاء</Button>
                <Button variant="primary" onClick={handleSave} disabled={saving} size="sm">
                    <Save size={16} className="me-1" />
                    {saving ? 'جاري الحفظ...' : 'حفظ وسجل'}
                </Button>
            </Modal.Footer>

            <style>{`
                .condition-item:hover {
                    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                    transform: translateY(-1px);
                }
                .medical-grid {
                    max-height: 400px;
                    overflow-y: auto;
                    padding-right: 5px;
                }
            `}</style>
        </Modal>
    );
};

export default MedicalHistoryModal;
