import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Container, Table, Badge, Card, Row, Col, Spinner } from 'react-bootstrap';
import { Megaphone, TrendingUp, DollarSign, ShoppingBag } from 'lucide-react';
import { affiliateService } from '../../services/affiliateService';

const AffiliatePortal = () => {
    const { token } = useParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        const fetchPortalData = async () => {
            try {
                const result = await affiliateService.getPortalData(token);
                if (!result) {
                    setError(true);
                } else {
                    setData(result);
                }
            } catch (err) {
                console.error('Portal error:', err);
                setError(true);
            }
            setLoading(false);
        };
        fetchPortalData();
    }, [token]);

    const formatCurrency = (val) => (val || 0).toFixed(2) + ' ج.م';

    if (loading) {
        return (
            <div style={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'linear-gradient(135deg, #1a1d29 0%, #2d3148 100%)'
            }}>
                <Spinner animation="border" variant="light" />
            </div>
        );
    }

    if (error || !data) {
        return (
            <div style={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'linear-gradient(135deg, #1a1d29 0%, #2d3148 100%)',
                color: '#fff'
            }}>
                <div className="text-center">
                    <Megaphone size={64} className="mb-3 opacity-50" />
                    <h3>رابط غير صالح</h3>
                    <p className="text-muted">تأكد من صحة الرابط وحاول مرة أخرى</p>
                </div>
            </div>
        );
    }

    const { affiliate, commissions, coupons } = data;
    const totalCommission = affiliate.totalCommission || 0;
    const paidCommission = affiliate.paidCommission || 0;
    const pendingCommission = totalCommission - paidCommission;
    const totalOrders = affiliate.totalOrders || 0;

    return (
        <div style={{
            minHeight: '100vh',
            background: 'linear-gradient(135deg, #1a1d29 0%, #2d3148 100%)',
            color: '#e4e6f1',
            direction: 'rtl'
        }}>
            <Container className="py-4">
                {/* Header */}
                <div className="text-center mb-4">
                    <Megaphone size={40} className="mb-2" style={{ color: '#556ee6' }} />
                    <h3 className="fw-bold mb-1">مرحباً {affiliate.name}</h3>
                    <p className="text-muted">لوحة تتبع التسويق بالعمولة</p>
                </div>

                {/* Stats Cards */}
                <Row className="g-3 mb-4">
                    <Col xs={6} md={3}>
                        <Card style={{ background: 'rgba(85, 110, 230, 0.1)', border: '1px solid rgba(85, 110, 230, 0.2)' }}>
                            <Card.Body className="text-center py-3">
                                <ShoppingBag size={24} style={{ color: '#556ee6' }} className="mb-2" />
                                <h4 className="fw-bold mb-0" style={{ color: '#fff' }}>{totalOrders}</h4>
                                <small style={{ color: '#a6b0cf' }}>الطلبات</small>
                            </Card.Body>
                        </Card>
                    </Col>
                    <Col xs={6} md={3}>
                        <Card style={{ background: 'rgba(52, 195, 143, 0.1)', border: '1px solid rgba(52, 195, 143, 0.2)' }}>
                            <Card.Body className="text-center py-3">
                                <TrendingUp size={24} style={{ color: '#34c38f' }} className="mb-2" />
                                <h4 className="fw-bold mb-0" style={{ color: '#fff' }}>{formatCurrency(totalCommission)}</h4>
                                <small style={{ color: '#a6b0cf' }}>إجمالي العمولة</small>
                            </Card.Body>
                        </Card>
                    </Col>
                    <Col xs={6} md={3}>
                        <Card style={{ background: 'rgba(244, 106, 106, 0.1)', border: '1px solid rgba(244, 106, 106, 0.2)' }}>
                            <Card.Body className="text-center py-3">
                                <DollarSign size={24} style={{ color: '#f46a6a' }} className="mb-2" />
                                <h4 className="fw-bold mb-0" style={{ color: '#fff' }}>{formatCurrency(pendingCommission)}</h4>
                                <small style={{ color: '#a6b0cf' }}>المتبقي</small>
                            </Card.Body>
                        </Card>
                    </Col>
                    <Col xs={6} md={3}>
                        <Card style={{ background: 'rgba(80, 165, 241, 0.1)', border: '1px solid rgba(80, 165, 241, 0.2)' }}>
                            <Card.Body className="text-center py-3">
                                <DollarSign size={24} style={{ color: '#50a5f1' }} className="mb-2" />
                                <h4 className="fw-bold mb-0" style={{ color: '#fff' }}>{formatCurrency(paidCommission)}</h4>
                                <small style={{ color: '#a6b0cf' }}>المدفوع</small>
                            </Card.Body>
                        </Card>
                    </Col>
                </Row>

                {/* Coupons */}
                {coupons.length > 0 && (
                    <Card className="mb-4" style={{ background: '#2a3042', border: '1px solid #32394e' }}>
                        <Card.Header style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid #32394e' }}>
                            <h6 className="mb-0 text-white">كوبوناتك</h6>
                        </Card.Header>
                        <Card.Body className="p-0">
                            <div className="table-responsive">
                                <Table hover variant="dark" className="mb-0 align-middle" style={{ '--bs-table-bg': 'transparent' }}>
                                    <thead style={{ background: 'rgba(255,255,255,0.05)' }}>
                                        <tr>
                                            <th className="py-3" style={{ color: '#a6b0cf' }}>الكود</th>
                                            <th style={{ color: '#a6b0cf' }}>الخصم</th>
                                            <th style={{ color: '#a6b0cf' }}>العمولة</th>
                                            <th style={{ color: '#a6b0cf' }}>الاستخدام</th>
                                            <th style={{ color: '#a6b0cf' }}>الحالة</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {coupons.map(c => (
                                            <tr key={c.id} style={{ borderBottom: '1px solid #32394e' }}>
                                                <td><code className="text-info fw-bold" style={{ fontSize: '1.1rem', background: 'rgba(0,0,0,0.2)', padding: '2px 8px', borderRadius: '4px' }}>{c.code}</code></td>
                                                <td className="text-white">
                                                    {c.discountType === 'percentage'
                                                        ? `${c.discountValue}%`
                                                        : `${c.discountValue} ج.م`}
                                                </td>
                                                <td className="text-white">{c.commissionRate}%</td>
                                                <td className="text-white">{c.usageCount || 0}{c.maxUsage ? ` / ${c.maxUsage}` : ''}</td>
                                                <td>
                                                    <Badge bg={c.isActive ? 'success' : 'secondary'} className="px-3 py-2">
                                                        {c.isActive ? 'فعال' : 'معطل'}
                                                    </Badge>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </Table>
                            </div>
                        </Card.Body>
                    </Card>
                )}

                {/* Commissions History */}
                <Card style={{ background: '#2a3042', border: '1px solid #32394e' }}>
                    <Card.Header style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid #32394e' }}>
                        <h6 className="mb-0 text-white">سجل العمولات</h6>
                    </Card.Header>
                    <Card.Body className="p-0">
                        {commissions.length === 0 ? (
                            <p className="text-center text-muted py-5 mb-0">لا توجد عمولات بعد</p>
                        ) : (
                            <div className="table-responsive">
                                <Table hover variant="dark" className="mb-0 align-middle" style={{ '--bs-table-bg': 'transparent' }}>
                                    <thead style={{ background: 'rgba(255,255,255,0.05)' }}>
                                        <tr>
                                            <th className="py-3" style={{ color: '#a6b0cf' }}>التاريخ</th>
                                            <th style={{ color: '#a6b0cf' }}>إجمالي الطلب</th>
                                            <th style={{ color: '#a6b0cf' }}>النسبة</th>
                                            <th style={{ color: '#a6b0cf' }}>العمولة</th>
                                            <th style={{ color: '#a6b0cf' }}>الحالة</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {commissions.map(c => {
                                            const date = c.createdAt?.toDate
                                                ? c.createdAt.toDate().toLocaleDateString('ar-EG')
                                                : '-';
                                            return (
                                                <tr key={c.id} style={{ borderBottom: '1px solid #32394e' }}>
                                                    <td className="text-white">{date}</td>
                                                    <td className="text-white">{formatCurrency(c.orderTotal)}</td>
                                                    <td className="text-white">{c.commissionRate}%</td>
                                                    <td className="fw-bold text-success" style={{ fontSize: '1.1rem' }}>{formatCurrency(c.commissionAmount)}</td>
                                                    <td>
                                                        <Badge bg={c.status === 'paid' ? 'success' : 'warning'} className="px-3 py-2 text-dark fw-bold">
                                                            {c.status === 'paid' ? 'مدفوعة' : 'معلقة'}
                                                        </Badge>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </Table>
                            </div>
                        )}
                    </Card.Body>
                </Card>

                {/* Footer */}
                <div className="text-center mt-4">
                    <small className="text-muted">Powered by Valin</small>
                </div>
            </Container>
        </div>
    );
};

export default AffiliatePortal;
