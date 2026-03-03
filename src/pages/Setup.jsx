import React, { useState } from 'react';
import { Container, Card, Form, Button, Alert, ProgressBar } from 'react-bootstrap';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { useNavigate } from 'react-router-dom';

const Setup = () => {
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState('');
    const [error, setError] = useState('');
    const navigate = useNavigate();

    // Helper to timeout promises if they hang
    const withTimeout = (promise, stepName, ms = 10000) => {
        return Promise.race([
            promise,
            new Promise((_, reject) =>
                setTimeout(() => reject(new Error(`${stepName} timed out (Network/Firewall issue?)`)), ms)
            )
        ]);
    };

    const handleSetup = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setStatus('Starting setup...');

        const formData = new FormData(e.target);
        const email = formData.get('email');
        const password = formData.get('password');
        const companyName = formData.get('companyName');

        try {
            // 1. Authenticate
            let user;
            setStatus('1/5 Authenticating User...');
            try {
                const userCredential = await withTimeout(
                    createUserWithEmailAndPassword(auth, email, password),
                    "Authentication"
                );
                user = userCredential.user;
            } catch (authError) {
                if (authError.code === 'auth/email-already-in-use') {
                    setStatus('User exists, Logging in...');
                    const userCredential = await withTimeout(
                        signInWithEmailAndPassword(auth, email, password),
                        "Login"
                    );
                    user = userCredential.user;
                } else {
                    throw authError;
                }
            }

            // 2. Create Company
            setStatus('2/5 Creating Company (Firestore Write)...');
            // Check if db is reachable/initialized
            if (!db) throw new Error("Firestore instance not initialized");

            const companyRef = await withTimeout(
                addDoc(collection(db, 'companies'), {
                    name: companyName,
                    status: 'active',
                    createdAt: serverTimestamp()
                }),
                "Creating Company"
            );
            const companyId = companyRef.id;

            // 3. Create Main Branch
            setStatus('3/5 Creating Branch...');
            const branchRef = await withTimeout(
                addDoc(collection(db, 'branches'), {
                    companyId,
                    name: 'Main Branch',
                    createdAt: serverTimestamp()
                }),
                "Creating Branch"
            );
            const branchId = branchRef.id;

            // 4. Create User Profile
            setStatus('4/5 Creating Admin Profile...');
            await withTimeout(
                setDoc(doc(db, 'users', user.uid), {
                    email,
                    name: 'Super Admin',
                    role: 'super_admin',
                    companyId,
                    branchId,
                    createdAt: serverTimestamp()
                }),
                "Creating User Profile"
            );

            // 5. Seed Products
            setStatus('5/5 Seeding Products...');
            const products = [
                { name: 'RayBan Original Frame', price: 1500, stock: 10 },
                { name: 'Crizal Lenses', price: 800, stock: 50 },
                { name: 'Blue Cut Lenses', price: 600, stock: 50 },
            ];

            for (const p of products) {
                await withTimeout(
                    addDoc(collection(db, 'products'), {
                        ...p,
                        companyId,
                        branchId,
                        createdAt: serverTimestamp()
                    }),
                    "Seeding Product"
                );
            }

            setStatus('Done!');
            alert('Setup Complete! Redirecting...');
            navigate('/dashboard');

        } catch (err) {
            console.error("Setup Error:", err);
            setError(`Error: ${err.message}. Please check Console (F12) for details.`);
        }
        setLoading(false);
    };

    return (
        <Container className="mt-5">
            <Card>
                <Card.Header>
                    <h4>System Setup (Init)</h4>
                </Card.Header>
                <Card.Body>
                    {error && <Alert variant="danger">{error}</Alert>}

                    <Form onSubmit={handleSetup}>
                        <Form.Group className="mb-3">
                            <Form.Label>Company Name</Form.Label>
                            <Form.Control name="companyName" defaultValue="Prisma Optics" required />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label>Admin Email</Form.Label>
                            <Form.Control name="email" type="email" required placeholder="admin@example.com" />
                        </Form.Group>
                        <Form.Group className="mb-3">
                            <Form.Label>Password</Form.Label>
                            <Form.Control name="password" type="password" required minLength="6" />
                        </Form.Group>

                        {loading && (
                            <div className="mb-3">
                                <Form.Text className="text-muted mb-1 d-block">{status}</Form.Text>
                                <ProgressBar animated now={100} />
                            </div>
                        )}

                        <Button type="submit" disabled={loading} className="w-100">
                            {loading ? 'Processing...' : 'Start Setup'}
                        </Button>
                    </Form>
                </Card.Body>
            </Card>
        </Container>
    );
};

export default Setup;
