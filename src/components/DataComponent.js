import { useCallback, useEffect, useState } from 'react';

const API_URL = 'https://api.credisync.online/api/data';

const getErrorMessage = (err) => {
    try {
        if (err && typeof err.message === 'string' && err.message.trim()) {
            return err.message.trim();
        }
    } catch {
        // Ignore throwing message getters and fall back below
    }
    if (typeof err === 'string' && err.trim()) {
        return err.trim();
    }
    return 'Unknown error';
};

const formatData = (value) => {
    if (value === undefined) {
        return 'No data';
    }
    try {
        const serialized = JSON.stringify(value, null, 2);
        return serialized === undefined ? 'No data' : serialized;
    } catch {
        try {
            return String(value);
        } catch {
            return 'Unserializable data';
        }
    }
};

function DataComponent() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [requestId, setRequestId] = useState(0);

    const handleRetry = useCallback(() => {
        setLoading(true);
        setError(null);
        setRequestId((id) => id + 1);
    }, []);

    useEffect(() => {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        let isMounted = true;

        if (typeof fetch !== 'function') {
            setError('Fetch API is unavailable');
            setLoading(false);
            return undefined;
        }

        let fetchPromise;
        try {
            // Make request to your Python backend [cite: 476]
            // IMPORTANT: Change this URL to your deployed API's URL
            fetchPromise = fetch(API_URL, controller ? { signal: controller.signal } : undefined);
        } catch (err) {
            console.error('Error fetching data:', err);
            setError(getErrorMessage(err));
            setLoading(false);
            return undefined;
        }

        Promise.resolve(fetchPromise)
            .then(res => {
                if (!isMounted) {
                    return null;
                }
                if (!res || !res.ok) {
                    const status = res && res.status != null ? res.status : 'unknown';
                    throw new Error(`HTTP error! status: ${status}`);
                }
                if (res.status === 204 || res.status === 205) {
                    return null;
                }
                if (typeof res.json !== 'function') {
                    throw new Error('Invalid response: missing json parser');
                }
                return res.json();
            })
            .then(fetchedData => {
                if (isMounted) {
                    setData(fetchedData);
                    setError(null);
                    setLoading(false);
                }
            })
            .catch(err => {
                if (!isMounted) {
                    return;
                }
                console.error('Error fetching data:', err);
                setError(getErrorMessage(err));
                setLoading(false);
            });

        return () => {
            isMounted = false;
            if (controller) {
                controller.abort();
            }
        };
    }, [requestId]);

    if (loading) return <p role="status" aria-live="polite">Loading data from Python API...</p>;
    if (error) {
        return (
            <div role="alert">
                <p>Failed to load data: {error}</p>
                <button type="button" onClick={handleRetry}>
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div>
            <h3>Data from /api/data:</h3>
            <pre style={{ background: '#eee', padding: '10px' }}>
                {formatData(data)}
            </pre>
        </div>
    );
}

export default DataComponent;