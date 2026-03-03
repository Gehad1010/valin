import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Container, Row, Col, Table, Spinner, Button } from 'react-bootstrap';
import { dbService } from '../../services/db';
import { useAuth } from '../../context/AuthContext';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import './Invoice.scss'; // We will create this for print styles

const Invoice = () => {
    const { orderId } = useParams();
    const { userProfile } = useAuth();
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchOrder = async () => {
            if (!orderId) return;
            try {
                // We can't use dbService.getAllByCompany here easily for a single doc without index
                // So we fetch directly by ID and verify companyId
                const docRef = doc(db, 'orders', orderId);
                const docSnap = await getDoc(docRef);

                if (docSnap.exists()) {
                    const data = { id: docSnap.id, ...docSnap.data() };
                    // Security check: Ensure order belongs to user's company
                    if (data.companyId === userProfile?.companyId) {
                        setOrder(data);
                    } else {
                        alert("Unauthorized Access");
                    }
                } else {
                    alert("Order not found");
                }
            } catch (error) {
                console.error("Error fetching order:", error);
            }
            setLoading(false);
        };

        if (userProfile) fetchOrder();
    }, [orderId, userProfile]);

    useEffect(() => {
        if (order && !loading) {
            // Auto-print when ready
            window.print();
        }
    }, [order, loading]);

    if (loading) return <div className="text-center p-5"><Spinner animation="border" /></div>;
    if (!order) return <div className="text-center p-5">Request Failed</div>;

    return (
        <div className="invoice-container bg-white p-4" dir="rtl">
            <div className="invoice-header text-center mb-4 border-bottom pb-3">
                <h2 className="fw-bold">Prizma Optics</h2>
                <p className="mb-1">نظارات بريزما</p>
                <small className="text-muted">رقم الطلب: {order.orderId || order.id.slice(0, 6)}</small>
                <div className="mt-2">
                    <small>{order.orderDate?.toDate().toLocaleString('en-GB')}</small>
                </div>
            </div>

            <div className="customer-details mb-4">
                <Row>
                    <Col xs={6}>
                        <strong>العميل:</strong> {order.customer?.name}
                    </Col>
                    <Col xs={6} className="text-start">
                        <strong>تليفون:</strong> {order.customer?.phone}
                    </Col>
                </Row>
            </div>

            <Table bordered size="sm" className="mb-4 text-center">
                <thead>
                    <tr className="bg-light">
                        <th>الصنف</th>
                        <th>العدد</th>
                        <th>السعر</th>
                        <th>الإجمالي</th>
                    </tr>
                </thead>
                <tbody>
                    {order.items?.map((item, index) => (
                        <tr key={index}>
                            <td>{item.name}</td>
                            <td>{item.qty}</td>
                            <td>
                                {item.originalPrice && item.originalPrice > item.price ? (
                                    <>
                                        <span className="text-decoration-line-through text-muted small me-1">{item.originalPrice}</span>
                                        <span>{item.price}</span>
                                    </>
                                ) : (
                                    item.price
                                )}
                            </td>
                            <td>{item.price * item.qty}</td>
                        </tr>
                    ))}
                </tbody>
                <tfoot>
                    {order.financials?.discount > 0 ? (
                        <>
                            <tr>
                                <th colSpan="3" className="text-end">المجموع (السعر الأصلي)</th>
                                <th>{order.financials?.grossTotal || order.financials?.subtotal}</th>
                            </tr>
                            <tr>
                                <th colSpan="3" className="text-end text-danger">إجمالي الخصم</th>
                                <th className="text-danger">- {order.financials?.discount}</th>
                            </tr>
                        </>
                    ) : null}
                    <tr className="table-active">
                        <th colSpan="3" className="text-end fw-bold">الإجمالي النهائي</th>
                        <th className="fw-bold">{order.financials?.total}</th>
                    </tr>
                    <tr>
                        <th colSpan="3" className="text-end">مدفوع (عربون)</th>
                        <th>{order.financials?.deposit}</th>
                    </tr>
                    <tr>
                        <th colSpan="3" className="text-end">المتبقي</th>
                        <th>{order.financials?.remaining}</th>
                    </tr>
                </tfoot>
            </Table>

            {order.prescription && (order.prescription.OD?.sph || order.prescription.OS?.sph) && (
                <div className="prescription-details mb-4 border p-2 rounded">
                    <strong className="d-block mb-2 text-center text-decoration-underline">مقاس النظر</strong>
                    <Table size="sm" bordered className="text-center mb-0" style={{ fontSize: '0.9rem' }}>
                        <thead>
                            <tr>
                                <th>العين</th>
                                <th>SPH</th>
                                <th>CYL</th>
                                <th>AXIS</th>
                                <th>ADD</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>R (اليمنى)</td>
                                <td>{order.prescription.OD.sph}</td>
                                <td>{order.prescription.OD.cyl}</td>
                                <td>{order.prescription.OD.axis}</td>
                                <td>{order.prescription.OD.add}</td>
                            </tr>
                            <tr>
                                <td>L (اليسرى)</td>
                                <td>{order.prescription.OD.sph}</td>
                                <td>{order.prescription.OD.cyl}</td>
                                <td>{order.prescription.OD.axis}</td>
                                <td>{order.prescription.OD.add}</td>
                            </tr>
                        </tbody>
                    </Table>
                </div>
            )}

            <div className="invoice-footer text-center mt-5 pt-3 border-top">
                <p className="fw-bold mb-1">شكراً لثقتكم بنا</p>
                <small className="text-muted">مواعيد العمل: يومياً من 10 ص إلى 11 م</small>
            </div>

            {/* Print Button for manual triggering if auto-print fails or is cancelled */}
            <div className="d-print-none text-center mt-4">
                <Button variant="secondary" size="sm" onClick={() => window.print()}>طباعة</Button>
                <Button variant="link" size="sm" onClick={() => window.close()} className="text-danger ms-3">إغلاق</Button>
            </div>
        </div>
    );
};

export default Invoice;
