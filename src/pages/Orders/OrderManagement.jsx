import React, { useEffect, useState } from 'react';
import { Container, Table, Button, Form, InputGroup, Spinner, Badge } from 'react-bootstrap';
import { Search, Eye } from 'lucide-react';
import { dbService } from '../../services/db';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const OrderManagement = () => {
    const { userProfile } = useAuth();
    const navigate = useNavigate();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchOrders();
        }
    }, [userProfile]);

    const fetchOrders = async () => {
        setLoading(true);
        try {
            const data = await dbService.getAllByCompany('orders', userProfile.companyId);
            // Sort by Date Descending
            const sorted = data.sort((a, b) => b.orderDate - a.orderDate);
            setOrders(sorted);
        } catch (error) {
            console.error("Error fetching orders:", error);
        }
        setLoading(false);
    };

    const filteredOrders = orders.filter(order => {
        const term = searchTerm.toLowerCase();
        return (
            order.customer?.name?.toLowerCase().includes(term) ||
            order.customer?.phone?.includes(term) ||
            (order.orderId && order.orderId.toLowerCase().includes(term))
        );
    });

    return (
        <Container fluid className="p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
                <h4 className="fw-bold text-dark mb-0">إدارة الطلبات</h4>
            </div>

            <div className="bg-white p-3 rounded shadow-sm mb-4">
                <InputGroup className="mb-3">
                    <InputGroup.Text><Search size={18} /></InputGroup.Text>
                    <Form.Control
                        placeholder="بحث باسم العميل، رقم الهاتف، أو رقم الطلب..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </InputGroup>

                {/* Desktop Table */}
                <div className="d-none d-md-block">

                    <Table hover responsive className="align-middle">
                        <thead className="table-light">
                            <tr>
                                <th>رقم الطلب</th>
                                <th>باسم</th>
                                <th>هاتف</th>
                                <th>التاريخ</th>
                                <th>الإجمالي</th>
                                <th>المدفوع</th>
                                <th>المتبقي</th>
                                <th>الحالة</th>
                                <th>إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="9" className="text-center py-4"><Spinner size="sm" /></td></tr>
                            ) : filteredOrders.length === 0 ? (
                                <tr><td colSpan="9" className="text-center py-4 text-muted">لا توجد طلبات مطابقة</td></tr>
                            ) : (
                                filteredOrders.map(order => (
                                    <tr key={order.id}>
                                        <td className="fw-bold">{order.orderId || 'N/A'}</td>
                                        <td>{order.customer?.name}</td>
                                        <td>{order.customer?.phone}</td>
                                        <td>{order.orderDate?.toDate().toLocaleDateString('en-GB')}</td>
                                        <td>{order.financials?.total}</td>
                                        <td className="text-success">{order.financials?.deposit}</td>
                                        <td className="text-danger fw-bold">{order.financials?.remaining}</td>
                                        <td>
                                            <Badge bg={
                                                order.status === 'delivered' ? 'success' :
                                                    order.status === 'ready' ? 'info' :
                                                        order.status === 'new' ? 'primary' : 'secondary'
                                            }>
                                                {order.status}
                                            </Badge>
                                        </td>
                                        <td>
                                            <Button
                                                variant="outline-primary"
                                                size="sm"
                                                onClick={() => navigate(`/orders/${order.id}`)}
                                            >
                                                <Eye size={16} className="me-1" />
                                                تفاصيل
                                            </Button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </Table>
                </div>

                {/* Mobile Cards */}
                <div className="d-md-none">
                    {loading ? (
                        <div className="text-center py-4"><Spinner size="sm" /></div>
                    ) : filteredOrders.length === 0 ? (
                        <p className="text-center text-muted py-4">لا توجد طلبات مطابقة</p>
                    ) : (
                        filteredOrders.map(order => (
                            <div key={order.id} className="mobile-data-card" onClick={() => navigate(`/orders/${order.id}`)} style={{ cursor: 'pointer' }}>
                                <div className="mdc-header">
                                    <div>
                                        <div className="mdc-title">{order.customer?.name}</div>
                                        <div className="mdc-subtitle">#{order.orderId || 'N/A'} · {order.customer?.phone}</div>
                                    </div>
                                    <Badge bg={
                                        order.status === 'delivered' ? 'success' :
                                            order.status === 'ready' ? 'info' :
                                                order.status === 'new' ? 'primary' : 'secondary'
                                    }>
                                        {order.status}
                                    </Badge>
                                </div>
                                <div className="mdc-body">
                                    <div className="mdc-field">
                                        <span className="mdc-label">التاريخ</span>
                                        <span className="mdc-value">{order.orderDate?.toDate().toLocaleDateString('en-GB')}</span>
                                    </div>
                                    <div className="mdc-field">
                                        <span className="mdc-label">الإجمالي</span>
                                        <span className="mdc-value">{order.financials?.total} ج.م</span>
                                    </div>
                                    <div className="mdc-field">
                                        <span className="mdc-label">المدفوع</span>
                                        <span className="mdc-value text-success">{order.financials?.deposit}</span>
                                    </div>
                                    <div className="mdc-field">
                                        <span className="mdc-label">المتبقي</span>
                                        <span className="mdc-value text-danger">{order.financials?.remaining}</span>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </Container>
    );
};

export default OrderManagement;
