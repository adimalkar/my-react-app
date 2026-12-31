import { useState } from 'react';

const IPV4_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;
const PORT_SUFFIX_REGEX = /^([^:]+):(\d+)$/;
const DNS_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const NUMERIC_LABEL_REGEX = /^(?:\d+|0x[0-9a-f]*)$/;
const MAX_HOSTNAME_LENGTH = 253;
const MAX_PORT = 65535;

export const extractSubdomain = (hostname) => {
    if (!hostname || typeof hostname !== 'string') {
        return null;
    }

    let normalized = hostname.trim().toLowerCase();
    if (!normalized) {
        return null;
    }

    // Treat bracketed IPv6 hosts (e.g. [::1] or [::1]:3000) as root hosts
    if (normalized.startsWith('[')) {
        return null;
    }

    // Strip a single :port suffix if present; unbracketed IPv6 has multiple colons
    const portMatch = normalized.match(PORT_SUFFIX_REGEX);
    if (portMatch) {
        const port = Number(portMatch[2]);
        if (!Number.isInteger(port) || port < 1 || port > MAX_PORT) {
            return null;
        }
        normalized = portMatch[1];
    }

    normalized = normalized.replace(/\.$/, '');
    if (!normalized || normalized.length > MAX_HOSTNAME_LENGTH) {
        return null;
    }

    // Treat IPv4 and IPv6 hostnames as root hosts rather than subdomains
    if (IPV4_REGEX.test(normalized) || normalized.includes(':')) {
        return null;
    }

    if (normalized === 'localhost') {
        return 'dev';
    }

    const parts = normalized.split('.');

    // Reject malformed hostnames containing empty or invalid DNS labels (RFC 1123)
    if (parts.some((part) => !DNS_LABEL_REGEX.test(part))) {
        return null;
    }

    // Reject all-numeric and hex-numeric TLDs (e.g. malformed or IPv4-like hostnames)
    if (NUMERIC_LABEL_REGEX.test(parts[parts.length - 1])) {
        return null;
    }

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
    const [subdomain] = useState(getWindowSubdomain);

    return subdomain;
};