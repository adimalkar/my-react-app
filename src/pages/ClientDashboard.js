import React from 'react';

// This component receives the client's ID from the subdomain [cite: 465]
function ClientDashboard({ clientId }) {
    const resolvedClientId =
        typeof clientId === 'string' && clientId.trim() ? clientId.trim() : 'unknown';

    return (
        <div style={{ padding: '20px', background: '#c8e6c9' }}>
            <h1>Client Dashboard ({resolvedClientId}.yourdomain.com)</h1>
            <p>Showing data for <strong>{resolvedClientId}</strong>.</p>
        </div>
    );
}
export default ClientDashboard;