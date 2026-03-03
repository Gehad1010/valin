import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, ShoppingCart, Activity, Package, Users, Settings, ClipboardList, BarChart3, Lock, ClipboardCheck, Upload, Building, Banknote, Eye, Megaphone, Ticket, ArrowLeftRight, Calendar, Link as LinkIcon, ActivitySquare, Star, Sliders } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PERMISSIONS, DEFAULT_ROLES } from '../../constants/permissions';

const Sidebar = ({ isOpen }) => {
    const location = useLocation();
    const { userProfile, companyData, hasPermission } = useAuth();

    const isActive = (path) => location.pathname.startsWith(path);

    const role = userProfile?.role;

    // Super Admin Full Access
    if (role === 'super_admin') {
        const menuItems = [
            { label: 'لوحة التحكم', path: '/dashboard', icon: <Home size={18} /> },
            { section: 'الإدارة' },
            { label: 'الشركات', path: '/companies', icon: <Building size={18} /> },
            { label: 'العيادات', path: '/admin/clinics', icon: <Activity size={18} /> },
            { label: 'إعدادات العدسات', path: '/settings/lenses', icon: <Eye size={18} /> },
            { label: 'الإعدادات العامة', path: '/settings', icon: <Settings size={18} /> },
        ];
        return renderSidebar(menuItems);
    }

    // Clinic Access
    if (role === 'clinic' || userProfile?.clinicId) {
        const menuItems = [];

        if (hasPermission(PERMISSIONS.CLINIC_VIEW_DASHBOARD)) {
            menuItems.push({ label: 'العيادة الرئيسية', path: '/clinic', icon: <Home size={18} /> });
        }

        const emrItems = [];
        if (hasPermission(PERMISSIONS.CLINIC_VIEW_EMR)) emrItems.push({ label: 'قائمة المرضى (EMR)', path: '/clinic/patients', icon: <Users size={18} /> });
        if (hasPermission(PERMISSIONS.CLINIC_MANAGE_APPOINTMENTS)) emrItems.push({ label: 'المواعيد', path: '/clinic/appointments', icon: <Calendar size={18} /> });
        if (emrItems.length > 0) menuItems.push({ section: 'السجل الطبي' }, ...emrItems);

        const hrItems = [];
        if (hasPermission(PERMISSIONS.CLINIC_MANAGE_STAFF)) {
            hrItems.push({ label: 'الأدوار والصلاحيات', path: '/clinic/roles', icon: <Lock size={18} /> });
            hrItems.push({ label: 'الأطباء والموظفين', path: '/clinic/staff', icon: <Users size={18} /> });
        }
        if (hrItems.length > 0) menuItems.push({ section: 'فريق العمل' }, ...hrItems);

        const prizmaItems = [];
        if (hasPermission(PERMISSIONS.CLINIC_VIEW_EMR)) {
            prizmaItems.push({ label: 'عمولات المحلات', path: '/clinic/finances', icon: <Banknote size={18} /> });
        }
        if (prizmaItems.length > 0) menuItems.push({ section: 'ربط بريزما' }, ...prizmaItems);

        const adminItems = [];
        if (hasPermission(PERMISSIONS.CLINIC_MANAGE_EQUIPMENT)) adminItems.push({ label: 'الأجهزة والصيانة', path: '/clinic/equipment', icon: <ActivitySquare size={18} /> });
        if (hasPermission(PERMISSIONS.CLINIC_MANAGE_EXPENSES)) adminItems.push({ label: 'المصروفات', path: '/clinic/expenses', icon: <Banknote size={18} /> });
        if (hasPermission(PERMISSIONS.CLINIC_VIEW_REPORTS)) adminItems.push({ label: 'التقارير', path: '/clinic/reports', icon: <BarChart3 size={18} /> });
        if (hasPermission(PERMISSIONS.CLINIC_DAILY_CLOSE)) adminItems.push({ label: 'تقفيل اليومية', path: '/clinic/daily-close', icon: <ClipboardCheck size={18} /> });
        if (hasPermission(PERMISSIONS.CLINIC_MANAGE_SETTINGS)) adminItems.push({ label: 'إعدادات العيادة', path: '/clinic/settings', icon: <Settings size={18} /> });

        if (adminItems.length > 0) menuItems.push({ section: 'الإدارة' }, ...adminItems);

        return renderSidebar(menuItems);
    }

    // Standard Menu Structure
    const menuItems = [];

    if (hasPermission(PERMISSIONS.VIEW_DASHBOARD)) {
        menuItems.push({ label: 'لوحة التحكم', path: '/dashboard', icon: <Home size={18} /> });
    }

    const salesItems = [];
    if (hasPermission(PERMISSIONS.CREATE_ORDER)) salesItems.push({ label: 'طلب جديد', path: '/sales/new', icon: <ShoppingCart size={18} /> });
    if (hasPermission(PERMISSIONS.VIEW_SALES)) salesItems.push({ label: 'إدارة الطلبات', path: '/orders', icon: <ClipboardList size={18} /> });
    if (hasPermission(PERMISSIONS.VIEW_CUSTOMERS)) salesItems.push({ label: 'العملاء', path: '/customers', icon: <Users size={18} /> });

    const isExternalLab = userProfile?.labId || role === 'lab';

    if (isExternalLab) {
        salesItems.push({ label: 'الطلبات المسندة', path: '/lab', icon: <Activity size={18} /> });
        salesItems.push({ label: 'الحساب المالي', path: '/lab/finances', icon: <Banknote size={18} /> });
    } else if (['admin', 'sales'].includes(role) || hasPermission(PERMISSIONS.VIEW_SALES)) {
        salesItems.push({ label: 'تتبع المعمل', path: '/lab', icon: <Activity size={18} /> });
    }
    if (hasPermission(PERMISSIONS.MANAGE_LABS)) {
        salesItems.push({ label: 'المعامل الخارجية', path: '/lab/management', icon: <Building size={18} /> });
        salesItems.push({ label: 'كشف حساب المعامل', path: '/lab/ledger', icon: <ArrowLeftRight size={18} /> });
    }

    if (salesItems.length > 0) {
        menuItems.push({ section: 'المبيعات' }, ...salesItems);
    }

    if (hasPermission(PERMISSIONS.VIEW_INVENTORY)) {
        menuItems.push({ section: 'المخزون' });
        menuItems.push({ label: 'المنتجات', path: '/inventory', icon: <Package size={18} /> });
    }
    if (hasPermission(PERMISSIONS.VIEW_SETTINGS)) {
        menuItems.push({ label: 'إعدادات العدسات', path: '/settings/lenses', icon: <Eye size={18} /> });
    }
    if (hasPermission(PERMISSIONS.STOCK_COUNT)) {
        menuItems.push({ label: 'الجرد اليومي', path: '/stock-count', icon: <ClipboardCheck size={18} /> });
    }

    const operations = [];
    if (hasPermission(PERMISSIONS.DAILY_CLOSE)) operations.push({ label: 'تقفيل اليومية', path: '/daily-close', icon: <Lock size={18} /> });
    if (hasPermission(PERMISSIONS.VIEW_EXPENSES)) operations.push({ label: 'المصروفات', path: '/expenses', icon: <Banknote size={18} /> });
    if (hasPermission(PERMISSIONS.VIEW_REPORTS)) operations.push({ label: 'التقارير', path: '/reports', icon: <BarChart3 size={18} /> });
    if (hasPermission(PERMISSIONS.MANAGE_INVENTORY)) operations.push({ label: 'رفع مخزون', path: '/inventory/bulk-upload', icon: <Upload size={18} /> });

    if (operations.length > 0) {
        menuItems.push({ section: 'العمليات' }, ...operations);
    }

    const marketingItems = [];
    if (hasPermission(PERMISSIONS.VIEW_MARKETING)) {
        marketingItems.push({ label: 'المسوقين', path: '/marketing/affiliates', icon: <Megaphone size={18} /> });
        marketingItems.push({ label: 'الكوبونات', path: '/marketing/coupons', icon: <Ticket size={18} /> });
        marketingItems.push({ label: 'حسابات العيادات', path: '/marketing/clinic-commissions', icon: <Banknote size={18} /> });
        marketingItems.push({ label: 'العملاء والتقييمات', path: '/marketing/customer-tracking', icon: <Star size={18} /> });
        marketingItems.push({ label: 'إعدادات Prizma Link', path: '/settings/prizma', icon: <LinkIcon size={18} /> });
    }

    if (marketingItems.length > 0) {
        menuItems.push({ section: 'التسويق' }, ...marketingItems);
    }

    const hrItems = [];
    if (hasPermission(PERMISSIONS.MANAGE_USERS)) {
        hrItems.push({ label: 'إدارة الموظفين', path: '/users', icon: <Users size={18} /> });
        hrItems.push({ label: 'الأدوار والصلاحيات', path: '/users/roles', icon: <Sliders size={18} /> });
    }

    if (hrItems.length > 0) {
        menuItems.push({ section: 'الموظفين' }, ...hrItems);
    }

    const adminItems = [];
    if (hasPermission(PERMISSIONS.VIEW_SETTINGS)) {
        adminItems.push({ label: 'الإعدادات العامة', path: '/settings', icon: <Settings size={18} /> });
    }

    if (adminItems.length > 0) {
        menuItems.push({ section: 'الإدارة' }, ...adminItems);
    }

    function renderSidebar(items) {
        const initials = companyData?.name
            ? companyData.name.split(' ').map(w => w[0]).join('').slice(0, 2)
            : 'P';

        return (
            <div className={`vertical-menu ${isOpen ? 'active' : ''}`}>
                {/* Brand Box */}
                <div className="navbar-brand-box">
                    <Link to="/dashboard" className="text-decoration-none d-flex align-items-center gap-2">
                        {companyData?.logoUrl ? (
                            <img
                                src={companyData.logoUrl}
                                alt="Logo"
                                style={{ width: 32, height: 32, borderRadius: 4, objectFit: 'cover' }}
                            />
                        ) : (
                            <div style={{
                                width: 32, height: 32, borderRadius: 4,
                                background: 'rgba(85, 110, 230, 0.3)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                color: '#fff', fontWeight: 700, fontSize: 14
                            }}>
                                {initials}
                            </div>
                        )}
                        <span className="logo-text">{companyData?.name || 'PRISMA'}</span>
                        <span className="logo-sm">{initials}</span>
                    </Link>
                </div>

                {/* Scrollable Menu */}
                <div style={{
                    height: 'calc(100% - 70px)',
                    overflowY: 'auto',
                    overflowX: 'hidden',
                    paddingBottom: '80px' // Extra space for mobile tap safety
                }}>
                    <div id="sidebar-menu">
                        <ul className="metismenu list-unstyled" id="side-menu">
                            <li className="menu-title">القائمة</li>

                            {items.map((item, index) => {
                                if (item.section) {
                                    return (
                                        <li key={index} className="menu-title mt-2">
                                            {item.section}
                                        </li>
                                    );
                                }
                                return (
                                    <li key={index} className={isActive(item.path) ? 'mm-active' : ''}>
                                        <Link to={item.path} className={`waves-effect ${isActive(item.path) ? 'active' : ''}`}>
                                            {item.icon}
                                            <span className="ms-2">{item.label}</span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                </div>
            </div>
        );
    }

    return renderSidebar(menuItems);
};

export default Sidebar;
