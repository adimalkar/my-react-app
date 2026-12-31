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

    expect(screen.getByRole('status')).toHaveTextContent(/Loading data from Python API.../i);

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

  test('avoids duplicated fallback message for empty or non-Error rejections and supports plain message objects', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch = jest.fn(() => Promise.reject(new Error('   ')));

    const { unmount } = render(<DataComponent />);
    let alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Failed to load data: Unknown error/i);
    expect(alert).not.toHaveTextContent(/Failed to load data: Failed to load data/i);
    unmount();

    global.fetch = jest.fn(() => Promise.reject({ message: '  Cross-realm error  ' }));
    render(<DataComponent />);
    alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Failed to load data: Cross-realm error/i);
    consoleErrorSpy.mockRestore();
  });

  test('handles 204 No Content and missing json parser safely', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        status: 204,
      })
    );

    const { unmount } = render(<DataComponent />);
    await waitFor(() => {
      expect(screen.getByText(/Data from \/api\/data:/i)).toBeInTheDocument();
    });
    expect(screen.getByText('null')).toBeInTheDocument();
    unmount();

    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
      })
    );
    render(<DataComponent />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Invalid response: missing json parser/i);
    consoleErrorSpy.mockRestore();
  });

  test('suppresses console error for late non-AbortError rejection after unmount', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    let rejectFetch;
    global.fetch = jest.fn(
      () =>
        new Promise((_resolve, reject) => {
          rejectFetch = reject;
        })
    );

    const { unmount } = render(<DataComponent />);
    unmount();

    rejectFetch(new Error('Late network error'));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(consoleErrorSpy).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });

  test('renders unserializable and undefined payloads without crashing', async () => {
    const circular = { name: 'node' };
    circular.self = circular;
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(circular),
      })
    );

    const { unmount } = render(<DataComponent />);
    await waitFor(() => {
      expect(screen.getByText(/Data from \/api\/data:/i)).toBeInTheDocument();
    });
    expect(screen.getByText('[object Object]')).toBeInTheDocument();
    unmount();

    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(undefined),
      })
    );
    render(<DataComponent />);
    await waitFor(() => {
      expect(screen.getByText(/Data from \/api\/data:/i)).toBeInTheDocument();
    });
    expect(screen.getByText('No data')).toBeInTheDocument();
  });

  test('renders fallback message for circular null-prototype and throwing toString payloads', async () => {
    const nullProtoCircular = Object.create(null);
    nullProtoCircular.self = nullProtoCircular;
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(nullProtoCircular),
      })
    );

    const { unmount } = render(<DataComponent />);
    await waitFor(() => {
      expect(screen.getByText(/Data from \/api\/data:/i)).toBeInTheDocument();
    });
    expect(screen.getByText('Unserializable data')).toBeInTheDocument();
    unmount();

    const hostilePayload = {
      toJSON() {
        throw new Error('JSON failed');
      },
      toString() {
        throw new Error('String coercion failed');
      },
    };
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(hostilePayload),
      })
    );
    render(<DataComponent />);
    await waitFor(() => {
      expect(screen.getByText(/Data from \/api\/data:/i)).toBeInTheDocument();
    });
    expect(screen.getByText('Unserializable data')).toBeInTheDocument();
  });

  test('does not invoke res.json when fetch resolves after unmount', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const jsonMock = jest.fn(() => Promise.resolve({ ignored: true }));
    let resolveFetch;
    global.fetch = jest.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        })
    );

    const { unmount } = render(<DataComponent />);
    unmount();

    resolveFetch({
      ok: true,
      status: 200,
      json: jsonMock,
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(jsonMock).not.toHaveBeenCalled();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });

  test('reports unknown status when missing or null and preserves status 0', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch = jest.fn(() => Promise.resolve({ ok: false }));

    const { unmount } = render(<DataComponent />);
    let alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Failed to load data: HTTP error! status: unknown/i);
    unmount();

    global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: null }));
    const { unmount: unmountNull } = render(<DataComponent />);
    alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Failed to load data: HTTP error! status: unknown/i);
    unmountNull();

    global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 0 }));
    render(<DataComponent />);
    alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Failed to load data: HTTP error! status: 0/i);
    consoleErrorSpy.mockRestore();
  });

  test('falls back to Unknown error when rejected error message getter throws', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const hostileError = {};
    Object.defineProperty(hostileError, 'message', {
      get() {
        throw new Error('getter exploded');
      },
    });
    global.fetch = jest.fn(() => Promise.reject(hostileError));

    render(<DataComponent />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Failed to load data: Unknown error/i);
    consoleErrorSpy.mockRestore();
  });

  test('renders No data when JSON.stringify returns undefined for a non-undefined payload', async () => {
    const toUndefined = {
      toJSON() {
        return undefined;
      },
    };
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(toUndefined),
      })
    );

    render(<DataComponent />);
    await waitFor(() => {
      expect(screen.getByText(/Data from \/api\/data:/i)).toBeInTheDocument();
    });
    expect(screen.getByText('No data')).toBeInTheDocument();
  });

  test('renders without AbortController when global AbortController is null or non-callable', async () => {
    global.AbortController = null;
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ noAbort: true }),
      })
    );

    const { unmount } = render(<DataComponent />);
    await waitFor(() => {
      expect(screen.getByText(/"noAbort": true/)).toBeInTheDocument();
    });
    expect(global.fetch).toHaveBeenCalledWith(expect.any(String), undefined);
    unmount();

    global.AbortController = {};
    render(<DataComponent />);
    await waitFor(() => {
      expect(screen.getByText(/"noAbort": true/)).toBeInTheDocument();
    });
    expect(global.fetch).toHaveBeenLastCalledWith(expect.any(String), undefined);
  });

  test('renders data section heading at level 2 for valid hierarchy under MainApp h1', async () => {
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ ok: true }),
      })
    );

    render(<DataComponent />);
    const heading = await screen.findByRole('heading', { level: 2, name: /Data from \/api\/data:/i });
    expect(heading).toBeInTheDocument();
  });
});
