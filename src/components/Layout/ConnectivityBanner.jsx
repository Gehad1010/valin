import React, { useState, useEffect } from 'react';
import { WifiOff, Wifi } from 'lucide-react';

const ConnectivityBanner = () => {
    const [isOnline, setIsOnline] = useState(navigator.onLine);
    const [showReconnected, setShowReconnected] = useState(false);

    useEffect(() => {
        const handleOnline = () => {
            setIsOnline(true);
            // Show "reconnected" message briefly
            setShowReconnected(true);
            setTimeout(() => setShowReconnected(false), 3000);
        };

        const handleOffline = () => {
            setIsOnline(false);
            setShowReconnected(false);
        };

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    // Nothing to show when online and no reconnection message
    if (isOnline && !showReconnected) return null;

    return (
        <div className={`connectivity-banner ${isOnline ? 'online' : 'offline'}`}>
            {isOnline ? (
                <>
                    <Wifi size={16} />
                    <span>تم استعادة الاتصال — جاري المزامنة...</span>
                </>
            ) : (
                <>
                    <WifiOff size={16} />
                    <span>لا يوجد اتصال بالإنترنت — البيانات محفوظة محلياً</span>
                </>
            )}
        </div>
    );
};

export default ConnectivityBanner;
