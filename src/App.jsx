import React from 'react';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import ProtectedRoute from './routes/ProtectedRoute';
import Layout from './components/Layout/Layout';
import LabDashboard from './pages/Lab/LabDashboard';
import NewOrder from './pages/Sales/NewOrder';
import Setup from './pages/Setup';
import Dashboard from './pages/Dashboard/Dashboard';
import Inventory from './pages/Inventory/Inventory';
import BulkUpload from './pages/Inventory/BulkUpload';
import Invoice from './components/Sales/Invoice';
import OrderManagement from './pages/Orders/OrderManagement';
import OrderDetails from './pages/Orders/OrderDetails';
import PaymentReceipt from './components/Sales/PaymentReceipt';
import Customers from './pages/Customers/Customers';
import UserManagement from './pages/Users/UserManagement';
import RolesPermissions from './pages/Users/RolesPermissions';
import CustomerDetails from './pages/Customers/CustomerDetails';
import Settings from './pages/Settings/Settings';
import DailyClose from './pages/DailyClose/DailyClose';
import StockCount from './pages/StockCount/StockCount';
import Reports from './pages/Reports/Reports';
import Companies from './pages/Companies/Companies';
import AdminClinics from './pages/Clinics/AdminClinics';
import Expenses from './pages/Expenses/Expenses';
import LensManagement from './pages/Settings/LensManagement';
import PrizmaLinkConfigs from './pages/Settings/PrizmaLinkConfigs';
import LabManagement from './pages/Lab/LabManagement';
import LabPortal from './pages/Lab/LabPortal';
import LabLedger from './pages/Lab/LabLedger';
import LabFinances from './pages/Lab/LabFinances';
import AffiliateManagement from './pages/Marketing/AffiliateManagement';
import CouponManagement from './pages/Marketing/CouponManagement';
import CustomerTrackingSettings from './pages/Marketing/CustomerTrackingSettings';
import ClinicCommissions from './pages/Marketing/ClinicCommissions';
import AffiliatePortal from './pages/Marketing/AffiliatePortal';
import ClinicDashboard from './pages/Clinics/ClinicDashboard';
import ClinicPatients from './pages/Clinics/ClinicPatients';
import ClinicPatientDetails from './pages/Clinics/ClinicPatientDetails';
import ClinicAppointments from './pages/Clinics/ClinicAppointments';
import ClinicStaff from './pages/Clinics/ClinicStaff';
import ClinicRoles from './pages/Clinics/ClinicRoles';
import ClinicFinances from './pages/Clinics/ClinicFinances';
import ClinicExpenses from './pages/Clinics/ClinicExpenses';
import ClinicSettings from './pages/Clinics/ClinicSettings';
import ClinicEquipment from './pages/Clinics/ClinicEquipment';
import ClinicDailyClose from './pages/Clinics/ClinicDailyClose';
import ClinicReports from './pages/Clinics/ClinicReports';
import CustomerTracking from './pages/Customer/CustomerTracking';
import { useAuth } from './context/AuthContext';
import { PERMISSIONS } from './constants/permissions';

const LabToggle = () => {
    const { userProfile } = useAuth();
    // Use labId as the definitive flag for external lab employees
    if (userProfile?.labId) return <LabPortal />;
    // Fallback for system 'lab' role
    if (userProfile?.role === 'lab') return <LabPortal />;

    // Admins and Sales see the Management Dashboard (Kanban)
    return <LabDashboard />;
};

function App() {
    return (
        <AuthProvider>
            <Router>
                <ToastContainer position="top-right" autoClose={3000} />
                <Routes>
                    <Route path="/setup" element={<Setup />} />
                    <Route path="/login" element={<Login />} />

                    <Route path="/dashboard" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_DASHBOARD}><Layout><Dashboard /></Layout></ProtectedRoute>} />
                    <Route path="/sales/new" element={<ProtectedRoute requiredPermission={PERMISSIONS.CREATE_ORDER}><Layout><NewOrder /></Layout></ProtectedRoute>} />
                    <Route path="/lab" element={
                        <ProtectedRoute requiredPermission={PERMISSIONS.VIEW_LAB_DASHBOARD}>
                            <Layout>
                                <LabToggle />
                            </Layout>
                        </ProtectedRoute>
                    } />
                    <Route path="/lab/finances" element={
                        <ProtectedRoute requiredPermission={PERMISSIONS.VIEW_LAB_DASHBOARD}>
                            <Layout>
                                <LabFinances />
                            </Layout>
                        </ProtectedRoute>
                    } />
                    <Route path="/lab/management" element={<ProtectedRoute requiredPermission={PERMISSIONS.MANAGE_LABS}><Layout><LabManagement /></Layout></ProtectedRoute>} />
                    <Route path="/lab/ledger" element={<ProtectedRoute requiredPermission={PERMISSIONS.MANAGE_LABS}><Layout><LabLedger /></Layout></ProtectedRoute>} />
                    <Route path="/inventory" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_INVENTORY}><Layout><Inventory /></Layout></ProtectedRoute>} />
                    <Route path="/inventory/bulk-upload" element={<ProtectedRoute requiredPermission={PERMISSIONS.MANAGE_INVENTORY}><Layout><BulkUpload /></Layout></ProtectedRoute>} />
                    <Route path="/orders" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_SALES}><Layout><OrderManagement /></Layout></ProtectedRoute>} />
                    <Route path="/orders/:orderId" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_SALES}><Layout><OrderDetails /></Layout></ProtectedRoute>} />
                    <Route path="/customers" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_CUSTOMERS}><Layout><Customers /></Layout></ProtectedRoute>} />
                    <Route path="/customers/:customerId" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_CUSTOMERS}><Layout><CustomerDetails /></Layout></ProtectedRoute>} />
                    <Route path="/users" element={<ProtectedRoute requiredPermission={PERMISSIONS.MANAGE_USERS}><Layout><UserManagement /></Layout></ProtectedRoute>} />
                    <Route path="/users/roles" element={<ProtectedRoute requiredPermission={PERMISSIONS.MANAGE_USERS}><Layout><RolesPermissions /></Layout></ProtectedRoute>} />
                    <Route path="/reports" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_REPORTS}><Layout><Reports /></Layout></ProtectedRoute>} />
                    <Route path="/daily-close" element={<ProtectedRoute requiredPermission={PERMISSIONS.DAILY_CLOSE}><Layout><DailyClose /></Layout></ProtectedRoute>} />
                    <Route path="/stock-count" element={<ProtectedRoute requiredPermission={PERMISSIONS.STOCK_COUNT}><Layout><StockCount /></Layout></ProtectedRoute>} />
                    <Route path="/expenses" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_EXPENSES}><Layout><Expenses /></Layout></ProtectedRoute>} />
                    <Route path="/settings" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_SETTINGS}><Layout><Settings /></Layout></ProtectedRoute>} />
                    <Route path="/settings/lenses" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_SETTINGS}><Layout><LensManagement /></Layout></ProtectedRoute>} />
                    <Route path="/settings/prizma" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_SETTINGS}><Layout><PrizmaLinkConfigs /></Layout></ProtectedRoute>} />
                    <Route path="/marketing/affiliates" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_MARKETING}><Layout><AffiliateManagement /></Layout></ProtectedRoute>} />
                    <Route path="/marketing/coupons" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_MARKETING}><Layout><CouponManagement /></Layout></ProtectedRoute>} />
                    <Route path="/marketing/customer-tracking" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_MARKETING}><Layout><CustomerTrackingSettings /></Layout></ProtectedRoute>} />
                    <Route path="/marketing/clinic-commissions" element={<ProtectedRoute requiredPermission={PERMISSIONS.VIEW_MARKETING}><Layout><ClinicCommissions /></Layout></ProtectedRoute>} />
                    <Route path="/companies" element={<ProtectedRoute allowedRoles={['super_admin']}><Layout><Companies /></Layout></ProtectedRoute>} />
                    <Route path="/admin/clinics" element={<ProtectedRoute allowedRoles={['super_admin']}><Layout><AdminClinics /></Layout></ProtectedRoute>} />

                    {/* Clinic Routes */}
                    <Route path="/clinic" element={<ProtectedRoute allowedRoles={['clinic', 'clinic_staff']} requiredPermission={PERMISSIONS.CLINIC_VIEW_DASHBOARD}><Layout><ClinicDashboard /></Layout></ProtectedRoute>} />
                    <Route path="/clinic/patients" element={<ProtectedRoute allowedRoles={['clinic', 'clinic_staff']} requiredPermission={PERMISSIONS.CLINIC_VIEW_EMR}><Layout><ClinicPatients /></Layout></ProtectedRoute>} />
                    <Route path="/clinic/patients/:id" element={<ProtectedRoute allowedRoles={['clinic', 'clinic_staff']} requiredPermission={PERMISSIONS.CLINIC_VIEW_EMR}><Layout><ClinicPatientDetails /></Layout></ProtectedRoute>} />
                    <Route path="/clinic/appointments" element={<ProtectedRoute allowedRoles={['clinic', 'clinic_staff']} requiredPermission={PERMISSIONS.CLINIC_MANAGE_APPOINTMENTS}><Layout><ClinicAppointments /></Layout></ProtectedRoute>} />
                    <Route path="/clinic/roles" element={<ProtectedRoute allowedRoles={['clinic', 'clinic_staff']} requiredPermission={PERMISSIONS.CLINIC_MANAGE_STAFF}><Layout><ClinicRoles /></Layout></ProtectedRoute>} />
                    <Route path="/clinic/staff" element={<ProtectedRoute allowedRoles={['clinic', 'clinic_staff']} requiredPermission={PERMISSIONS.CLINIC_MANAGE_STAFF}><Layout><ClinicStaff /></Layout></ProtectedRoute>} />
                    <Route path="/clinic/finances" element={<ProtectedRoute allowedRoles={['clinic', 'clinic_staff']} requiredPermission={PERMISSIONS.CLINIC_MANAGE_EXPENSES}><Layout><ClinicFinances /></Layout></ProtectedRoute>} />
                    <Route path="/clinic/equipment" element={<ProtectedRoute allowedRoles={['clinic', 'clinic_staff']} requiredPermission={PERMISSIONS.CLINIC_MANAGE_EQUIPMENT}><Layout><ClinicEquipment /></Layout></ProtectedRoute>} />
                    <Route path="/clinic/expenses" element={<ProtectedRoute allowedRoles={['clinic', 'clinic_staff']} requiredPermission={PERMISSIONS.CLINIC_MANAGE_EXPENSES}><Layout><ClinicExpenses /></Layout></ProtectedRoute>} />
                    <Route path="/clinic/daily-close" element={<ProtectedRoute allowedRoles={['clinic', 'clinic_staff']} requiredPermission={PERMISSIONS.CLINIC_DAILY_CLOSE}><Layout><ClinicDailyClose /></Layout></ProtectedRoute>} />
                    <Route path="/clinic/reports" element={<ProtectedRoute allowedRoles={['clinic', 'clinic_staff']} requiredPermission={PERMISSIONS.CLINIC_VIEW_REPORTS}><Layout><ClinicReports /></Layout></ProtectedRoute>} />
                    <Route path="/clinic/settings" element={<ProtectedRoute allowedRoles={['clinic', 'clinic_staff']} requiredPermission={PERMISSIONS.CLINIC_MANAGE_SETTINGS}><Layout><ClinicSettings /></Layout></ProtectedRoute>} />

                    {/* Public Routes */}
                    <Route path="/affiliate/:token" element={<AffiliatePortal />} />
                    <Route path="/track/:trackingToken" element={<CustomerTracking />} />

                    {/* Print routes (no layout) */}
                    <Route path="/print-order/:orderId" element={<ProtectedRoute><Invoice /></ProtectedRoute>} />
                    <Route path="/print-receipt/:orderId" element={<ProtectedRoute><PaymentReceipt /></ProtectedRoute>} />

                    {/* Main Landing Page */}
                    <Route path="/" element={<LandingPage />} />

                    {/* Fallback to catch all other unmatched routes */}
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </Router>
        </AuthProvider >
    );
}

export default App;
