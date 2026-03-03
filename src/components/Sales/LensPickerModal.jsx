import React, { useState, useEffect, useMemo } from 'react';
import { Modal, Button, Badge, Table, Form, Spinner } from 'react-bootstrap';
import { Search, X, Check, Eye } from 'lucide-react';
import { lensService } from '../../services/lensService';
import { useAuth } from '../../context/AuthContext';
import lensCategories from '../../data/lensData';

/**
 * LensPickerModal
 * Full-screen on mobile, shows smart filters to help employee compare lens options.
 * 
 * Props:
 *   show: boolean
 *   onHide: () => void
 *   onSelect: (lensItem) => void  — called when employee picks a lens
 *   sphOD: string — Right eye SPH for auto-suggestion
 *   sphOS: string — Left eye SPH for auto-suggestion
 */
const LensPickerModal = ({ show, onHide, onSelect, sphOD, sphOS }) => {
    const { userProfile } = useAuth();
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedCategoryId, setSelectedCategoryId] = useState(null);
    const [selectedCoatingId, setSelectedCoatingId] = useState(null);
    const [priceInput, setPriceInput] = useState('');
    const [confirmingOrigin, setConfirmingOrigin] = useState(null);

    // Determine strongest SPH for auto-suggestion
    const strongestSph = useMemo(() => {
        const od = Math.abs(parseFloat(sphOD) || 0);
        const os = Math.abs(parseFloat(sphOS) || 0);
        return Math.max(od, os);
    }, [sphOD, sphOS]);

    const suggestedLabel = useMemo(() => {
        return lensService.suggestCategory(strongestSph);
    }, [strongestSph]);

    // Helper: use local seed data as fallback (with generated IDs)
    const getLocalFallback = () => {
        return lensCategories.map((cat, idx) => ({
            ...cat,
            id: `local_${idx}_${cat.name}`,
        }));
    };

    // Helper: auto-select category after data loads
    const autoSelectCategory = (data) => {
        if (data.length === 0) return;
        if (suggestedLabel) {
            const match = data.find(c => c.nameAr === suggestedLabel);
            if (match) {
                setSelectedCategoryId(match.id);
                if (match.coatings?.length > 0) {
                    setSelectedCoatingId(match.coatings[0].id);
                }
                return;
            }
        }
        // Default to first category
        setSelectedCategoryId(data[0].id);
        if (data[0].coatings?.length > 0) {
            setSelectedCoatingId(data[0].coatings[0].id);
        }
    };

    // Load lens data (Firestore first, fallback to local)
    useEffect(() => {
        if (!show) return;

        const load = async () => {
            setLoading(true);
            let data = [];

            // Try Firestore first
            if (userProfile?.companyId) {
                try {
                    await lensService.seedIfEmpty(userProfile.companyId);
                    data = await lensService.getAll(userProfile.companyId);
                } catch (err) {
                    console.warn('[LensPicker] Firestore failed, using local data:', err.message);
                }
            }

            // Fallback to local seed data
            if (data.length === 0) {
                console.log('[LensPicker] Using local fallback data');
                data = getLocalFallback();
            }

            setCategories(data);
            autoSelectCategory(data);
            setLoading(false);
        };
        load();
    }, [show, userProfile?.companyId, suggestedLabel]);

    // Currently selected category
    const activeCategory = useMemo(() => {
        return categories.find(c => c.id === selectedCategoryId);
    }, [categories, selectedCategoryId]);

    // Currently selected coating
    const activeCoating = useMemo(() => {
        if (!activeCategory) return null;
        return activeCategory.coatings?.find(c => c.id === selectedCoatingId);
    }, [activeCategory, selectedCoatingId]);

    // Handle category selection
    const handleCategorySelect = (catId) => {
        setSelectedCategoryId(catId);
        setSelectedCoatingId(null);
        setConfirmingOrigin(null);
        // Auto-select first coating
        const cat = categories.find(c => c.id === catId);
        if (cat?.coatings?.length > 0) {
            setSelectedCoatingId(cat.coatings[0].id);
        }
    };

    // Handle coating selection
    const handleCoatingSelect = (coatingId) => {
        setSelectedCoatingId(coatingId);
        setConfirmingOrigin(null);
    };

    // Handle origin tap — enter confirmation mode
    const handleOriginTap = (origin) => {
        setConfirmingOrigin(origin);
        setPriceInput(String(origin.priceMin));
    };

    // Confirm selection
    const handleConfirm = () => {
        if (!activeCoating || !confirmingOrigin) return;

        const price = parseFloat(priceInput) || confirmingOrigin.priceMin;
        const lensItem = {
            type: 'lens',
            name: `${activeCoating.name} — ${confirmingOrigin.name}`,
            category: activeCategory?.nameAr || '',
            coating: activeCoating.name,
            origin: confirmingOrigin.name,
            price: price,
            originalPrice: price,
            qty: 1,
            total: price
        };
        onSelect(lensItem);
        resetAndClose();
    };

    const resetAndClose = () => {
        setConfirmingOrigin(null);
        setPriceInput('');
        onHide();
    };

    return (
        <Modal
            show={show}
            onHide={resetAndClose}
            fullscreen="sm-down"
            size="lg"
            centered
            className="lens-picker-modal"
        >
            <Modal.Header className="bg-primary text-white py-2 border-0">
                <Modal.Title style={{ fontSize: 16 }}>
                    <Eye size={18} className="me-2" />
                    اختيار العدسات
                </Modal.Title>
                <button className="btn-close btn-close-white" onClick={resetAndClose} />
            </Modal.Header>

            <Modal.Body className="p-0" style={{ maxHeight: '80vh', overflowY: 'auto' }}>
                {loading ? (
                    <div className="text-center py-5">
                        <Spinner animation="border" variant="primary" />
                        <p className="mt-2 text-muted">جارِ تحميل العدسات...</p>
                    </div>
                ) : (
                    <>
                        {/* RX Auto-Suggestion Banner */}
                        {strongestSph > 0 && (
                            <div className="bg-light px-3 py-2 border-bottom" style={{ fontSize: 13 }}>
                                <strong>📌 أقوى مقاس:</strong> SPH {strongestSph.toFixed(2)}
                                {suggestedLabel && (
                                    <Badge bg="warning" text="dark" className="ms-2">
                                        مقترح: {suggestedLabel}
                                    </Badge>
                                )}
                            </div>
                        )}

                        {/* Step 1: Category Filter */}
                        <div className="px-3 pt-3 pb-2">
                            <label className="form-label fw-bold mb-2" style={{ fontSize: 13 }}>
                                الفئة:
                            </label>
                            <div className="d-flex flex-wrap gap-2">
                                {categories.map(cat => (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        className={`btn btn-sm ${selectedCategoryId === cat.id ? 'btn-primary' : 'btn-outline-secondary'}`}
                                        onClick={() => handleCategorySelect(cat.id)}
                                        style={{ fontSize: 12, borderRadius: 20, padding: '4px 14px' }}
                                    >
                                        {cat.nameAr}
                                        {cat.nameAr === suggestedLabel && (
                                            <span className="ms-1">⭐</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Step 2: Coating Filter */}
                        {activeCategory && (
                            <div className="px-3 pb-2">
                                <label className="form-label fw-bold mb-2" style={{ fontSize: 13 }}>
                                    الطبقة:
                                </label>
                                <div className="d-flex flex-wrap gap-2">
                                    {activeCategory.coatings?.map(coating => (
                                        <button
                                            key={coating.id}
                                            type="button"
                                            className={`btn btn-sm ${selectedCoatingId === coating.id ? 'btn-success' : 'btn-outline-secondary'}`}
                                            onClick={() => handleCoatingSelect(coating.id)}
                                            style={{ fontSize: 12, borderRadius: 20, padding: '4px 14px' }}
                                        >
                                            {coating.name}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Step 3: Results — Origin Price Table */}
                        {activeCoating && (
                            <div className="px-3 pb-3">
                                <hr className="my-2" />
                                <label className="form-label fw-bold mb-2" style={{ fontSize: 13 }}>
                                    المناشئ والأسعار:
                                </label>
                                <Table bordered hover size="sm" className="mb-0 text-center lens-results-table">
                                    <thead className="table-light">
                                        <tr>
                                            <th style={{ fontSize: 12 }}>المنشأ</th>
                                            <th style={{ fontSize: 12 }}>السعر (من)</th>
                                            <th style={{ fontSize: 12 }}>السعر (إلى)</th>
                                            <th style={{ fontSize: 12, width: 70 }}></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {activeCoating.origins?.map((origin, idx) => (
                                            <tr
                                                key={idx}
                                                className={confirmingOrigin?.name === origin.name ? 'table-primary' : ''}
                                                style={{ cursor: 'pointer' }}
                                                onClick={() => handleOriginTap(origin)}
                                            >
                                                <td className="fw-bold" style={{ fontSize: 13 }}>
                                                    {origin.name}
                                                </td>
                                                <td style={{ fontSize: 13 }}>
                                                    {origin.priceMin?.toLocaleString()}
                                                </td>
                                                <td style={{ fontSize: 13 }}>
                                                    {origin.priceMax?.toLocaleString()}
                                                </td>
                                                <td>
                                                    <Button
                                                        variant={confirmingOrigin?.name === origin.name ? 'primary' : 'outline-primary'}
                                                        size="sm"
                                                        style={{ fontSize: 11, padding: '2px 8px' }}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleOriginTap(origin);
                                                        }}
                                                    >
                                                        اختيار
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </Table>
                            </div>
                        )}
                    </>
                )}
            </Modal.Body>

            {/* Confirmation Footer */}
            {confirmingOrigin && (
                <Modal.Footer className="bg-light border-top py-2">
                    <div className="d-flex align-items-center gap-2 w-100">
                        <span className="fw-bold" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
                            {confirmingOrigin.name}:
                        </span>
                        <Form.Control
                            type="number"
                            value={priceInput}
                            onChange={(e) => setPriceInput(e.target.value)}
                            size="sm"
                            style={{ maxWidth: 120, fontSize: 14, fontWeight: 600 }}
                            placeholder="السعر"
                            autoFocus
                        />
                        <span className="text-muted" style={{ fontSize: 12 }}>ج.م</span>
                        <Button
                            variant="success"
                            size="sm"
                            className="ms-auto d-flex align-items-center gap-1"
                            onClick={handleConfirm}
                            style={{ fontSize: 13 }}
                        >
                            <Check size={16} /> تأكيد
                        </Button>
                    </div>
                </Modal.Footer>
            )}

            <style>{`
                .lens-picker-modal .modal-body::-webkit-scrollbar {
                    width: 4px;
                }
                .lens-picker-modal .modal-body::-webkit-scrollbar-thumb {
                    background: #cbd5e0;
                    border-radius: 4px;
                }
                .lens-results-table tbody tr:hover {
                    background-color: rgba(85, 110, 230, 0.08) !important;
                }
                .lens-results-table tbody tr.table-primary {
                    background-color: rgba(85, 110, 230, 0.15) !important;
                }
            `}</style>
        </Modal>
    );
};

export default LensPickerModal;
