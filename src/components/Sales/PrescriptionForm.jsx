import React, { useRef, useCallback } from 'react';
import { Table, Card, Form } from 'react-bootstrap';
import { useFormikContext } from 'formik';

const PrescriptionForm = ({ includeVA = false }) => {
    const { values, setFieldValue, handleBlur } = useFormikContext();
    const [mode, setMode] = React.useState('classic'); // Default to classic
    const inputRefs = useRef({});

    // Field order for Tab navigation: Visual flow from Left to Right (Final Image Sync)
    // OD (Sph->Cyl->Axis) -> PD Far -> PD Near -> OS (Sph->Cyl->Axis) -> Add
    const fieldOrder = [
        'OD.sph', 'OD.cyl', 'OD.axis', 'pdFar', 'pdNear', 'OS.sph', 'OS.cyl', 'OS.axis',
        'global_add'
    ];

    // Transposition Calculation logic
    const getTransposed = useCallback((eye) => {
        const sph = parseFloat(values.prescription[eye]?.sph || 0);
        const cyl = parseFloat(values.prescription[eye]?.cyl || 0);
        const axis = parseInt(values.prescription[eye]?.axis || 0);

        if (isNaN(sph) && isNaN(cyl)) return null;
        if (isNaN(sph) || isNaN(cyl)) return null;

        const newSph = (sph + cyl).toFixed(2);
        const newCyl = (-cyl).toFixed(2);
        let newAxis = isNaN(axis) ? 0 : axis + 90;
        if (newAxis > 180) newAxis -= 180;

        return {
            sph: (parseFloat(newSph) >= 0 ? '+' : '') + newSph,
            cyl: (parseFloat(newCyl) >= 0 ? '+' : '') + newCyl,
            axis: isNaN(axis) ? '' : newAxis
        };
    }, [values.prescription]);

    const applyTransposition = useCallback((eye) => {
        const trans = getTransposed(eye);
        if (trans) {
            setFieldValue(`prescription.${eye}.sph`, trans.sph);
            setFieldValue(`prescription.${eye}.cyl`, trans.cyl);
            setFieldValue(`prescription.${eye}.axis`, String(trans.axis));
        }
    }, [getTransposed, setFieldValue]);

    // Toggle sign (+/-)
    const toggleSign = useCallback((eye, field) => {
        const path = `prescription.${eye}.${field}`;
        let val = String(values.prescription[eye]?.[field] || '');

        if (val.startsWith('-')) {
            const num = val.substring(1) || '0.00';
            setFieldValue(path, '+' + (num.includes('.') ? num : parseFloat(num).toFixed(2)));
        } else if (val.startsWith('+')) {
            const num = val.substring(1) || '0.00';
            setFieldValue(path, '-' + (num.includes('.') ? num : parseFloat(num).toFixed(2)));
        } else {
            setFieldValue(path, '-' + (val || '0.00'));
        }
    }, [values.prescription, setFieldValue]);

    // Smart RX input handler
    const handleRxChange = useCallback((eye, field, rawValue) => {
        if (rawValue === '' || rawValue === '-' || rawValue === '+') {
            const path = eye ? `prescription.${eye}.${field}` : `prescription.${field}`;
            setFieldValue(path, rawValue);
            return;
        }

        if (field === 'global_add') {
            let cleaned = rawValue.replace(/[^0-9.+\-]/g, '');
            setFieldValue('prescription.OD.add', cleaned);
            setFieldValue('prescription.OS.add', cleaned);
            return;
        }

        let cleaned = rawValue.replace(/[^0-9.+\-]/g, '');
        const path = eye ? `prescription.${eye}.${field}` : `prescription.${field}`;
        setFieldValue(path, cleaned);
    }, [setFieldValue]);

    // Format on blur
    const handleRxBlur = useCallback((e, eye, field) => {
        handleBlur(e);
        const path = eye ? `prescription.${eye}.${field}` : `prescription.${field}`;
        let val = String(eye ? values.prescription[eye]?.[field] : values.prescription[field]);

        if (field === 'global_add') {
            let num = parseFloat(val);
            if (isNaN(num)) return;
            const formatted = (num >= 0 ? '+' : '') + num.toFixed(2);
            setFieldValue('prescription.OD.add', formatted);
            setFieldValue('prescription.OS.add', formatted);
            return;
        }

        if (!val || val === '' || val === '+' || val === '-') return;

        let num = parseFloat(val);
        if (isNaN(num)) return;

        if (['sph', 'cyl', 'add'].includes(field)) {
            const formatted = num.toFixed(2);
            setFieldValue(path, (num >= 0 ? '+' : '') + formatted);
        }
    }, [handleBlur, values.prescription, setFieldValue]);

    const handleKeyDown = useCallback((e, fieldKey) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const [eye, field] = fieldKey.includes('.') ? fieldKey.split('.') : [null, fieldKey];
            const actualField = field || fieldKey;

            let currentVal = eye ? values.prescription[eye]?.[actualField] : values.prescription[actualField];
            if (currentVal === '' || currentVal === '+' || currentVal === '-') currentVal = '0';

            let num = parseFloat(currentVal);
            const step = (actualField === 'axis' || actualField.startsWith('pd')) ? 1 : 0.25;
            let newVal = e.key === 'ArrowUp' ? num + step : num - step;

            let formatted = (actualField === 'axis' || actualField.startsWith('pd'))
                ? String(Math.round(newVal))
                : (newVal >= 0 ? '+' : '') + newVal.toFixed(2);

            const path = eye ? `prescription.${eye}.${actualField}` : `prescription.${actualField}`;
            setFieldValue(path, formatted);
            return;
        }

        if (e.key === 'Enter') {
            e.preventDefault();
            const currentIdx = fieldOrder.indexOf(fieldKey);
            if (currentIdx < fieldOrder.length - 1) {
                const nextKey = fieldOrder[currentIdx + 1];
                inputRefs.current[nextKey]?.focus();
                inputRefs.current[nextKey]?.select();
            }
        }
    }, [fieldOrder, values.prescription, setFieldValue]);

    const renderInput = (eye, field, tabIdx, placeholder = '') => {
        const fieldKey = `${eye}.${field}`;
        const value = String(values.prescription[eye]?.[field] ?? '');
        const isSphCylAdd = ['sph', 'cyl', 'add'].includes(field);

        return (
            <div className="rx-input-container">
                <Form.Control
                    ref={el => inputRefs.current[fieldKey] = el}
                    type="text"
                    inputMode="decimal"
                    name={`prescription.${eye}.${field}`}
                    value={value}
                    onChange={(e) => handleRxChange(eye, field, e.target.value)}
                    onBlur={(e) => handleRxBlur(e, eye, field)}
                    onKeyDown={(e) => handleKeyDown(e, fieldKey)}
                    onFocus={(e) => e.target.select()}
                    size="sm"
                    className="text-center rx-input"
                    tabIndex={tabIdx}
                    placeholder={placeholder || (isSphCylAdd ? '±0.00' : '')}
                    autoComplete="off"
                />
                {isSphCylAdd && (
                    <button
                        type="button"
                        className={`rx-sign-toggle ${value.startsWith('-') ? 'is-minus' : 'is-plus'}`}
                        onClick={(e) => {
                            e.preventDefault();
                            toggleSign(eye, field);
                        }}
                        title="تبديل الإشارة (+/-)"
                    >
                        {value.startsWith('-') ? '-' : '+'}
                    </button>
                )}
                {field === 'cyl' && parseFloat(value) > 0 && (
                    <button
                        type="button"
                        className="rx-trans-btn"
                        onClick={(e) => {
                            e.preventDefault();
                            applyTransposition(eye);
                        }}
                        title="تحوير"
                    >
                        تحوير
                    </button>
                )}
            </div>
        );
    };

    const renderModern = () => (
        <Table bordered className="text-center align-middle rx-table mb-0">
            <thead>
                <tr>
                    <th style={{ width: 60 }}>العين</th>
                    <th>SPH</th>
                    <th>CYL</th>
                    <th>AXIS</th>
                    <th>ADD</th>
                    <th style={{ width: 80 }}>PD</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td className="fw-bold text-primary">OD<br /><small className="text-muted fw-normal">اليمنى</small></td>
                    <td>{renderInput('OD', 'sph', 20)}</td>
                    <td>{renderInput('OD', 'cyl', 21)}</td>
                    <td>{renderInput('OD', 'axis', 22)}</td>
                    <td>{renderInput('OD', 'add', 23)}</td>
                    <td rowSpan="2" className="align-middle bg-white pb-0">
                        <Form.Control
                            ref={el => inputRefs.current['pdFar'] = el}
                            type="text"
                            inputMode="decimal"
                            name="prescription.pdFar"
                            value={values.prescription.pdFar || ''}
                            onChange={(e) => handleRxChange(null, 'pdFar', e.target.value)}
                            onBlur={(e) => handleBlur(e)}
                            onKeyDown={(e) => handleKeyDown(e, 'pdFar')}
                            onFocus={(e) => e.target.select()}
                            size="sm"
                            className="text-center rx-input mb-1"
                            placeholder="Far"
                            tabIndex={28}
                            autoComplete="off"
                        />
                        <Form.Control
                            ref={el => inputRefs.current['pdNear'] = el}
                            type="text"
                            inputMode="decimal"
                            name="prescription.pdNear"
                            value={values.prescription.pdNear || ''}
                            onChange={(e) => handleRxChange(null, 'pdNear', e.target.value)}
                            onBlur={(e) => handleBlur(e)}
                            onKeyDown={(e) => handleKeyDown(e, 'pdNear')}
                            onFocus={(e) => e.target.select()}
                            size="sm"
                            className="text-center rx-input"
                            placeholder="Near"
                            tabIndex={29}
                            autoComplete="off"
                        />
                    </td>
                </tr>
                <tr>
                    <td className="fw-bold text-success">OS<br /><small className="text-muted fw-normal">اليسرى</small></td>
                    <td>{renderInput('OS', 'sph', 24)}</td>
                    <td>{renderInput('OS', 'cyl', 25)}</td>
                    <td>{renderInput('OS', 'axis', 26)}</td>
                    <td>{renderInput('OS', 'add', 27)}</td>
                </tr>
            </tbody>
        </Table>
    );

    const renderClassic = () => {
        const transOD = getTransposed('OD');
        const transOS = getTransposed('OS');

        const odReadingSph = (parseFloat(values.prescription.OD.sph || 0) + parseFloat(values.prescription.OD.add || 0)).toFixed(2);
        const osReadingSph = (parseFloat(values.prescription.OS.sph || 0) + parseFloat(values.prescription.OS.add || 0)).toFixed(2);

        const EyeBlock = (eyeLabel, eyeName, bgColor, sphIdx, cylIdx, axisIdx, readingSph) => (
            <div className="flex-grow-1 border rounded shadow-sm overflow-hidden" style={{ minWidth: 'min-content' }}>
                <div className={`text-white text-center py-2 fw-bold`} style={{ backgroundColor: bgColor, fontSize: '1.2rem', letterSpacing: '2px' }}>
                    {eyeLabel}
                </div>

                <div className="d-flex bg-light text-muted text-center border-bottom fw-bold" style={{ fontSize: '0.85rem' }}>
                    <div className="py-2 border-end" style={{ flex: '1', minWidth: '35px' }}></div>
                    <div className="py-2 border-end" style={{ flex: '2' }}>SPH</div>
                    <div className="py-2 border-end" style={{ flex: '2' }}>CYL</div>
                    <div className="py-2" style={{ flex: '2' }}>AXIS</div>
                </div>

                <div className="d-flex text-center align-items-stretch border-bottom bg-white">
                    <div className="fw-bold bg-danger bg-opacity-10 text-danger d-flex align-items-center justify-content-center border-end" style={{ flex: '1', fontSize: '1.2rem', minWidth: '35px' }}>D</div>
                    <div className="border-end p-1 d-flex align-items-center justify-content-center position-relative" style={{ flex: '2' }}>{renderInput(eyeName, 'sph', sphIdx)}</div>
                    <div className="border-end p-1 d-flex align-items-center justify-content-center position-relative" style={{ flex: '2' }}>{renderInput(eyeName, 'cyl', cylIdx)}</div>
                    <div className="p-1 d-flex align-items-center justify-content-center position-relative" style={{ flex: '2' }}>{renderInput(eyeName, 'axis', axisIdx)}</div>
                </div>

                <div className="d-flex text-center align-items-stretch" style={{ backgroundColor: '#fdfdfd' }}>
                    <div className="fw-bold bg-danger bg-opacity-10 text-danger d-flex align-items-center justify-content-center border-end" style={{ flex: '1', fontSize: '1.2rem', minWidth: '35px' }}>R</div>
                    <div className="fw-bold py-2 border-end text-secondary d-flex align-items-center justify-content-center" style={{ flex: '2', fontSize: '1.1rem' }}>{parseFloat(readingSph) >= 0 ? '+' : ''}{readingSph}</div>
                    <div className="fw-bold py-2 border-end text-secondary d-flex align-items-center justify-content-center" style={{ flex: '2', fontSize: '1.1rem' }}>{values.prescription[eyeName]?.cyl || '0.00'}</div>
                    <div className="fw-bold py-2 text-secondary d-flex align-items-center justify-content-center" style={{ flex: '2', fontSize: '1.1rem' }}>{values.prescription[eyeName]?.axis || '0'}</div>
                </div>
            </div>
        );

        return (
            <div className="classic-rx-container">
                <div className="d-flex flex-column flex-sm-row gap-3 justify-content-center align-items-stretch mb-3 mt-2 px-2">
                    {/* Right Eye */}
                    {EyeBlock('R (OD)', 'OD', '#1a1a1a', 10, 11, 12, odReadingSph)}

                    {/* IPD Section */}
                    <div className="d-flex flex-row flex-sm-column justify-content-center align-items-center gap-2 px-1">
                        <div className="border bg-white rounded p-1 text-center shadow-sm w-100" style={{ minWidth: '80px' }}>
                            <div className="small text-muted fw-bold mb-1" style={{ fontSize: '0.7rem' }}>Far IPD</div>
                            <Form.Control
                                ref={el => inputRefs.current['pdFar'] = el}
                                type="text"
                                inputMode="decimal"
                                name="prescription.pdFar"
                                value={values.prescription.pdFar || ''}
                                onChange={(e) => handleRxChange(null, 'pdFar', e.target.value)}
                                onBlur={(e) => handleBlur(e)}
                                onKeyDown={(e) => handleKeyDown(e, 'pdFar')}
                                onFocus={(e) => e.target.select()}
                                size="sm"
                                className="text-center rx-input pd-main-input mx-auto"
                                style={{ maxWidth: '80px', fontSize: '1.1rem' }}
                                placeholder="---"
                                tabIndex={16}
                                autoComplete="off"
                            />
                        </div>
                        <div className="border bg-white rounded p-1 text-center shadow-sm w-100" style={{ minWidth: '80px' }}>
                            <div className="small text-muted fw-bold mb-1" style={{ fontSize: '0.7rem' }}>Near IPD</div>
                            <Form.Control
                                ref={el => inputRefs.current['pdNear'] = el}
                                type="text"
                                inputMode="decimal"
                                name="prescription.pdNear"
                                value={values.prescription.pdNear || ''}
                                onChange={(e) => handleRxChange(null, 'pdNear', e.target.value)}
                                onBlur={(e) => handleBlur(e)}
                                onKeyDown={(e) => handleKeyDown(e, 'pdNear')}
                                onFocus={(e) => e.target.select()}
                                size="sm"
                                className="text-center rx-input pd-main-input mx-auto"
                                style={{ maxWidth: '80px', fontSize: '1.1rem' }}
                                placeholder="---"
                                tabIndex={17}
                                autoComplete="off"
                            />
                        </div>
                    </div>

                    {/* Left Eye */}
                    {EyeBlock('L (OS)', 'OS', '#1a1a1a', 13, 14, 15, osReadingSph)}
                </div>

                <div className="rx-footer-tools mt-3 p-3 bg-light rounded shadow-sm border mx-2 mb-2">
                    <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-4">
                        {/* Add Field & VA Field */}
                        <div className="add-tool-container d-flex flex-column flex-sm-row gap-3">
                            <Form.Group className="d-flex align-items-center gap-2">
                                <Form.Label className="mb-0 fw-bold text-primary" style={{ fontSize: 16 }}>Add.:</Form.Label>
                                <Form.Control
                                    ref={el => inputRefs.current['global_add'] = el}
                                    type="text"
                                    inputMode="decimal"
                                    className="text-center fw-bold bg-white"
                                    style={{ width: 100, fontSize: 16, height: 40, border: '2px solid #007bff' }}
                                    value={values.prescription.OD?.add || ''}
                                    onChange={(e) => handleRxChange(null, 'global_add', e.target.value)}
                                    onBlur={(e) => handleRxBlur(e, null, 'global_add')}
                                    placeholder="±0.00"
                                    tabIndex={17}
                                />
                            </Form.Group>

                            {includeVA && (
                                <div className="d-flex gap-3 align-items-center flex-wrap mobile-va-container">
                                    <Form.Group className="d-flex align-items-center gap-2">
                                        <Form.Label className="mb-0 fw-bold text-danger" style={{ fontSize: 14, whiteSpace: 'nowrap' }}>VA (R):</Form.Label>
                                        <Form.Control
                                            type="text"
                                            className="text-center fw-bold bg-white"
                                            style={{ width: 70, fontSize: 14, height: 40 }}
                                            value={values.prescription.OD?.va || ''}
                                            onChange={(e) => setFieldValue('prescription.OD.va', e.target.value)}
                                            placeholder="6/6"
                                        />
                                    </Form.Group>
                                    <Form.Group className="d-flex align-items-center gap-2">
                                        <Form.Label className="mb-0 fw-bold text-success" style={{ fontSize: 14, whiteSpace: 'nowrap' }}>VA (L):</Form.Label>
                                        <Form.Control
                                            type="text"
                                            className="text-center fw-bold bg-white"
                                            style={{ width: 70, fontSize: 14, height: 40 }}
                                            value={values.prescription.OS?.va || ''}
                                            onChange={(e) => setFieldValue('prescription.OS.va', e.target.value)}
                                            placeholder="6/6"
                                        />
                                    </Form.Group>
                                </div>
                            )}
                        </div>

                        {/* Transposition Display */}
                        <div className="transposition-realtime d-flex flex-column flex-sm-row gap-3 w-100" style={{ maxWidth: 'fit-content' }}>
                            <div className="trans-eye-card flex-grow-1">
                                <span className="trans-header">معادلة التحوير (R)</span>
                                <div className="trans-content">
                                    <span className="sph">{transOD?.sph || '--'}</span>
                                    <span className="sep">/</span>
                                    <span className="cyl">{transOD?.cyl || '--'}</span>
                                    <span className="sep">/</span>
                                    <span className="axis">{transOD?.axis || '--'}°</span>
                                </div>
                            </div>
                            <div className="trans-eye-card flex-grow-1">
                                <span className="trans-header">معادلة التحوير (L)</span>
                                <div className="trans-content">
                                    <span className="sph">{transOS?.sph || '--'}</span>
                                    <span className="sep">/</span>
                                    <span className="cyl">{transOS?.cyl || '--'}</span>
                                    <span className="sep">/</span>
                                    <span className="axis">{transOS?.axis || '--'}°</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <Card className="mb-3 overflow-hidden">
            <Card.Header className="bg-white d-flex justify-content-between align-items-center py-2 border-bottom">
                <h5 className="card-title mb-0" style={{ fontSize: 15, fontWeight: 700 }}>مقاسات النظر (RX)</h5>
                <Form.Check
                    type="switch"
                    id="rx-mode-switch"
                    label={<span style={{ fontSize: 11, fontWeight: 600 }}>{mode === 'classic' ? 'الوضع الكلاسيكي' : 'الوضع الحديث'}</span>}
                    checked={mode === 'classic'}
                    onChange={() => setMode(m => m === 'modern' ? 'classic' : 'modern')}
                    className="ms-2"
                />
            </Card.Header>
            <Card.Body className="p-0">
                <div className="table-responsive">
                    {mode === 'modern' ? renderModern() : renderClassic()}
                </div>
            </Card.Body>

            <style>{`
                .classic-rx-container {
                    direction: ltr;
                }
                .rx-table th {
                    font-size: 11px;
                    font-weight: 600;
                    color: #495057;
                    padding: 8px 4px;
                }
                .classic-image-sync .eye-label-od, .classic-image-sync .eye-label-os {
                    background: #1a1a1a;
                    color: white;
                    font-size: 18px;
                    font-weight: 800;
                    padding: 4px;
                    border-color: #1a1a1a;
                }
                .vertical-label {
                    writing-mode: vertical-rl;
                    text-orientation: upright;
                    color: white;
                    font-weight: 900;
                    width: 35px;
                    font-size: 16px;
                    text-align: center;
                    border: 2px solid #333 !important;
                }
                .label-distance { background: #d32f2f; }
                .label-reading { background: #d32f2f; }
                
                .pd-spacer { background: white; border-bottom: none !important; }
                .pd-label { font-size: 10px !important; letter-spacing: 0.5px; }
                
                .reading-val {
                    font-weight: 700;
                    color: #2c3e50;
                    font-size: 14px;
                    background: #fdfdfd;
                }
                
                .rx-input-container {
                    position: relative;
                    display: flex;
                    align-items: center;
                    width: 100%;
                }
                .rx-input {
                    font-size: 15px !important;
                    font-weight: 700;
                    padding: 8px 1px !important;
                    border-radius: 4px !important;
                    min-width: 40px;
                    width: 100%;
                    border: 1px solid #ced4da;
                }
                .rx-input:focus {
                    border-color: #007bff;
                    box-shadow: 0 0 0 0.2rem rgba(0,123,255,0.1);
                }
                .pd-main-input {
                    background: #fff;
                    border: 2px solid #6c757d;
                }
                
                .rx-sign-toggle {
                    position: absolute;
                    left: 2px;
                    top: 50%;
                    transform: translateY(-50%);
                    width: 22px;
                    height: 22px;
                    border-radius: 50%;
                    border: none;
                    font-size: 13px;
                    font-weight: bold;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    z-index: 5;
                    box-shadow: 0 1px 3px rgba(0,0,0,0.2);
                }
                .rx-sign-toggle.is-plus { background: #e3f2fd; color: #1976d2; }
                .rx-sign-toggle.is-minus {
                    color: #d32f2f;
                }
                
                .rx-trans-btn {
                    position: absolute;
                    right: 2px;
                    top: -12px;
                    font-size: 10px;
                    background: #ffc107;
                    color: #000;
                    border: none;
                    border-radius: 4px;
                    padding: 2px 6px;
                    font-weight: 700;
                    cursor: pointer;
                    z-index: 10;
                    box-shadow: 0 1px 2px rgba(0,0,0,0.2);
                }

                @media (max-width: 768px) {
                    .rx-table {
                        min-width: 600px;
                    }
                    .classic-image-sync .eye-label-od, .classic-image-sync .eye-label-os {
                        font-size: 14px;
                        padding: 2px;
                    }
                    .rx-table th {
                        font-size: 10px;
                        padding: 4px 1px;
                        letter-spacing: -0.5px;
                    }
                    .vertical-label {
                        width: 20px;
                        font-size: 12px;
                    }
                    .rx-input {
                        font-size: 13px !important;
                        padding: 6px 0px !important;
                        min-width: 35px;
                    }
                    .reading-val {
                        font-size: 12px;
                        padding: 4px !important;
                    }
                    .add-tool-container {
                        flex-direction: column;
                        align-items: flex-start !important;
                        gap: 10px !important;
                    }
                    .add-tool-container > div {
                        margin-left: 0 !important;
                        padding-left: 0 !important;
                        border-left: none !important;
                    }
                    .transposition-realtime {
                        flex-direction: column;
                        gap: 10px !important;
                        width: 100%;
                    }
                    .trans-eye-card {
                        width: 100%;
                    }
                    .rx-footer-tools {
                        padding: 10px !important;
                    }
                }
                /* Transposition Cards */
                .trans-eye-card {
                    background: #fff;
                    border: 1px solid #dee2e6;
                    border-radius: 6px;
                    padding: 4px 10px;
                    min-width: 150px;
                    text-align: center;
                }
                .trans-header {
                    display: block;
                    font-size: 11px;
                    font-weight: 700;
                    color: #6c757d;
                    margin-bottom: 2px;
                    direction: rtl;
                }
                .trans-content {
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                    font-weight: 800;
                    font-size: 15px;
                }
                .trans-content .sep { color: #ced4da; margin: 0 4px; }
                .trans-content .sph { color: #007bff; }
                .trans-content .cyl { color: #dc3545; }
                .trans-content .axis { color: #212529; }
            `}</style>
        </Card>
    );
};

export default PrescriptionForm;
