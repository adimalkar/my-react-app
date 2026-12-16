import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DataComponent from './DataComponent';

describe('DataComponent', () => {
  const originalFetch = global.fetch;
  const originalAbortController = global.AbortController;

  afterEach(() => {
    global.fetch = originalFetch;
    global.AbortController = originalAbortController;
    jest.restoreAllMocks();
  });

  test('renders loading state and then fetched JSON data', async () => {
    const mockData = { message: 'hello', count: 42 };
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve(mockData),
      })
    );

    render(<DataComponent />);

    expect(screen.getByText(/Loading data from Python API.../i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Data from \/api\/data:/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/"message": "hello"/)).toBeInTheDocument();
    expect(screen.getByText(/"count": 42/)).toBeInTheDocument();
  });

  test('renders error alert when response status is not ok', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ error: 'Internal Server Error' }),
      })
    );

    render(<DataComponent />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Failed to load data: HTTP error! status: 500/i);
    expect(screen.queryByText(/Data from \/api\/data:/i)).not.toBeInTheDocument();
    consoleErrorSpy.mockRestore();
  });

  test('renders error alert when network request rejects', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch = jest.fn(() => Promise.reject(new Error('Network down')));

    render(<DataComponent />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Failed to load data: Network down/i);
    consoleErrorSpy.mockRestore();
  });

  test('aborts in-flight fetch on unmount without logging an error', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    let capturedSignal;

    global.fetch = jest.fn((_url, options) => {
      capturedSignal = options && options.signal;
      return new Promise((_resolve, reject) => {
        if (capturedSignal) {
          capturedSignal.addEventListener('abort', () => {
            const abortErr = new Error('Aborted');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        }
      });
    });

    const { unmount } = render(<DataComponent />);
    expect(capturedSignal).toBeDefined();
    expect(capturedSignal.aborted).toBe(false);

    unmount();
    expect(capturedSignal.aborted).toBe(true);

    await Promise.resolve();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });

  test('retries fetching data when Retry button is clicked after an error', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch = jest
      .fn()
      .mockRejectedValueOnce(new Error('Temporary outage'))
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ recovered: true }),
      });

    render(<DataComponent />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Temporary outage/);

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText(/Data from \/api\/data:/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/"recovered": true/)).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledTimes(2);
    consoleErrorSpy.mockRestore();
  });

  test('renders error alert if AbortError happens while mounted', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const abortErr = new Error('Request aborted externally');
    abortErr.name = 'AbortError';
    global.fetch = jest.fn(() => Promise.reject(abortErr));

    render(<DataComponent />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Request aborted externally/);
    consoleErrorSpy.mockRestore();
  });

  test('handles string rejections and synchronous fetch throws safely', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch = jest.fn(() => Promise.reject('Upstream timeout'));

    const { unmount } = render(<DataComponent />);
    let alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Upstream timeout/);
    unmount();

    global.fetch = jest.fn(() => {
      throw new Error('Sync fetch error');
    });
    render(<DataComponent />);
    alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Sync fetch error/);
    consoleErrorSpy.mockRestore();
  });

  test('handles missing fetch and missing AbortController gracefully', async () => {
    global.AbortController = undefined;
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ ok: true }),
      })
    );

    const { unmount } = render(<DataComponent />);
    await waitFor(() => {
      expect(screen.getByText(/"ok": true/)).toBeInTheDocument();
    });
    unmount();

    global.fetch = undefined;
    render(<DataComponent />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Fetch API is unavailable/);
  });
});
