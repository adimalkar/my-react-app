import { useState, useEffect } from 'react';

const IPV4_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;

export const extractSubdomain = (hostname) => {
    if (!hostname || typeof hostname !== 'string') {
        return null;
    }

    const normalized = hostname.trim().toLowerCase().replace(/\.$/, '');
    if (!normalized) {
        return null;
    }

    // Treat IPv4 and IPv6 hostnames as root hosts rather than subdomains
    if (IPV4_REGEX.test(normalized) || normalized.includes(':')) {
        return null;
    }

    if (normalized === 'localhost') {
        return 'dev';
    }

    const parts = normalized.split('.').filter(Boolean);

    // Support local subdomains like admin.localhost or client1.localhost
    if (parts.length === 2 && parts[1] === 'localhost') {
        return parts[0];
    }

    // For client1.yourdomain.com -> 'client1' [cite: 432]
    if (parts.length > 2) {
        return parts[0];
    }

    // Root domain [cite: 441]
    return null;
};

const getWindowSubdomain = () => {
    try {
        if (typeof window === 'undefined' || !window.location) {
            return null;
        }
        return extractSubdomain(window.location.hostname);
    } catch (err) {
        console.error('Error extracting subdomain:', err);
        return null;
    }
};

export const useSubdomain = () => {
    const [subdomain, setSubdomain] = useState(getWindowSubdomain);

    useEffect(() => {
        setSubdomain(getWindowSubdomain());
    }, []);

    return subdomain;
};