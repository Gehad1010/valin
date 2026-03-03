import React, { createContext, useContext, useState, useEffect } from 'react';
import {
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { DEFAULT_ROLES } from '../constants/permissions';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const [currentUser, setCurrentUser] = useState(null);
    const [userProfile, setUserProfile] = useState(null); // Contains role, companyId, branchId
    const [companyData, setCompanyData] = useState(null); // Contains logo, subscription, etc.
    const [loading, setLoading] = useState(true);

    // Mock Login Function for MVP/Dev without backend setup
    const mockLogin = async (email, password) => {
        return new Promise((resolve) => {
            setTimeout(() => {
                const mockUser = {
                    uid: 'mock-user-123',
                    email,
                    role: email.includes('admin') ? 'super_admin' : 'branch_staff',
                    companyId: 'company-a',
                    branchId: 'branch-1',
                    name: 'Demo User'
                };
                setCurrentUser(mockUser);
                setUserProfile(mockUser);
                resolve(mockUser);
            }, 500);
        });
    };

    const login = async (email, password) => {
        if (email.startsWith("mock")) {
            return mockLogin(email, password);
        }
        return signInWithEmailAndPassword(auth, email, password);
    };

    const logout = () => {
        setCurrentUser(null);
        setUserProfile(null);
        return signOut(auth);
    };

    // Effect to fetch User Profile
    useEffect(() => {
        let profileUnsubscribe = null;

        const authUnsubscribe = onAuthStateChanged(auth, async (user) => {
            setCurrentUser(user);

            if (profileUnsubscribe) {
                profileUnsubscribe();
                profileUnsubscribe = null;
            }

            if (user) {
                try {
                    // Safety timeout
                    const safetyTimeout = setTimeout(() => {
                        console.warn("Profile fetch timed out, unblocking UI.");
                        setLoading(false);
                    }, 4000);

                    profileUnsubscribe = onSnapshot(doc(db, "users", user.uid), (docSnapshot) => {
                        clearTimeout(safetyTimeout);
                        if (docSnapshot.exists()) {
                            setUserProfile({ id: docSnapshot.id, ...docSnapshot.data() });
                        } else {
                            setUserProfile(null);
                        }
                        // Don't set loading false here yet, wait for company data if possible, 
                        // but strictly speaking we can let UI load. 
                        // Let's keep loading false here for backward compatibility.
                        setLoading(false);
                    }, (error) => {
                        clearTimeout(safetyTimeout);
                        console.error("Profile Error:", error);
                        setLoading(false);
                    });
                } catch (err) {
                    console.error("Error setting up profile listener", err);
                    setLoading(false);
                }
            } else {
                setUserProfile(null);
                setCompanyData(null);
                setLoading(false);
            }
        });

        return () => {
            authUnsubscribe();
            if (profileUnsubscribe) profileUnsubscribe();
        };
    }, []);

    // Effect to fetch Company Data
    useEffect(() => {
        let companyUnsubscribe = null;

        if (userProfile?.companyId) {
            try {
                companyUnsubscribe = onSnapshot(doc(db, "companies", userProfile.companyId), (docSnapshot) => {
                    if (docSnapshot.exists()) {
                        setCompanyData({ id: docSnapshot.id, ...docSnapshot.data() });
                    } else {
                        setCompanyData(null);
                    }
                }, (error) => {
                    console.error("Company Data Error:", error);
                });
            } catch (err) {
                console.error("Error setting up company listener", err);
            }
        } else {
            setCompanyData(null);
        }

        return () => {
            if (companyUnsubscribe) companyUnsubscribe();
        };
    }, [userProfile?.companyId]);

    const hasPermission = (permission) => {
        if (!userProfile) return false;
        if (userProfile.role === 'super_admin' || userProfile.role === 'admin') return true;

        // If they have a custom permissions array AND it includes the permission, grant access.
        if (userProfile.permissions && Array.isArray(userProfile.permissions) && userProfile.permissions.includes(permission)) {
            return true;
        }

        // Fallback: Check if their base system role has the permission by default (crucial for legacy 'clinic' or 'sales' users who don't have custom arrays built yet)
        const defaultPerms = DEFAULT_ROLES[userProfile.role];
        return defaultPerms ? defaultPerms.includes(permission) : false;
    };

    const value = {
        currentUser,
        userProfile,
        companyData, // Exported
        login,
        logout,
        loading,
        hasPermission
    };

    return (
        <AuthContext.Provider value={value}>
            {loading ? (
                <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div className="spinner-border text-primary" role="status">
                        <span className="visually-hidden">Loading...</span>
                    </div>
                </div>
            ) : (
                children
            )}
        </AuthContext.Provider>
    );
};
