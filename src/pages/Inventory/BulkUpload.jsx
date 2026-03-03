import React, { useState } from 'react';
import { Container, Card, Table, Button, Alert, Form, Badge, Row, Col } from 'react-bootstrap';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Upload, Download, Check, AlertTriangle, FileSpreadsheet } from 'lucide-react';
import { toast } from 'react-toastify';

const BulkUpload = () => {
    const { userProfile } = useAuth();
    const [preview, setPreview] = useState([]);
    const [errors, setErrors] = useState([]);
    const [importing, setImporting] = useState(false);
    const [imported, setImported] = useState(false);
    const [fileName, setFileName] = useState('');

    const handleDownloadTemplate = () => {
        const headers = 'name,sku,type,price,cost,stock';
        const example = 'Ray-Ban Aviator,RB-3025,frame,2500,1200,10\nEssilor Varilux,ESS-VX-01,lens,1800,900,20\nAcuvue Oasys,ACV-OAS-12,contact,450,250,50';
        const csv = headers + '\n' + example;
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'inventory_template.csv';
        link.click();
    };

    const parseCSV = (text) => {
        const lines = text.split('\n').map(l => l.trim()).filter(l => l);
        if (lines.length < 2) return { data: [], errors: ['الملف فارغ أو لا يحتوي على بيانات'] };

        const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
        const requiredHeaders = ['name', 'price'];
        const missing = requiredHeaders.filter(h => !headers.includes(h));
        if (missing.length > 0) {
            return { data: [], errors: [`أعمدة ناقصة: ${missing.join(', ')}`] };
        }

        const data = [];
        const errs = [];

        for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.trim());
            const row = {};
            headers.forEach((h, idx) => { row[h] = values[idx] || ''; });

            // Validate
            if (!row.name) { errs.push(`سطر ${i + 1}: اسم المنتج مطلوب`); continue; }
            if (!row.price || isNaN(parseFloat(row.price))) { errs.push(`سطر ${i + 1}: السعر غير صحيح`); continue; }

            data.push({
                name: row.name,
                sku: row.sku || '',
                type: row.type || 'frame',
                price: parseFloat(row.price) || 0,
                cost: parseFloat(row.cost) || 0,
                stock: parseInt(row.stock) || 0,
                _row: i + 1,
            });
        }

        return { data, errors: errs };
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setFileName(file.name);
        setImported(false);

        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target.result;
            const { data, errors: parseErrors } = parseCSV(text);
            setPreview(data);
            setErrors(parseErrors);
        };
        reader.readAsText(file);
    };

    const handleImport = async () => {
        if (!userProfile?.companyId || preview.length === 0) return;
        setImporting(true);
        try {
            let successCount = 0;
            for (const item of preview) {
                await addDoc(collection(db, 'products'), {
                    name: item.name,
                    sku: item.sku,
                    type: item.type,
                    price: item.price,
                    cost: item.cost,
                    stock: item.stock,
                    companyId: userProfile.companyId,
                    createdAt: serverTimestamp(),
                });
                successCount++;
            }
            setImported(true);
            toast?.success?.(`تم استيراد ${successCount} منتج بنجاح ✅`);
        } catch (error) {
            console.error("Import error:", error);
            toast?.error?.('حدث خطأ أثناء الاستيراد');
        }
        setImporting(false);
    };

    return (
        <Container fluid className="p-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h3 className="mb-0">
                    <Upload size={24} className="me-2" />
                    رفع المخزون بالجملة
                </h3>
                <Button variant="outline-success" onClick={handleDownloadTemplate}>
                    <Download size={18} className="me-2" />
                    تحميل قالب CSV
                </Button>
            </div>

            {/* Instructions */}
            <Card className="shadow-sm border-0 mb-4">
                <Card.Body>
                    <h5><FileSpreadsheet size={20} className="me-2" />تعليمات الرفع</h5>
                    <ol className="mb-0">
                        <li>حمّل القالب بالضغط على <strong>"تحميل قالب CSV"</strong></li>
                        <li>املأ البيانات في الملف: الاسم (مطلوب)، SKU، النوع (frame/lens/contact)، السعر (مطلوب)، التكلفة، المخزون</li>
                        <li>احفظ الملف بصيغة <strong>CSV (UTF-8)</strong></li>
                        <li>ارفع الملف هنا ثم راجع البيانات قبل التأكيد</li>
                    </ol>
                </Card.Body>
            </Card>

            {/* Upload */}
            <Card className="shadow-sm border-0 mb-4">
                <Card.Body className="text-center py-4">
                    <Form.Group>
                        <Form.Label className="btn btn-outline-primary btn-lg" htmlFor="csv-upload" style={{ cursor: 'pointer' }}>
                            <Upload size={24} className="me-2" />
                            اختر ملف CSV
                        </Form.Label>
                        <Form.Control
                            type="file"
                            id="csv-upload"
                            accept=".csv,.txt"
                            onChange={handleFileUpload}
                            className="d-none"
                        />
                    </Form.Group>
                    {fileName && <p className="mt-2 text-muted">الملف: {fileName}</p>}
                </Card.Body>
            </Card>

            {/* Errors */}
            {errors.length > 0 && (
                <Alert variant="warning" className="mb-4">
                    <AlertTriangle size={18} className="me-2" />
                    <strong>{errors.length} خطأ:</strong>
                    <ul className="mb-0 mt-2">
                        {errors.map((err, i) => <li key={i}>{err}</li>)}
                    </ul>
                </Alert>
            )}

            {imported && (
                <Alert variant="success" className="mb-4">
                    <Check size={18} className="me-2" />
                    تم استيراد {preview.length} منتج بنجاح!
                </Alert>
            )}

            {/* Preview Table */}
            {preview.length > 0 && !imported && (
                <Card className="shadow-sm border-0">
                    <Card.Header className="bg-white d-flex justify-content-between align-items-center">
                        <h5 className="mb-0">معاينة ({preview.length} منتج)</h5>
                        <Button variant="primary" onClick={handleImport} disabled={importing}>
                            <Check size={18} className="me-2" />
                            {importing ? 'جاري الاستيراد...' : 'تأكيد الاستيراد'}
                        </Button>
                    </Card.Header>
                    <Card.Body className="p-0">
                        <Table hover responsive className="mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th>#</th>
                                    <th>الاسم</th>
                                    <th>SKU</th>
                                    <th>النوع</th>
                                    <th>السعر</th>
                                    <th>التكلفة</th>
                                    <th>المخزون</th>
                                </tr>
                            </thead>
                            <tbody>
                                {preview.map((item, i) => (
                                    <tr key={i}>
                                        <td>{i + 1}</td>
                                        <td className="fw-bold">{item.name}</td>
                                        <td className="text-muted">{item.sku || '-'}</td>
                                        <td>
                                            <Badge bg={item.type === 'frame' ? 'primary' : item.type === 'lens' ? 'success' : 'info'}>
                                                {item.type === 'frame' ? 'إطار' : item.type === 'lens' ? 'عدسة' : 'عدسة لاصقة'}
                                            </Badge>
                                        </td>
                                        <td>{item.price} ج.م</td>
                                        <td>{item.cost} ج.م</td>
                                        <td>{item.stock}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    </Card.Body>
                </Card>
            )}
        </Container>
    );
};

export default BulkUpload;
