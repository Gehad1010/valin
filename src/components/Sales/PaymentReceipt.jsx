import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Container, Table, Spinner, Button } from 'react-bootstrap';
import { useAuth } from '../../context/AuthContext';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import './Invoice.scss'; // Reuse print styles

const PaymentReceipt = () => {
    const { orderId } = useParams();
    const [searchParams] = useSearchParams();
    const paymentAmount = searchParams.get('amount');
    const paymentDate = searchParams.get('date');

    const { userProfile } = useAuth();
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchOrder = async () => {
            if (!orderId) return;
            try {
                const docRef = doc(db, 'orders', orderId);
                const docSnap = await getDoc(docRef);

                if (docSnap.exists()) {
                    setOrder({ id: docSnap.id, ...docSnap.data() });
                }
            } catch (error) {
                console.error("Error fetching order:", error);
            }
            setLoading(false);
        };
        fetchOrder();
    }, [orderId]);

    useEffect(() => {
        if (order && !loading) {
            setTimeout(() => window.print(), 500);
        }
    }, [order, loading]);

    if (loading) return <div className="text-center p-5"><Spinner animation="border" /></div>;
    if (!order) return <div className="text-center p-5">Order not found</div>;

    return (
        <div className="invoice-container bg-white p-3" dir="rtl" style={{ maxWidth: '80mm', margin: '0 auto', fontSize: '12px' }}>
            <div className="text-center mb-2 border-bottom pb-2">
                <h4 className="fw-bold mb-0">Prizma Optics</h4>
                <small>إيصال استلام نقدية</small>
            </div>

            <div className="mb-2">
                <div><strong>رقم الإيصال:</strong> {Date.now().toString().slice(-6)}</div>
                <div><strong>رقم الطلب:</strong> {order.orderId || order.id.slice(0, 6)}</div>
                <div><strong>التاريخ:</strong> {new Date().toLocaleDateString('en-GB')} {new Date().toLocaleTimeString()}</div>
                <div><strong>العميل:</strong> {order.customer?.name}</div>
            </div>

            <div className="border p-2 mb-2 text-center rounded">
                <h5 className="mb-0 fw-bold">المبلغ المستلم</h5>
                <h3 className="fw-bold mb-0">{paymentAmount} ج.م</h3>
            </div>

            <Table size="sm" borderless className="mb-2" style={{ fontSize: '12px' }}>
                <tbody>
                    <tr>
                        <td>إجمالي الطلب:</td>
                        <td className="text-end fw-bold">{order.financials?.total}</td>
                    </tr>
                    <tr>
                        <td>الإجمالي المدفوع:</td>
                        <td className="text-end text-success">{order.financials?.deposit}</td>
                    </tr>
                    <tr>
                        <td>المتبقي:</td>
                        <td className="text-end text-danger">{order.financials?.remaining}</td>
                    </tr>
                </tbody>
            </Table>

            <div className="text-center border-top pt-2">
                <small>شكراً لتعاملكم معنا</small>
            </div>

            <div className="d-print-none text-center mt-3">
                <Button variant="secondary" size="sm" onClick={() => window.print()}>طباعة</Button>
            </div>
        </div>
    );
};

export default PaymentReceipt;
