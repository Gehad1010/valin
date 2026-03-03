import React from 'react';
import { Dropdown } from 'react-bootstrap';
import { Menu, LogOut, Settings, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const Header = ({ toggleSidebar }) => {
    const { logout, userProfile } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const initials = userProfile?.name
        ? userProfile.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
        : 'م';

    return (
        <header id="page-topbar">
            <div className="navbar-header d-flex justify-content-between align-items-center w-100 px-3">
                {/* Right Side: Menu Toggle */}
                <div className="d-flex align-items-center gap-2">
                    <button
                        className="header-item"
                        onClick={toggleSidebar}
                        style={{ cursor: 'pointer' }}
                    >
                        <Menu size={22} />
                    </button>
                </div>

                {/* Left Side: User Dropdown */}
                <div className="d-flex align-items-center">
                    <Dropdown align="end">
                        <Dropdown.Toggle
                            as="button"
                            className="header-item d-flex align-items-center gap-2"
                            style={{
                                cursor: 'pointer',
                                background: 'none',
                                border: 'none',
                                padding: '4px 8px',
                                borderRadius: 8
                            }}
                        >
                            <div className="header-profile-user">
                                {initials}
                            </div>
                            <div className="d-none d-md-flex flex-column text-start" style={{ lineHeight: 1.2 }}>
                                <span style={{ fontSize: 13, fontWeight: 600, color: '#495057' }}>
                                    {userProfile?.name || 'مستخدم'}
                                </span>
                                <span style={{ fontSize: 11, color: '#74788d' }}>
                                    {userProfile?.role === 'admin' ? 'مدير' :
                                        userProfile?.role === 'sales' ? 'مبيعات' :
                                            userProfile?.role || ''}
                                </span>
                            </div>
                        </Dropdown.Toggle>

                        <Dropdown.Menu
                            style={{
                                minWidth: 180,
                                borderRadius: 4,
                                border: 'none',
                                boxShadow: '0 2px 12px rgba(0,0,0,0.12)',
                                padding: '8px 0'
                            }}
                        >
                            <Dropdown.Item
                                onClick={() => navigate('/settings')}
                                className="d-flex align-items-center gap-2 py-2 px-3"
                                style={{ fontSize: 13.5, color: '#495057' }}
                            >
                                <Settings size={15} style={{ opacity: 0.6 }} />
                                الإعدادات
                            </Dropdown.Item>
                            <Dropdown.Divider style={{ margin: '4px 0', borderColor: '#eff2f7' }} />
                            <Dropdown.Item
                                onClick={handleLogout}
                                className="d-flex align-items-center gap-2 py-2 px-3"
                                style={{ fontSize: 13.5, color: '#f46a6a' }}
                            >
                                <LogOut size={15} />
                                تسجيل خروج
                            </Dropdown.Item>
                        </Dropdown.Menu>
                    </Dropdown>
                </div>
            </div>
        </header>
    );
};

export default Header;
