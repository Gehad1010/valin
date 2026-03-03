import React, { useState, useEffect } from 'react';
import { Container, Button } from 'react-bootstrap';
import { Plus } from 'lucide-react';
import ProductTable from '../../components/Inventory/ProductTable';
import ProductModal from '../../components/Inventory/ProductModal';
import { dbService } from '../../services/db';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';

const Inventory = () => {
    const { userProfile } = useAuth();
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);

    useEffect(() => {
        if (userProfile?.companyId) {
            fetchProducts();
        }
    }, [userProfile]);

    const fetchProducts = async () => {
        setLoading(true);
        try {
            const data = await dbService.getAllByCompany('products', userProfile.companyId);
            setProducts(data);
        } catch (error) {
            console.error("Error fetching products:", error);
            // toast.error("فشل تحميل المنتجات"); // Toastify not fully setup yet
        }
        setLoading(false);
    };

    const handleAdd = () => {
        setEditingProduct(null);
        setShowModal(true);
    };

    const handleEdit = (product) => {
        setEditingProduct(product);
        setShowModal(true);
    };

    const handleDelete = async (productId) => {
        if (window.confirm('هل أنت متأكد من حذف هذا المنتج؟')) {
            try {
                // In a real app, use soft delete: await dbService.update('products', productId, { deleted: true });
                // For MVP, actual delete might be complex due to references. Let's just alert for now or implement soft delete later.
                // Assuming hard delete for simplicity in MVP:
                // await dbService.delete('products', productId); 
                // But wait, dbService.delete doesn't exist yet! Let's implement soft delete via update.
                await dbService.update('products', productId, { status: 'deleted' });
                fetchProducts();
            } catch (error) {
                console.error("Error deleting product:", error);
                alert("فشل الحذف");
            }
        }
    };

    const handleSubmit = async (values, { setSubmitting }) => {
        try {
            const productData = {
                ...values,
                companyId: userProfile.companyId,
                status: 'active'
            };

            if (editingProduct) {
                await dbService.update('products', editingProduct.id, productData);
            } else {
                await dbService.create('products', productData);
            }

            fetchProducts();
            setShowModal(false);
        } catch (error) {
            console.error("Error saving product:", error);
            alert("فشل الحفظ");
        }
        setSubmitting(false);
    };

    // Filter out deleted products client-side for MVP
    const activeProducts = products.filter(p => p.status !== 'deleted');

    return (
        <Container fluid className="p-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <h4 className="mb-0">إدارة المخزون (Inventory)</h4>
                <Button variant="primary" onClick={handleAdd}>
                    <Plus size={18} className="me-2" />
                    إضافة منتج جديد
                </Button>
            </div>

            <ProductTable
                products={activeProducts}
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                onEdit={handleEdit}
                onDelete={handleDelete}
            />

            <ProductModal
                show={showModal}
                onHide={() => setShowModal(false)}
                onSubmit={handleSubmit}
                initialValues={editingProduct}
                isEditing={!!editingProduct}
            />
        </Container>
    );
};

export default Inventory;
