import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, ShoppingCart, ClipboardList, Banknote, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const MobileBottomNav = () => {
    const location = useLocation();
    const { hasPermission } = useAuth();

    const isActive = (path) => location.pathname.startsWith(path);

    const navItems = [
        { path: '/dashboard', icon: Home, label: 'الرئيسية' },
        { path: '/sales/new', icon: ShoppingCart, label: 'طلب جديد' },
        { path: '/orders', icon: ClipboardList, label: 'الطلبات' },
        { path: '/expenses', icon: Banknote, label: 'المصروفات' },
        { path: '/settings', icon: Menu, label: 'المزيد' },
    ];

    return (
        <nav className="mobile-bottom-nav d-md-none">
            {navItems.map(item => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                    <Link
                        key={item.path}
                        to={item.path}
                        className={`mobile-bottom-nav-item ${active ? 'active' : ''}`}
                    >
                        <Icon size={20} />
                        <span>{item.label}</span>
                    </Link>
                );
            })}
        </nav>
    );
};

export default MobileBottomNav;
