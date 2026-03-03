import React, { useEffect, useState } from 'react';
import { Container, Row, Col, Card, Table, Button, Spinner } from 'react-bootstrap';
import { ShoppingCart, AlertTriangle, TrendingUp, Plus, Eye, ChevronLeft } from 'lucide-react';
import { dbService } from '../../services/db';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const Dashboard = () => {
    const { userProfile } = useAuth();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        todaySales: 0,
        activeOrders: 0,
        lowStockCount: 0
    });
    const [recentOrders, setRecentOrders] = useState([]);

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchDashboardData();
        }
    }, [userProfile]);

    const fetchDashboardData = async () => {
        setLoading(true);
        try {
            const allOrders = await dbService.getAllByCompany('orders', userProfile.companyId);
            const products = await dbService.getAllByCompany('products', userProfile.companyId);

            const today = new Date().toDateString();

            const todaySales = allOrders
                .filter(o => o.orderDate && o.orderDate.toDate().toDateString() === today)
                .reduce((sum, o) => sum + (o.financials?.total || 0), 0);

            const activeOrders = allOrders.filter(o => o.status === 'new' || o.status === 'in_lab').length;
            const lowStockCount = products.filter(p => p.stock <= 5).length;

            setStats({ todaySales, activeOrders, lowStockCount });

            const sortedOrders = [...allOrders].sort((a, b) => b.orderDate - a.orderDate).slice(0, 5);
            setRecentOrders(sortedOrders);
        } catch (error) {
            console.error("Dashboard Error:", error);
        }
        setLoading(false);
    };

    const statusMap = {
        new: { label: 'جديد', class: 'badge-soft-primary' },
        in_lab: { label: 'في المعمل', class: 'badge-soft-warning' },
        ready: { label: 'جاهز', class: 'badge-soft-info' },
        delivered: { label: 'تم التسليم', class: 'badge-soft-success' },
        cancelled: { label: 'ملغي', class: 'badge-soft-danger' }
    };

    const getStatusBadge = (status) => {
        const s = statusMap[status] || { label: status, class: 'badge-soft-primary' };
        return <span className={`badge ${s.class}`}>{s.label}</span>;
    };

    return (
        <>
            {/* Page Title */}
            <div className="page-title-box d-flex justify-content-between align-items-center">
                <h4>لوحة التحكم</h4>
                <Button variant="primary" size="sm" onClick={() => navigate('/sales/new')} className="d-flex align-items-center gap-1">
                    <Plus size={16} />
                    طلب جديد
                </Button>
            </div>

            {/* Stat Cards */}
            <Row className="g-3 mb-4">
                <Col xl={4} md={4} sm={6}>
                    <Card className="mini-stat-card">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-start">
                                <div>
                                    <p className="mini-stat-label mb-2">مبيعات اليوم</p>
                                    {loading ? <Spinner size="sm" /> : (
                                        <h4 className="mini-stat-value mb-1">{stats.todaySales.toLocaleString()} <small style={{ fontSize: 13, fontWeight: 400 }}>ج.م</small></h4>
                                    )}
                                    <p className="mini-stat-desc mb-0">إجمالي اليوم</p>
                                </div>
                                <div className="mini-stat-icon bg-success-soft">
                                    <TrendingUp size={22} />
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>

                <Col xl={4} md={4} sm={6}>
                    <Card className="mini-stat-card">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-start">
                                <div>
                                    <p className="mini-stat-label mb-2">طلبات نشطة</p>
                                    {loading ? <Spinner size="sm" /> : (
                                        <h4 className="mini-stat-value mb-1">{stats.activeOrders}</h4>
                                    )}
                                    <p className="mini-stat-desc mb-0">قيد التنفيذ أو في المعمل</p>
                                </div>
                                <div className="mini-stat-icon bg-primary-soft">
                                    <ShoppingCart size={22} />
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>

                <Col xl={4} md={4} sm={6}>
                    <Card className="mini-stat-card">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-start">
                                <div>
                                    <p className="mini-stat-label mb-2">نواقص المخزون</p>
                                    {loading ? <Spinner size="sm" /> : (
                                        <h4 className="mini-stat-value mb-1">{stats.lowStockCount}</h4>
                                    )}
                                    <p className="mini-stat-desc mb-0">أقل من 5 قطع</p>
                                </div>
                                <div className="mini-stat-icon bg-warning-soft">
                                    <AlertTriangle size={22} />
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Recent Orders */}
            <Card>
                <Card.Header className="bg-transparent">
                    <div className="d-flex justify-content-between align-items-center">
                        <h5 className="card-title mb-0" style={{ fontSize: 15 }}>أحدث الطلبات</h5>
                        <Button
                            variant="link"
                            className="text-decoration-none p-0 d-flex align-items-center gap-1"
                            style={{ fontSize: 13, color: '#556ee6' }}
                            onClick={() => navigate('/orders')}
                        >
                            عرض الكل
                            <ChevronLeft size={14} />
                        </Button>
                    </div>
                </Card.Header>
                <Card.Body className="p-0">
                    {/* Desktop Table */}
                    <div className="d-none d-md-block">
                        <Table hover responsive className="mb-0 align-middle">
                            <thead>
                                <tr>
                                    <th>رقم الطلب</th>
                                    <th>العميل</th>
                                    <th>التاريخ</th>
                                    <th>المبلغ</th>
                                    <th>الحالة</th>
                                    <th style={{ width: 80 }}>عرض</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr><td colSpan="6" className="text-center py-4"><Spinner size="sm" /></td></tr>
                                ) : recentOrders.length === 0 ? (
                                    <tr><td colSpan="6" className="text-center py-4" style={{ color: '#74788d' }}>لا توجد طلبات حديثة</td></tr>
                                ) : (
                                    recentOrders.map(order => (
                                        <tr key={order.id}>
                                            <td style={{ fontWeight: 600 }}>#{order.orderId || 'N/A'}</td>
                                            <td>{order.customer?.name || '—'}</td>
                                            <td style={{ color: '#74788d' }}>{order.orderDate?.toDate().toLocaleDateString('en-GB')}</td>
                                            <td style={{ fontWeight: 600 }}>{order.financials?.total?.toLocaleString()} ج.م</td>
                                            <td>{getStatusBadge(order.status)}</td>
                                            <td>
                                                <button
                                                    className="btn btn-soft-primary btn-sm"
                                                    onClick={() => window.open(`/print-order/${order.id}`, '_blank')}
                                                >
                                                    <Eye size={14} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </Table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="d-md-none p-2">
                        {loading ? (
                            <div className="text-center py-4"><Spinner size="sm" /></div>
                        ) : recentOrders.length === 0 ? (
                            <p className="text-center py-4" style={{ color: '#74788d' }}>لا توجد طلبات حديثة</p>
                        ) : (
                            recentOrders.map(order => (
                                <div key={order.id} className="mobile-data-card" onClick={() => window.open(`/print-order/${order.id}`, '_blank')}>
                                    <div className="mdc-header">
                                        <div>
                                            <div className="mdc-title">{order.customer?.name || '—'}</div>
                                            <div className="mdc-subtitle">#{order.orderId || 'N/A'}</div>
                                        </div>
                                        {getStatusBadge(order.status)}
                                    </div>
                                    <div className="mdc-body">
                                        <div className="mdc-field">
                                            <span className="mdc-label">التاريخ</span>
                                            <span className="mdc-value">{order.orderDate?.toDate().toLocaleDateString('en-GB')}</span>
                                        </div>
                                        <div className="mdc-field">
                                            <span className="mdc-label">المبلغ</span>
                                            <span className="mdc-value">{order.financials?.total?.toLocaleString()} ج.م</span>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </Card.Body>
            </Card>
        </>
    );
};

export default Dashboard;
