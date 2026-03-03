import { initializeApp, getApps, getApp, deleteApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail, setPersistence, inMemoryPersistence } from "firebase/auth";
import { firebaseConfig } from "../lib/firebase";

// Constants for secondary app
const SECONDARY_APP_NAME = "SecondaryApp_UserCreation";

/**
 * Creates a new user in Firebase Auth using a temporary secondary app instance.
 * This prevents the current admin from being logged out.
 * 
 * @param {string} email 
 * @param {string} password 
 * @returns {Promise<{success: boolean, uid?: string, error?: string}>}
 */
export const createAuthUser = async (email, password) => {
    let secondaryApp;
    try {
        // Initialize secondary app
        secondaryApp = initializeApp(firebaseConfig, SECONDARY_APP_NAME);
        const secondaryAuth = getAuth(secondaryApp);

        // Ensure no local session caching collision
        await setPersistence(secondaryAuth, inMemoryPersistence);

        // Create user
        const userCredential = await createUserWithEmailAndPassword(secondaryAuth, email, password);
        const uid = userCredential.user.uid;

        // Sign out immediately to avoid any session mixing
        await signOut(secondaryAuth);

        return { success: true, uid };

    } catch (error) {
        console.error("Secondary Auth Error:", error);
        return { success: false, error: error.message };
    } finally {
        // Clean up the secondary app instance
        if (secondaryApp) {
            await deleteApp(secondaryApp);
        }
    }
};

/**
 * Sends a password reset email to the specified user.
 * Can be used by Admin to help a user reset their password.
 * 
 * @param {string} email 
 */
export const sendAuthPasswordReset = async (email) => {
    let secondaryApp;
    try {
        // Recycle secondary app logic just to be safe, though this can be done via main auth
        // actually reset email doesn't require auth state, but using clean instance is safer
        secondaryApp = initializeApp(firebaseConfig, SECONDARY_APP_NAME);
        const secondaryAuth = getAuth(secondaryApp);

        await sendPasswordResetEmail(secondaryAuth, email);
        return true;
    } catch (error) {
        throw error;
    } finally {
        if (secondaryApp) {
            await deleteApp(secondaryApp);
        }
    }
};
