import { act, renderHook } from '@testing-library/react';
import useDebounce from './useDebounce';

describe('useDebounce', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('returns initial value immediately', () => {
    const { result } = renderHook(() => useDebounce('hello', 500));
    expect(result.current).toBe('hello');
  });

  test('delays updating value until specified delay passes', () => {
    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      { initialProps: { value: 'a', delay: 300 } }
    );

    rerender({ value: 'ab', delay: 300 });
    expect(result.current).toBe('a');

    act(() => {
      jest.advanceTimersByTime(299);
    });
    expect(result.current).toBe('a');

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current).toBe('ab');
  });

  test('resets timer when value changes rapidly within delay', () => {
    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      { initialProps: { value: 'a', delay: 200 } }
    );

    rerender({ value: 'ab', delay: 200 });
    act(() => {
      jest.advanceTimersByTime(150);
    });

    rerender({ value: 'abc', delay: 200 });
    act(() => {
      jest.advanceTimersByTime(150);
    });
    expect(result.current).toBe('a');

    act(() => {
      jest.advanceTimersByTime(50);
    });
    expect(result.current).toBe('abc');
  });

  test('clamps negative or NaN delays to 0ms', () => {
    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      { initialProps: { value: 'init', delay: -100 } }
    );

    rerender({ value: 'updated', delay: Number.NaN });
    act(() => {
      jest.advanceTimersByTime(0);
    });
    expect(result.current).toBe('updated');
  });

  test('supports function values without invoking them as state updaters', () => {
    const fn1 = jest.fn(() => 'first');
    const fn2 = jest.fn(() => 'second');

    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      { initialProps: { value: fn1, delay: 100 } }
    );

    expect(result.current).toBe(fn1);
    expect(fn1).not.toHaveBeenCalled();

    rerender({ value: fn2, delay: 100 });
    act(() => {
      jest.advanceTimersByTime(100);
    });

    expect(result.current).toBe(fn2);
    expect(fn2).not.toHaveBeenCalled();
  });

  test('clears pending timeout on unmount', () => {
    const clearTimeoutSpy = jest.spyOn(global, 'clearTimeout');
    const { unmount } = renderHook(() => useDebounce('test', 500));

    unmount();
    expect(clearTimeoutSpy).toHaveBeenCalled();
    clearTimeoutSpy.mockRestore();
  });

  test('clamps delays larger than 32-bit setTimeout maximum', () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    renderHook(() => useDebounce('test', Number.MAX_SAFE_INTEGER));

    expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), 2147483647);
    setTimeoutSpy.mockRestore();
  });

  test('clamps Infinity to max timeout and non-numeric or -Infinity delays to 0ms', () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const { rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      { initialProps: { value: 'a', delay: Number.POSITIVE_INFINITY } }
    );
    expect(setTimeoutSpy).toHaveBeenLastCalledWith(expect.any(Function), 2147483647);

    rerender({ value: 'b', delay: Number.NEGATIVE_INFINITY });
    expect(setTimeoutSpy).toHaveBeenLastCalledWith(expect.any(Function), 0);

    rerender({ value: 'c', delay: '300' });
    expect(setTimeoutSpy).toHaveBeenLastCalledWith(expect.any(Function), 0);

    setTimeoutSpy.mockRestore();
  });

  test('normalizes negative zero delay to positive zero', () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    renderHook(() => useDebounce('value', -0));

    expect(setTimeoutSpy).toHaveBeenLastCalledWith(expect.any(Function), 0);
    setTimeoutSpy.mockRestore();
  });
});
