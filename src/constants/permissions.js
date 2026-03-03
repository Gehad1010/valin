export const PERMISSIONS = {
    // Sales & Customers
    VIEW_SALES: 'sales.view',
    CREATE_ORDER: 'sales.create',
    VIEW_CUSTOMERS: 'customers.view',
    MANAGE_CUSTOMERS: 'customers.manage', // Edit/Delete

    // Inventory
    VIEW_INVENTORY: 'inventory.view',
    MANAGE_INVENTORY: 'inventory.manage', // Add/Edit/Delete products, Bulk Upload
    STOCK_COUNT: 'inventory.stock_count', // Core Operation

    // Reports & Analytics
    VIEW_DASHBOARD: 'dashboard.view',
    VIEW_REPORTS: 'reports.view', // All reports

    // Core Operations
    DAILY_CLOSE: 'operations.daily_close',
    STOCK_DEDUCTION: 'operations.stock_deduction',

    // Financials
    VIEW_EXPENSES: 'expenses.view',
    MANAGE_EXPENSES: 'expenses.manage', // Add/Edit/Delete

    // Marketing
    VIEW_MARKETING: 'marketing.view',
    MANAGE_MARKETING: 'marketing.manage', // Add/Edit affiliates & coupons

    // Settings & Admin
    VIEW_SETTINGS: 'settings.view',
    MANAGE_SETTINGS: 'settings.manage', // Edit settings, branches
    MANAGE_USERS: 'users.manage', // Add/Edit/Delete users

    // Lab Management
    VIEW_LAB_DASHBOARD: 'lab.view',
    UPDATE_LAB_COSTS: 'lab.update_costs',
    ASSIGN_LAB_ORDERS: 'lab.assign',
    MANAGE_LABS: 'lab.manage', // Add/Edit labs in settings

    // Clinic Management
    CLINIC_VIEW_DASHBOARD: 'clinic.dashboard.view',
    CLINIC_MANAGE_APPOINTMENTS: 'clinic.appointments.manage',
    CLINIC_VIEW_EMR: 'clinic.emr.view',
    CLINIC_MANAGE_EQUIPMENT: 'clinic.equipment.manage',
    CLINIC_MANAGE_EXPENSES: 'clinic.expenses.manage',
    CLINIC_DAILY_CLOSE: 'clinic.daily_close.execute',
    CLINIC_VIEW_REPORTS: 'clinic.reports.view',
    CLINIC_MANAGE_STAFF: 'clinic.staff.manage',
    CLINIC_MANAGE_SETTINGS: 'clinic.settings.manage',
};

export const DEFAULT_ROLES = {
    // Super Admin & Admin have all permissions implicitly (checked via role === 'admin' || 'super_admin')

    sales: [
        PERMISSIONS.VIEW_DASHBOARD,
        PERMISSIONS.VIEW_SALES,
        PERMISSIONS.CREATE_ORDER,
        PERMISSIONS.VIEW_CUSTOMERS,
        PERMISSIONS.MANAGE_CUSTOMERS,
        PERMISSIONS.VIEW_INVENTORY,
    ],

    stock: [
        PERMISSIONS.VIEW_DASHBOARD,
        PERMISSIONS.VIEW_INVENTORY,
        PERMISSIONS.MANAGE_INVENTORY,
        PERMISSIONS.STOCK_COUNT,
        PERMISSIONS.STOCK_DEDUCTION
    ],

    reporter: [
        PERMISSIONS.VIEW_DASHBOARD,
        PERMISSIONS.VIEW_REPORTS
    ],

    lab: [
        PERMISSIONS.VIEW_LAB_DASHBOARD,
        PERMISSIONS.UPDATE_LAB_COSTS
    ],

    clinic: [
        PERMISSIONS.CLINIC_VIEW_DASHBOARD,
        PERMISSIONS.CLINIC_MANAGE_APPOINTMENTS,
        PERMISSIONS.CLINIC_VIEW_EMR,
        PERMISSIONS.CLINIC_MANAGE_EQUIPMENT,
        PERMISSIONS.CLINIC_MANAGE_EXPENSES,
        PERMISSIONS.CLINIC_DAILY_CLOSE,
        PERMISSIONS.CLINIC_VIEW_REPORTS,
        PERMISSIONS.CLINIC_MANAGE_STAFF,
        PERMISSIONS.CLINIC_MANAGE_SETTINGS
    ]
};

// Helper to get Arabic label for permission
export const PERMISSION_LABELS = {
    [PERMISSIONS.VIEW_SALES]: 'عرض المبيعات وإدارة الطلبات',
    [PERMISSIONS.CREATE_ORDER]: 'إنشاء طلب جديد / فاتورة',
    [PERMISSIONS.VIEW_CUSTOMERS]: 'عرض قائمة العملاء',
    [PERMISSIONS.MANAGE_CUSTOMERS]: 'إضافة وتعديل العملاء',
    [PERMISSIONS.VIEW_INVENTORY]: 'عرض المخزون والمنتجات',
    [PERMISSIONS.MANAGE_INVENTORY]: 'إدارة المنتجات (إضافة/تعديل/حذف) ورفع الملفات',
    [PERMISSIONS.STOCK_COUNT]: 'إجراء الجرد اليومي',
    [PERMISSIONS.VIEW_DASHBOARD]: 'عرض لوحة التحكم الرئيسية',
    [PERMISSIONS.VIEW_REPORTS]: 'عرض التقارير والإحصائيات',
    [PERMISSIONS.DAILY_CLOSE]: 'إجراء التقفيل اليومي',
    [PERMISSIONS.STOCK_DEDUCTION]: 'إذن صرف / نقص مخزون',
    [PERMISSIONS.VIEW_EXPENSES]: 'عرض المصروفات المالية',
    [PERMISSIONS.MANAGE_EXPENSES]: 'تسجيل وإدارة المصروفات',
    [PERMISSIONS.VIEW_MARKETING]: 'عرض التسويق والمسوقين',
    [PERMISSIONS.MANAGE_MARKETING]: 'إدارة المسوقين والكوبونات',
    [PERMISSIONS.VIEW_SETTINGS]: 'عرض الإعدادات',
    [PERMISSIONS.MANAGE_SETTINGS]: 'تعديل الإعدادات وإدارة الأفرع',
    [PERMISSIONS.MANAGE_USERS]: 'إدارة الموظفين والصلاحيات',
    [PERMISSIONS.VIEW_LAB_DASHBOARD]: 'عرض لوحة تحكم المعمل',
    [PERMISSIONS.UPDATE_LAB_COSTS]: 'تحديث تكاليف المعمل',
    [PERMISSIONS.ASSIGN_LAB_ORDERS]: 'إسناد الطلبات للمعامل',
    [PERMISSIONS.MANAGE_LABS]: 'إدارة قائمة المعامل الخارجية',

    [PERMISSIONS.CLINIC_VIEW_DASHBOARD]: 'عرض الرئيسية للعيادة',
    [PERMISSIONS.CLINIC_MANAGE_APPOINTMENTS]: 'إدارة الحجوزات والمواعيد',
    [PERMISSIONS.CLINIC_VIEW_EMR]: 'الوصول للسجل الطبي (EMR)',
    [PERMISSIONS.CLINIC_MANAGE_EQUIPMENT]: 'إدارة الأجهزة والصيانة',
    [PERMISSIONS.CLINIC_MANAGE_EXPENSES]: 'إدارة مصروفات العيادة',
    [PERMISSIONS.CLINIC_DAILY_CLOSE]: 'تقفيل يومية العيادة',
    [PERMISSIONS.CLINIC_VIEW_REPORTS]: 'عرض تقارير العيادة',
    [PERMISSIONS.CLINIC_MANAGE_STAFF]: 'إدارة موظفي وصلاحيات العيادة',
    [PERMISSIONS.CLINIC_MANAGE_SETTINGS]: 'إعدادات النظام للعيادة'
};
