import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import ConnectivityBanner from './ConnectivityBanner';
import { Container } from 'react-bootstrap';

const MOBILE_BREAKPOINT = 992;

const Layout = ({ children }) => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth >= MOBILE_BREAKPOINT);

    const isMobile = () => window.innerWidth < MOBILE_BREAKPOINT;

    const toggleSidebar = useCallback(() => {
        if (isMobile()) {
            // Mobile: toggle overlay sidebar
            document.body.classList.toggle('sidebar-enable');
            // Remove desktop collapsed class on mobile
            document.body.classList.remove('vertical-collpsed');
        } else {
            // Desktop: toggle collapsed mode
            document.body.classList.remove('sidebar-enable');
            document.body.classList.toggle('vertical-collpsed');
            setIsSidebarOpen(prev => !prev);
        }
    }, []);

    const closeSidebarMobile = useCallback(() => {
        document.body.classList.remove('sidebar-enable');
    }, []);

    // Handle window resize
    useEffect(() => {
        const handleResize = () => {
            if (!isMobile()) {
                document.body.classList.remove('sidebar-enable');
            }
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    return (
        <div id="layout-wrapper">
            <ConnectivityBanner />
            <Header toggleSidebar={toggleSidebar} />

            <Sidebar isOpen={isSidebarOpen} />

            {/* Mobile overlay backdrop */}
            <div className="sidebar-overlay" onClick={closeSidebarMobile}></div>

            <div className="main-content">
                <div className="page-content">
                    <Container fluid>
                        {children}
                    </Container>
                </div>

                <footer className="footer d-none d-md-block">
                    <Container fluid>
                        <div className="row">
                            <div className="col-sm-6">
                                {new Date().getFullYear()} © Prisma SaaS.
                            </div>
                        </div>
                    </Container>
                </footer>
            </div>

            {/* Mobile Bottom Navigation Removed */}
        </div>
    );
};

export default Layout;
