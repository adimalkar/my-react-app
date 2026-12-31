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

  test('validates port range boundaries', () => {
    expect(extractSubdomain('client1.yourdomain.com:1')).toBe('client1');
    expect(extractSubdomain('client1.yourdomain.com:65535')).toBe('client1');
    expect(extractSubdomain('client1.yourdomain.com:0')).toBeNull();
    expect(extractSubdomain('client1.yourdomain.com:65536')).toBeNull();
    expect(extractSubdomain('client1.yourdomain.com:99999')).toBeNull();
  });

  test('rejects invalid DNS labels and overlong hostnames', () => {
    expect(extractSubdomain('-invalid.yourdomain.com')).toBeNull();
    expect(extractSubdomain('invalid-.yourdomain.com')).toBeNull();
    expect(extractSubdomain('bad label.yourdomain.com')).toBeNull();
    expect(extractSubdomain('<script>.yourdomain.com')).toBeNull();
    expect(extractSubdomain(`${'a'.repeat(64)}.yourdomain.com`)).toBeNull();
    expect(extractSubdomain(`${'a'.repeat(63)}.${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(63)}.com`)).toBeNull();
    expect(extractSubdomain('my-client-1.yourdomain.com')).toBe('my-client-1');
    expect(extractSubdomain('a.yourdomain.com')).toBe('a');
    expect(extractSubdomain('xn--nxasmq6b.yourdomain.com')).toBe('xn--nxasmq6b');
  });

  test('rejects hosts with all-numeric TLDs or malformed IP-like labels', () => {
    expect(extractSubdomain('1234.5678.9012.3456')).toBeNull();
    expect(extractSubdomain('1.2.3.4.5')).toBeNull();
    expect(extractSubdomain('client1.123')).toBeNull();
    expect(extractSubdomain('client1.yourdomain.123')).toBeNull();
    expect(extractSubdomain('client1.yourdomain.xn--p1ai')).toBe('client1');
  });

  test('rejects hexadecimal IPv4 notations and hex-numeric TLDs', () => {
    expect(extractSubdomain('0x7f.0x0.0x0.0x1')).toBeNull();
    expect(extractSubdomain('0x7f.0x0.0x0.0x1:8080')).toBeNull();
    expect(extractSubdomain('127.0.0.0x1')).toBeNull();
    expect(extractSubdomain('127.0.0x1')).toBeNull();
    expect(extractSubdomain('0X7F.0X0.0X0.0X1')).toBeNull();
    expect(extractSubdomain('client1.yourdomain.0x1')).toBeNull();
    expect(extractSubdomain('client1.yourdomain.0x')).toBeNull();
    expect(extractSubdomain('0x1.yourdomain.com')).toBe('0x1');
    expect(extractSubdomain('client1.yourdomain.0xzz')).toBe('client1');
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
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    consoleErrorSpy.mockRestore();
  });

  test('returns null when window.location is unavailable', () => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: undefined,
    });

    const { result } = renderHook(() => useSubdomain());
    expect(result.current).toBeNull();
  });
});
