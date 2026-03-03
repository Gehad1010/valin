import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Spinner } from 'react-bootstrap';

const ProtectedRoute = ({ children, allowedRoles, requiredPermission }) => {
    const { currentUser, userProfile, loading, hasPermission } = useAuth();
    const location = useLocation();

    if (loading) {
        return <div className="text-center mt-5"><Spinner animation="border" variant="primary" /></div>;
    }

    if (!currentUser) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    // Role Check (Legacy/Backup)
    if (allowedRoles && userProfile && !allowedRoles.includes(userProfile.role)) {
        return <div className="text-center mt-5"><h3>ليس لديك صلاحية للوصول لهذه الصفحة</h3></div>;
    }

    // Permission Check (Granular)
    if (requiredPermission && hasPermission && !hasPermission(requiredPermission)) {
        return <div className="text-center mt-5">
            <h3>ليس لديك صلاحية للوصول لهذه الصفحة</h3>
            <p className="text-muted">Missing Permission: {requiredPermission}</p>
        </div>;
    }

    return children;
};

export default ProtectedRoute;
