import { renderHook } from '@testing-library/react';
import { extractSubdomain, useSubdomain } from './useSubdomain';

describe('extractSubdomain', () => {
  test('returns subdomain for multi-level domains', () => {
    expect(extractSubdomain('client1.yourdomain.com')).toBe('client1');
    expect(extractSubdomain('admin.yourdomain.com')).toBe('admin');
    expect(extractSubdomain('www.yourdomain.com')).toBe('www');
  });

  test('normalizes uppercase hostnames and trailing dots', () => {
    expect(extractSubdomain('ADMIN.YourDomain.COM.')).toBe('admin');
    expect(extractSubdomain('  Client1.yourdomain.com  ')).toBe('client1');
  });

  test('returns dev for bare localhost and subdomain for *.localhost', () => {
    expect(extractSubdomain('localhost')).toBe('dev');
    expect(extractSubdomain('admin.localhost')).toBe('admin');
    expect(extractSubdomain('client1.localhost')).toBe('client1');
  });

  test('does not misclassify domains containing localhost substring', () => {
    expect(extractSubdomain('notlocalhost.com')).toBeNull();
    expect(extractSubdomain('localhosted.io')).toBeNull();
  });

  test('returns null for root domains, IP addresses, and invalid inputs', () => {
    expect(extractSubdomain('yourdomain.com')).toBeNull();
    expect(extractSubdomain('127.0.0.1')).toBeNull();
    expect(extractSubdomain('192.168.1.10')).toBeNull();
    expect(extractSubdomain('::1')).toBeNull();
    expect(extractSubdomain('[::1]')).toBeNull();
    expect(extractSubdomain('[2001:db8::1]:8080')).toBeNull();
    expect(extractSubdomain('')).toBeNull();
    expect(extractSubdomain('   ')).toBeNull();
    expect(extractSubdomain(null)).toBeNull();
    expect(extractSubdomain(undefined)).toBeNull();
  });

  test('strips explicit port suffixes while preserving IP host exclusions', () => {
    expect(extractSubdomain('localhost:3000')).toBe('dev');
    expect(extractSubdomain('admin.localhost:3000')).toBe('admin');
    expect(extractSubdomain('client1.yourdomain.com:8443')).toBe('client1');
    expect(extractSubdomain('127.0.0.1:3000')).toBeNull();
    expect(extractSubdomain('yourdomain.com:3000')).toBeNull();
  });

  test('rejects malformed hostnames with empty DNS labels', () => {
    expect(extractSubdomain('..')).toBeNull();
    expect(extractSubdomain('.admin.yourdomain.com')).toBeNull();
    expect(extractSubdomain('client1..yourdomain.com')).toBeNull();
  });
});

describe('useSubdomain', () => {
  const originalLocation = window.location;

  const setHostname = (hostname) => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, hostname },
    });
  };

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    });
  });

  test('resolves subdomain synchronously on initial render', () => {
    setHostname('admin.yourdomain.com');
    const initialValues = [];

    renderHook(() => {
      const value = useSubdomain();
      initialValues.push(value);
      return value;
    });

    expect(initialValues[0]).toBe('admin');
  });

  test('resolves localhost to dev', () => {
    setHostname('localhost');
    const { result } = renderHook(() => useSubdomain());
    expect(result.current).toBe('dev');
  });

  test('resolves IPv4 loopback to null', () => {
    setHostname('127.0.0.1');
    const { result } = renderHook(() => useSubdomain());
    expect(result.current).toBeNull();
  });

  test('returns null if reading window.location throws', () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    Object.defineProperty(window, 'location', {
      configurable: true,
      get() {
        throw new Error('Access denied');
      },
    });

    const { result } = renderHook(() => useSubdomain());
    expect(result.current).toBeNull();
    expect(consoleErrorSpy).toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });
});
