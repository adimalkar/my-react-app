import { useEffect, useState } from 'react';

function DataComponent() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        let isMounted = true;

        // Make request to your Python backend [cite: 476]
        // IMPORTANT: Change this URL to your deployed API's URL
        fetch('https://api.credisync.online/api/data', controller ? { signal: controller.signal } : undefined)
            .then(res => {
                if (!res.ok) {
                    throw new Error(`HTTP error! status: ${res.status}`);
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
                if (err && err.name === 'AbortError') {
                    return;
                }
                console.error('Error fetching data:', err);
                if (isMounted) {
                    setError(err instanceof Error ? err.message : 'Failed to load data');
                    setLoading(false);
                }
            });

        return () => {
            isMounted = false;
            if (controller) {
                controller.abort();
            }
        };
    }, []);

    if (loading) return <p>Loading data from Python API...</p>;
    if (error) return <p role="alert">Failed to load data: {error}</p>;

    return (
        <div>
            <h3>Data from /api/data:</h3>
            <pre style={{ background: '#eee', padding: '10px' }}>
                {JSON.stringify(data, null, 2)}
            </pre>
        </div>
    );
}

export default DataComponent;