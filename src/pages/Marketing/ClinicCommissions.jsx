import React, { useState, useEffect, useMemo } from 'react';
import { Container, Card, Table, Badge, Button, Row, Col, Spinner, Modal, Form } from 'react-bootstrap';
import { collection, query, where, getDocs, orderBy, doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { prizmaService } from '../../services/prizmaService';
import { Banknote, CheckCircle, TrendingUp, Clock, FileText, CheckSquare, Square } from 'lucide-react';
import { toast } from 'react-toastify';
import { Link } from 'react-router-dom';

const ClinicCommissions = () => {
    const { userProfile } = useAuth();
    const [commissions, setCommissions] = useState([]);
    const [clinicsCache, setClinicsCache] = useState({});
    const [loading, setLoading] = useState(true);

    // Modal State
    const [showModal, setShowModal] = useState(false);
    const [selectedClinicId, setSelectedClinicId] = useState(null);
    const [selectedClinicName, setSelectedClinicName] = useState('');
    const [clinicCommissions, setClinicCommissions] = useState([]);
    const [selectedCommissionIds, setSelectedCommissionIds] = useState([]);
    const [paying, setPaying] = useState(false);

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchData();
        }
    }, [userProfile]);

    const fetchData = async () => {
        setLoading(true);
        try {
            // Fetch all commissions for this shop
            const q = query(
                collection(db, 'prizma_commissions'),
                where('companyId', '==', userProfile.companyId),
                orderBy('createdAt', 'desc')
            );

            const snap = await getDocs(q);
            const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setCommissions(data);

            // Fetch missing clinic names
            const newClinicsCache = { ...clinicsCache };
            const uniqueClinicIds = [...new Set(data.map(c => c.clinicId))].filter(Boolean);

            for (const cId of uniqueClinicIds) {
                if (!newClinicsCache[cId]) {
                    try {
                        const clinicDoc = await getDoc(doc(db, `companies/${userProfile.companyId}/prizma_configs`, cId));
                        if (clinicDoc.exists()) {
                            newClinicsCache[cId] = clinicDoc.data().clinicName || 'عيادة غير معروفة';
                        } else {
                            newClinicsCache[cId] = 'عيادة محذوفة';
                        }
                    } catch (e) {
                        console.error("Error fetching clinic name", e);
                        newClinicsCache[cId] = 'Unknown';
                    }
                }
            }
            setClinicsCache(newClinicsCache);

        } catch (error) {
            console.error("Error fetching shop clinic commissions:", error);
            toast.error("حدث خطأ أثناء جلب البيانات");
        }
        setLoading(false);
    };

    // Grouping Logic
    const { groupedData, totalStats } = useMemo(() => {
        const groups = {};
        let totalPending = 0;
        let totalPaid = 0;

        commissions.forEach(comm => {
            const cId = comm.clinicId || 'unknown';
            if (!groups[cId]) {
                groups[cId] = {
                    clinicId: cId,
                    clinicName: clinicsCache[cId] || 'جاري التحميل...',
                    pendingAmount: 0,
                    paidAmount: 0,
                    pendingCount: 0,
                    totalCount: 0,
                    list: []
                };
            }

            groups[cId].list.push(comm);
            groups[cId].totalCount += 1;

            if (comm.status === 'pending') {
                groups[cId].pendingAmount += (comm.commissionAmount || 0);
                groups[cId].pendingCount += 1;
                totalPending += (comm.commissionAmount || 0);
            } else if (comm.status === 'paid') {
                groups[cId].paidAmount += (comm.commissionAmount || 0);
                totalPaid += (comm.commissionAmount || 0);
            }
        });

        // Convert to array and sort by pending amount descending
        const groupedArray = Object.values(groups).sort((a, b) => b.pendingAmount - a.pendingAmount);

        return { groupedData: groupedArray, totalStats: { totalPending, totalPaid } };
    }, [commissions, clinicsCache]);

    // Modal Handlers
    const openDetailsModal = (clinicId, clinicName, fullList) => {
        setSelectedClinicId(clinicId);
        setSelectedClinicName(clinicName);
        setClinicCommissions(fullList);
        // Deselect all by default
        setSelectedCommissionIds([]);
        setShowModal(true);
    };

    const toggleCommissionSelection = (id) => {
        setSelectedCommissionIds(prev =>
            prev.includes(id) ? prev.filter(cId => cId !== id) : [...prev, id]
        );
    };

    const toggleAllSelections = () => {
        const pendingIds = clinicCommissions.filter(c => c.status === 'pending').map(c => c.id);
        if (selectedCommissionIds.length === pendingIds.length) {
            setSelectedCommissionIds([]);
        } else {
            setSelectedCommissionIds(pendingIds);
        }
    };

    const handlePayout = async () => {
        if (!selectedCommissionIds.length) {
            toast.warning("برجاء تحديد فواتير واحدة على الأقل للسداد");
            return;
        }

        const confirmPay = window.confirm(`هل أنت متأكد من سداد مستحقات ${selectedCommissionIds.length} فواتير؟ سيتم تسجيلها كمصروفات بصورة تلقائية.`);
        if (!confirmPay) return;

        setPaying(true);
        try {
            // Calculate total amount being paid
            const amountToPay = clinicCommissions
                .filter(c => selectedCommissionIds.includes(c.id))
                .reduce((sum, c) => sum + (c.commissionAmount || 0), 0);

            const context = {
                companyId: userProfile.companyId,
                branchId: userProfile.branchId,
                userId: userProfile.uid,
                userName: userProfile.name
            };

            await prizmaService.payCommissions(selectedClinicName, amountToPay, selectedCommissionIds, context);

            toast.success("تم سداد العمولات وتسجيل المصروف بنجاح");
            setShowModal(false);
            // Re-fetch data to sync exact statuses
            fetchData();
        } catch (error) {
            console.error("Payout error", error);
            toast.error("حدث خطأ أثناء سداد العمولات");
        }
        setPaying(false);
    };

    const currentSelectedTotal = clinicCommissions
        .filter(c => selectedCommissionIds.includes(c.id))
        .reduce((sum, c) => sum + (c.commissionAmount || 0), 0);

    const pendingCommissionsCount = clinicCommissions.filter(c => c.status === 'pending').length;


    if (loading) {
        return <div className="text-center p-5"><Spinner animation="border" variant="primary" /></div>;
    }

    return (
        <Container fluid className="p-4" dir="rtl">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h3 className="mb-0 d-flex align-items-center">
                    <Banknote size={24} className="me-2 text-primary" />
                    حسابات العيادات
                </h3>
            </div>

            <Row className="mb-4 g-3">
                <Col md={6}>
                    <Card className="shadow-sm border-0 border-end border-warning border-4 h-100 bg-warning bg-opacity-10">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <h6 className="text-dark mb-2">إجمالي المستحقات للعيادات (غير مسددة)</h6>
                                    <h3 className="mb-0 fw-bold">{totalStats.totalPending.toFixed(2)} ج.م</h3>
                                </div>
                                <div className="p-3 text-warning">
                                    <Clock size={30} />
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={6}>
                    <Card className="shadow-sm border-0 border-end border-success border-4 h-100 bg-success bg-opacity-10">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <h6 className="text-dark mb-2">إجمالي المسدد للعيادات (سابقاً)</h6>
                                    <h3 className="mb-0 fw-bold">{totalStats.totalPaid.toFixed(2)} ج.م</h3>
                                </div>
                                <div className="p-3 text-success">
                                    <CheckCircle size={30} />
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            <Card className="shadow-sm border-0">
                <Card.Header className="bg-white fw-bold py-3">
                    ملخص حسابات العيادات التابعة لك
                </Card.Header>
                <Card.Body className="p-0">
                    <Table hover responsive className="mb-0 align-middle">
                        <thead className="table-light">
                            <tr>
                                <th>اسم العيادة</th>
                                <th>إجمالي المعاملات</th>
                                <th>فواتير معلقة</th>
                                <th>مستحقات معلقة (ج.م)</th>
                                <th>مبالغ مُسددة (ج.م)</th>
                                <th>إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {groupedData.length > 0 ? (
                                groupedData.map((group, idx) => (
                                    <tr key={idx}>
                                        <td className="fw-bold">{group.clinicName}</td>
                                        <td>{group.totalCount}</td>
                                        <td>
                                            {group.pendingCount > 0 ? (
                                                <Badge bg="warning" text="dark">{group.pendingCount} فاتورة</Badge>
                                            ) : (
                                                <span className="text-muted">-</span>
                                            )}
                                        </td>
                                        <td className={`fw-bold ${group.pendingAmount > 0 ? 'text-danger' : 'text-muted'}`}>
                                            {group.pendingAmount.toFixed(2)} ج.م
                                        </td>
                                        <td className="text-success fw-bold">
                                            {group.paidAmount.toFixed(2)} ج.م
                                        </td>
                                        <td>
                                            <Button
                                                variant="outline-primary"
                                                size="sm"
                                                onClick={() => openDetailsModal(group.clinicId, group.clinicName, group.list)}
                                            >
                                                <FileText size={14} className="me-1" />
                                                التفاصيل والسداد
                                            </Button>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="6" className="text-center py-5 text-muted">
                                        لا توجد عمولات أو إحالات مسجلة للعيادات حتى الآن.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </Card.Body>
            </Card>

            {/* Details & Payout Modal */}
            <Modal show={showModal} onHide={() => !paying && setShowModal(false)} size="xl" centered dir="rtl">
                <Modal.Header closeButton={(e) => !paying && setShowModal(false)}>
                    <Modal.Title className="text-primary fw-bold d-flex align-items-center">
                        <Banknote size={20} className="me-2 mb-1" />
                        حساب العيادة: {selectedClinicName}
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body className="p-0">
                    <div className="bg-light p-3 border-bottom d-flex justify-content-between align-items-center">
                        <div>
                            <span className="text-muted me-2">الفواتير المعلقة القابلة للسداد:</span>
                            <Badge bg="warning" text="dark" className="fs-6">{pendingCommissionsCount} فاتورة</Badge>
                        </div>
                        {pendingCommissionsCount > 0 && (
                            <Button
                                variant={selectedCommissionIds.length === pendingCommissionsCount ? "secondary" : "outline-secondary"}
                                size="sm"
                                onClick={toggleAllSelections}
                            >
                                {selectedCommissionIds.length === pendingCommissionsCount ? (
                                    <><CheckSquare size={16} className="me-1" /> إلغاء تحديد الكل</>
                                ) : (
                                    <><CheckSquare size={16} className="me-1" /> تحديد الكل</>
                                )}
                            </Button>
                        )}
                    </div>

                    <div style={{ maxHeight: '60vh', overflowY: 'auto' }}>
                        <Table hover responsive className="mb-0 align-middle">
                            <thead className="table-light sticky-top">
                                <tr>
                                    <th width="50"></th>
                                    <th>التاريخ</th>
                                    <th>اسم المريض</th>
                                    <th>رقم الطلب / الفاتورة</th>
                                    <th>إجمالي الطلب</th>
                                    <th>العمولة المستحقة</th>
                                    <th>نوع العمولة</th>
                                    <th>الحالة</th>
                                </tr>
                            </thead>
                            <tbody>
                                {clinicCommissions.map(comm => {
                                    const isPending = comm.status === 'pending';
                                    const isSelected = selectedCommissionIds.includes(comm.id);

                                    return (
                                        <tr key={comm.id} className={isSelected ? 'table-warning' : ''}>
                                            <td className="text-center">
                                                {isPending ? (
                                                    <div
                                                        className="cursor-pointer text-primary"
                                                        onClick={() => toggleCommissionSelection(comm.id)}
                                                        style={{ cursor: 'pointer' }}
                                                    >
                                                        {isSelected ? <CheckSquare size={20} /> : <Square size={20} className="text-muted" />}
                                                    </div>
                                                ) : (
                                                    <CheckCircle size={20} className="text-success opacity-50" />
                                                )}
                                            </td>
                                            <td>
                                                <div className="text-dark">{comm.createdAt?.toDate().toLocaleDateString('ar-EG')}</div>
                                                <div className="text-muted small">{comm.createdAt?.toDate().toLocaleTimeString('ar-EG')}</div>
                                            </td>
                                            <td className="fw-bold">
                                                {comm.patientId ? (
                                                    <Link to={`/customers/${comm.patientId}`} target="_blank" className="text-decoration-none">
                                                        {comm.patientName || '-'}
                                                    </Link>
                                                ) : (
                                                    comm.patientName || '-'
                                                )}
                                            </td>
                                            <td className="text-muted">{comm.orderId}</td>
                                            <td>{comm.orderTotal} ج.م</td>
                                            <td className="fw-bold text-success">+{comm.commissionAmount} ج.م</td>
                                            <td>
                                                {comm.commissionType === 'first_time' ? (
                                                    <Badge bg="info">زيارة أولى</Badge>
                                                ) : (
                                                    <Badge bg="secondary">زيارة تالية</Badge>
                                                )}
                                            </td>
                                            <td>
                                                {isPending ? (
                                                    <Badge bg="warning" text="dark">معلق</Badge>
                                                ) : (
                                                    <div className="d-flex flex-column">
                                                        <Badge bg="success">تم السداد</Badge>
                                                        {comm.paidAt && <small className="text-muted mt-1">{comm.paidAt.toDate().toLocaleDateString('ar-EG')}</small>}
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </Table>
                    </div>
                </Modal.Body>
                <Modal.Footer className="bg-light d-flex justify-content-between align-items-center">
                    <div>
                        {selectedCommissionIds.length > 0 && (
                            <div className="fs-5">
                                إجمالي السداد: <strong className="text-danger mx-2">{currentSelectedTotal.toFixed(2)} ج.م</strong>
                                <span className="text-muted fs-6">({selectedCommissionIds.length} فواتير)</span>
                            </div>
                        )}
                    </div>
                    <div className="d-flex gap-2">
                        <Button variant="secondary" onClick={() => setShowModal(false)} disabled={paying}>
                            إغلاق
                        </Button>
                        <Button
                            variant="primary"
                            disabled={selectedCommissionIds.length === 0 || paying}
                            onClick={handlePayout}
                            className="fw-bold px-4"
                        >
                            {paying ? (
                                <><Spinner size="sm" animation="border" className="me-2" /> جاري السداد والتسجيل...</>
                            ) : (
                                "سداد المبالغ المحددة لحسابات المحل"
                            )}
                        </Button>
                    </div>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default ClinicCommissions;
