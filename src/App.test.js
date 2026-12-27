import { render, screen, waitFor } from '@testing-library/react';
import App from './App';

describe('App subdomain routing', () => {
  const originalLocation = window.location;
  const originalFetch = global.fetch;

  const setHostname = (hostname) => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, hostname },
    });
  };

  beforeEach(() => {
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ status: 'ok' }),
      })
    );
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    });
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('renders MainApp on localhost', async () => {
    setHostname('localhost');
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /Welcome to the Main Site/i })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Data from \/api\/data:/i)).toBeInTheDocument();
    });
  });

  test('renders MainApp on root domain and www subdomain', async () => {
    setHostname('yourdomain.com');
    const { unmount } = render(<App />);
    expect(
      screen.getByRole('heading', { name: /Welcome to the Main Site/i })
    ).toBeInTheDocument();
    unmount();

    setHostname('www.yourdomain.com');
    render(<App />);
    expect(
      screen.getByRole('heading', { name: /Welcome to the Main Site/i })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Data from \/api\/data:/i)).toBeInTheDocument();
    });
  });

  test('renders AdminPanel on admin subdomain without triggering MainApp fetch', () => {
    setHostname('admin.yourdomain.com');
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /Admin Panel/i })
    ).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('renders ClientDashboard for app subdomain', () => {
    setHostname('app.yourdomain.com');
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /Client Dashboard \(app\.yourdomain\.com\)/i })
    ).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('renders ClientDashboard for dynamic client subdomain', () => {
    setHostname('acme.yourdomain.com');
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /Client Dashboard \(acme\.yourdomain\.com\)/i })
    ).toBeInTheDocument();
    expect(screen.getByText('acme')).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('renders MainApp for dev subdomain and IPv4 hosts', async () => {
    setHostname('dev.yourdomain.com');
    const { unmount } = render(<App />);
    expect(
      screen.getByRole('heading', { name: /Welcome to the Main Site/i })
    ).toBeInTheDocument();
    unmount();

    setHostname('127.0.0.1');
    render(<App />);
    expect(
      screen.getByRole('heading', { name: /Welcome to the Main Site/i })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Data from \/api\/data:/i)).toBeInTheDocument();
    });
  });
});
