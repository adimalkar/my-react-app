import { render, screen, waitFor } from '@testing-library/react';
import DataComponent from './DataComponent';

describe('DataComponent', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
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
});
