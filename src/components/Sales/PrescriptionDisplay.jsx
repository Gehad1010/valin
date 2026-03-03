import React, { useMemo } from 'react';
import { Card, Badge } from 'react-bootstrap';

const PrescriptionDisplay = ({ rx }) => {
    const getTransposed = (eye) => {
        if (!rx || !rx[eye]) return null;
        const sph = parseFloat(rx[eye].sph || 0);
        const cyl = parseFloat(rx[eye].cyl || 0);
        const axis = parseInt(rx[eye].axis || 0);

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
    };

    const transOD = useMemo(() => getTransposed('OD'), [rx]);
    const transOS = useMemo(() => getTransposed('OS'), [rx]);

    const calcReadingSph = (sph, add) => {
        const val = parseFloat(sph || 0) + parseFloat(add || 0);
        if (isNaN(val)) return '+0.00';
        return (val >= 0 ? '+' : '') + val.toFixed(2);
    };

    if (!rx) {
        return <div className="p-3 text-muted text-center border rounded bg-light">لا توجد تفاصيل مقاس نظر مسجلة</div>;
    }

    // Helper block for rendering one eye's measurements
    const EyeBlock = ({ eyeLabel, eyeName, data, bgColor }) => (
        <div className="flex-grow-1 border rounded shadow-sm overflow-hidden" style={{ minWidth: 'min-content' }}>
            <div className={`text-white text-center py-2 fw-bold`} style={{ backgroundColor: bgColor, fontSize: '1.2rem', letterSpacing: '2px' }}>
                {eyeLabel}
            </div>

            {/* Headers */}
            <div className="d-flex bg-light text-muted text-center border-bottom fw-bold" style={{ fontSize: '0.85rem' }}>
                <div className="py-2 border-end" style={{ flex: '1' }}></div>
                <div className="py-2 border-end" style={{ flex: '2' }}>SPH</div>
                <div className="py-2 border-end" style={{ flex: '2' }}>CYL</div>
                <div className="py-2" style={{ flex: '2' }}>AXIS</div>
            </div>

            {/* Distance Row (D) */}
            <div className="d-flex text-center align-items-stretch border-bottom bg-white">
                <div className="fw-bold bg-secondary bg-opacity-10 d-flex align-items-center justify-content-center border-end" style={{ flex: '1', fontSize: '1.2rem' }}>D</div>
                <div className="fw-bold py-3 border-end" style={{ flex: '2', fontSize: '1.1rem' }}>{data?.sph || '+0.00'}</div>
                <div className="fw-bold py-3 border-end" style={{ flex: '2', fontSize: '1.1rem' }}>{data?.cyl || '+0.00'}</div>
                <div className="fw-bold py-3" style={{ flex: '2', fontSize: '1.1rem' }}>{data?.axis || ''}</div>
            </div>

            {/* Reading Row (R) */}
            <div className="d-flex text-center align-items-stretch" style={{ backgroundColor: '#fdfdfd' }}>
                <div className="fw-bold bg-secondary bg-opacity-10 d-flex align-items-center justify-content-center border-end" style={{ flex: '1', fontSize: '1.2rem' }}>R</div>
                <div className="fw-bold py-3 border-end text-secondary" style={{ flex: '2', fontSize: '1.1rem' }}>{calcReadingSph(data?.sph, data?.add)}</div>
                <div className="fw-bold py-3 border-end text-secondary" style={{ flex: '2', fontSize: '1.1rem' }}>{data?.cyl || '0.00'}</div>
                <div className="fw-bold py-3 text-secondary" style={{ flex: '2', fontSize: '1.1rem' }}>{data?.axis || '0'}</div>
            </div>
        </div>
    );

    return (
        <Card className="border shadow-none mb-3" style={{ borderRadius: '8px', overflow: 'hidden' }}>
            <Card.Header className="bg-white border-bottom-0 py-2">
                <h6 className="mb-0 fw-bold" style={{ color: '#2c3e50', fontSize: '1.1rem' }}>مقاسات النظر (RX)</h6>
            </Card.Header>
            <Card.Body className="p-3 bg-light" dir="ltr">

                {/* Main Measurements Grid */}
                <div className="d-flex flex-column flex-sm-row gap-3 justify-content-center align-items-stretch mb-3">

                    {/* Right Eye */}
                    <EyeBlock eyeLabel="R (OD)" eyeName="OD" data={rx.OD} bgColor="#1a1a1a" />

                    {/* IPD Section - Automatically stacks vertically on desktop, horizontally on mobile using flex-sm-column flex-row */}
                    <div className="d-flex flex-row flex-sm-column justify-content-center align-items-center gap-2 px-1">
                        <div className="border bg-white rounded p-2 text-center shadow-sm w-100" style={{ minWidth: '80px' }}>
                            <div className="small text-muted fw-bold mb-1" style={{ fontSize: '0.7rem' }}>Far IPD</div>
                            <div className="fw-bold fs-6">{rx.pdFar || rx.pd || '---'}</div>
                        </div>
                        <div className="border bg-white rounded p-2 text-center shadow-sm w-100" style={{ minWidth: '80px' }}>
                            <div className="small text-muted fw-bold mb-1" style={{ fontSize: '0.7rem' }}>Near IPD</div>
                            <div className="fw-bold fs-6">{rx.pdNear || '---'}</div>
                        </div>
                    </div>

                    {/* Left Eye */}
                    <EyeBlock eyeLabel="L (OS)" eyeName="OS" data={rx.OS} bgColor="#1a1a1a" />

                </div>

                {/* Footer Section (Add & Transposition) */}
                <div className="bg-white p-3 border rounded shadow-sm d-flex flex-column flex-sm-row justify-content-between align-items-center gap-3">

                    <div className="d-flex align-items-center gap-2">
                        <span className="fw-bold text-primary fs-5">Add.:</span>
                        <div className="border rounded px-4 py-2 bg-light fw-bold fs-5 text-center" style={{ minWidth: '100px', borderColor: '#0d6efd !important', borderWidth: '2px !important' }}>
                            {rx.OD?.add || rx.OS?.add || '±0.00'}
                        </div>
                    </div>

                    <div className="d-flex flex-column flex-sm-row gap-3 w-100" style={{ maxWidth: 'fit-content' }}>
                        {/* Transposition R */}
                        <div className="border bg-light rounded p-2 text-center flex-grow-1" style={{ minWidth: '180px' }}>
                            <span className="d-block text-muted small fw-bold mb-1" style={{ fontSize: '0.75rem' }}>معادلة التحوير (R)</span>
                            {transOD ? (
                                <div className="fw-bold fs-6" style={{ letterSpacing: '1px' }}>
                                    <span className="text-primary">{transOD.sph}</span> <span className="opacity-50 mx-1">/</span> <span className="text-danger">{transOD.cyl}</span> <span className="opacity-50 mx-1">/</span> <span className="text-dark">{transOD.axis}°</span>
                                </div>
                            ) : (
                                <span className="text-muted small">---</span>
                            )}
                        </div>

                        {/* Transposition L */}
                        <div className="border bg-light rounded p-2 text-center flex-grow-1" style={{ minWidth: '180px' }}>
                            <span className="d-block text-muted small fw-bold mb-1" style={{ fontSize: '0.75rem' }}>معادلة التحوير (L)</span>
                            {transOS ? (
                                <div className="fw-bold fs-6" style={{ letterSpacing: '1px' }}>
                                    <span className="text-primary">{transOS.sph}</span> <span className="opacity-50 mx-1">/</span> <span className="text-danger">{transOS.cyl}</span> <span className="opacity-50 mx-1">/</span> <span className="text-dark">{transOS.axis}°</span>
                                </div>
                            ) : (
                                <span className="text-muted small">---</span>
                            )}
                        </div>
                    </div>
                </div>

            </Card.Body>
        </Card>
    );
};

export default PrescriptionDisplay;
