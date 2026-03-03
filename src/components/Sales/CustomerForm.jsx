import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Row, Col, Form, Card } from 'react-bootstrap';
import { useFormikContext } from 'formik';
import { useAuth } from '../../context/AuthContext';
import { Search, UserCheck, Plus } from 'lucide-react';

const CustomerForm = ({ onOpenMedicalHistory }) => {
    const { values, handleChange, handleBlur, setFieldValue } = useFormikContext();
    const { userProfile } = useAuth();
    const [suggestions, setSuggestions] = useState([]);
    const [showDropdown, setShowDropdown] = useState(false);
    const [loading, setLoading] = useState(false);
    const [found, setFound] = useState(false);
    const dropdownRef = useRef(null);
    const phoneRef = useRef(null);
    const nameRef = useRef(null);
    const debounceRef = useRef(null);

    // Close dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setShowDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Debounced search as user types phone number
    const handlePhoneChange = useCallback((e) => {
        handleChange(e);
        setFound(false);
        setFieldValue('customer.id', null);

        const phone = e.target.value.replace(/\s/g, '');

        // Clear previous timeout
        if (debounceRef.current) clearTimeout(debounceRef.current);

        if (phone.length < 3) {
            setSuggestions([]);
            setShowDropdown(false);
            return;
        }

        debounceRef.current = setTimeout(async () => {
            setLoading(true);
            try {
                const { customerService } = await import('../../services/customerService');
                const results = await customerService.searchByPhone(phone, userProfile?.companyId);
                setSuggestions(results);
                setShowDropdown(results.length > 0);
            } catch (err) {
                console.error('Search error:', err);
            }
            setLoading(false);
        }, 300);
    }, [handleChange, setFieldValue, userProfile?.companyId]);

    // Select a customer from the dropdown
    const selectCustomer = (customer) => {
        setFieldValue('customer.phone', customer.phone || '');
        setFieldValue('customer.name', customer.name || '');
        setFieldValue('customer.id', customer.id);
        const finalDob = customer.dob || customer.birthDate || '';
        if (finalDob) setFieldValue('customer.dob', finalDob);
        setFound(true);
        setShowDropdown(false);
        setSuggestions([]);

        // Focus next field after selection
        setTimeout(() => nameRef.current?.focus(), 100);
    };

    // Phone Enter → jump to name
    const handlePhoneKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            nameRef.current?.focus();
        }
        // Arrow key navigation in dropdown
        if (showDropdown && suggestions.length > 0) {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                // Focus the first item in dropdown
                const items = dropdownRef.current?.querySelectorAll('.ac-item');
                if (items?.length) items[0].focus();
            }
        }
    };

    return (
        <Card className="mb-3">
            <Card.Header className="bg-transparent d-flex justify-content-between align-items-center py-2">
                <div className="d-flex align-items-center gap-2">
                    <h5 className="card-title mb-0" style={{ fontSize: 15 }}>بيانات العميل</h5>
                    {found && <span className="badge badge-soft-success d-flex align-items-center gap-1"><UserCheck size={13} />عميل سابق</span>}
                </div>
                <div className="d-flex align-items-center gap-2">
                    {loading && <span className="text-muted" style={{ fontSize: 12 }}><Search size={13} className="me-1" />جاري البحث...</span>}
                    {(values.customer.id || values.customer.name) && (
                        <button
                            type="button"
                            className="btn btn-sm btn-outline-info d-flex align-items-center gap-1 py-1"
                            onClick={onOpenMedicalHistory}
                            style={{ fontSize: 12 }}
                        >
                            <Plus size={14} /> الحالة المرضية
                        </button>
                    )}
                </div>
            </Card.Header>
            <Card.Body>
                <Row>
                    {/* Phone Field with Autocomplete */}
                    <Col md={4}>
                        <Form.Group className="mb-3 position-relative" ref={dropdownRef}>
                            <Form.Label>رقم الموبايل</Form.Label>
                            <Form.Control
                                ref={phoneRef}
                                type="tel"
                                name="customer.phone"
                                value={values.customer.phone}
                                onChange={handlePhoneChange}
                                onKeyDown={handlePhoneKeyDown}
                                onFocus={() => suggestions.length > 0 && setShowDropdown(true)}
                                placeholder="01xxxxxxxxx"
                                autoComplete="off"
                                tabIndex={1}
                            />

                            {/* Autocomplete Dropdown */}
                            {showDropdown && (
                                <div className="ac-dropdown">
                                    {suggestions.map((cust, i) => (
                                        <button
                                            key={cust.id}
                                            className="ac-item"
                                            onClick={() => selectCustomer(cust)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') { e.preventDefault(); selectCustomer(cust); }
                                                if (e.key === 'ArrowDown') {
                                                    e.preventDefault();
                                                    const next = e.target.nextElementSibling;
                                                    if (next) next.focus();
                                                }
                                                if (e.key === 'ArrowUp') {
                                                    e.preventDefault();
                                                    const prev = e.target.previousElementSibling;
                                                    if (prev) prev.focus(); else phoneRef.current?.focus();
                                                }
                                                if (e.key === 'Escape') {
                                                    setShowDropdown(false);
                                                    phoneRef.current?.focus();
                                                }
                                            }}
                                            tabIndex={0}
                                            type="button"
                                        >
                                            <span className="ac-item-phone">{cust.phone}</span>
                                            <span className="ac-item-name">{cust.name}</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </Form.Group>
                    </Col>

                    {/* Customer Name */}
                    <Col md={4}>
                        <Form.Group className="mb-3">
                            <Form.Label>اسم العميل</Form.Label>
                            <Form.Control
                                ref={nameRef}
                                type="text"
                                name="customer.name"
                                value={values.customer.name}
                                onChange={handleChange}
                                onBlur={handleBlur}
                                placeholder="الاسم الثلاثي"
                                tabIndex={2}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        // Jump to DOB field
                                        const dobField = document.querySelector('[name="customer.dob"]');
                                        dobField?.focus();
                                    }
                                }}
                            />
                        </Form.Group>
                    </Col>

                    {/* Date of Birth */}
                    <Col md={4}>
                        <Form.Group className="mb-3">
                            <Form.Label>تاريخ الميلاد</Form.Label>
                            <Form.Control
                                type="date"
                                name="customer.dob"
                                value={values.customer.dob || ''}
                                onChange={handleChange}
                                onBlur={handleBlur}
                                tabIndex={3}
                            />
                            <Form.Text className="text-muted" style={{ fontSize: 11 }}>
                                اختياري - لتذكيرات أعياد الميلاد
                            </Form.Text>
                        </Form.Group>
                    </Col>
                </Row>
            </Card.Body>

            {/* Autocomplete Styles */}
            <style>{`
                .ac-dropdown {
                    position: absolute;
                    top: 100%;
                    left: 0;
                    right: 0;
                    background: #fff;
                    border: 1px solid #eff2f7;
                    border-radius: 4px;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                    z-index: 100;
                    max-height: 220px;
                    overflow-y: auto;
                    margin-top: 2px;
                }
                .ac-item {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    padding: 10px 14px;
                    width: 100%;
                    border: none;
                    background: none;
                    text-align: right;
                    cursor: pointer;
                    transition: background 0.15s;
                    font-family: 'Tajawal', sans-serif;
                    font-size: 13.5px;
                    color: #495057;
                    border-bottom: 1px solid #f8f9fa;
                }
                .ac-item:last-child { border-bottom: none; }
                .ac-item:hover, .ac-item:focus {
                    background: rgba(85, 110, 230, 0.06);
                    outline: none;
                }
                .ac-item-phone {
                    font-weight: 600;
                    direction: ltr;
                    min-width: 110px;
                    color: #556ee6;
                }
                .ac-item-name {
                    color: #74788d;
                    font-size: 12.5px;
                }
            `}</style>
        </Card>
    );
};

export default CustomerForm;
