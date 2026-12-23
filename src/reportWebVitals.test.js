import reportWebVitals from './reportWebVitals';

const mockMetrics = {
  getCLS: jest.fn(),
  getFID: jest.fn(),
  getFCP: jest.fn(),
  getLCP: jest.fn(),
  getTTFB: jest.fn(),
};

jest.mock('web-vitals', () => mockMetrics);

describe('reportWebVitals', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('does nothing when callback is omitted or not a function', async () => {
    reportWebVitals();
    reportWebVitals(null);
    reportWebVitals('not-a-function');

    await Promise.resolve();

    Object.values(mockMetrics).forEach((fn) => {
      expect(fn).not.toHaveBeenCalled();
    });
  });

  test('registers all web-vitals metrics when passed a callback function', async () => {
    const onPerfEntry = jest.fn();
    reportWebVitals(onPerfEntry);

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(mockMetrics.getCLS).toHaveBeenCalledWith(onPerfEntry);
    expect(mockMetrics.getFID).toHaveBeenCalledWith(onPerfEntry);
    expect(mockMetrics.getFCP).toHaveBeenCalledWith(onPerfEntry);
    expect(mockMetrics.getLCP).toHaveBeenCalledWith(onPerfEntry);
    expect(mockMetrics.getTTFB).toHaveBeenCalledWith(onPerfEntry);
  });

  test('registers available metrics even when some web-vitals exports are missing', async () => {
    const originalGetFID = mockMetrics.getFID;
    mockMetrics.getFID = undefined;
    const onPerfEntry = jest.fn();

    try {
      reportWebVitals(onPerfEntry);
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(mockMetrics.getCLS).toHaveBeenCalledWith(onPerfEntry);
      expect(mockMetrics.getFCP).toHaveBeenCalledWith(onPerfEntry);
      expect(mockMetrics.getLCP).toHaveBeenCalledWith(onPerfEntry);
      expect(mockMetrics.getTTFB).toHaveBeenCalledWith(onPerfEntry);
    } finally {
      mockMetrics.getFID = originalGetFID;
    }
  });

  test('continues registering remaining metrics when one metric collector throws', async () => {
    mockMetrics.getCLS.mockImplementationOnce(() => {
      throw new Error('PerformanceObserver unsupported');
    });
    const onPerfEntry = jest.fn();

    reportWebVitals(onPerfEntry);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(mockMetrics.getCLS).toHaveBeenCalledWith(onPerfEntry);
    expect(mockMetrics.getFID).toHaveBeenCalledWith(onPerfEntry);
    expect(mockMetrics.getFCP).toHaveBeenCalledWith(onPerfEntry);
    expect(mockMetrics.getLCP).toHaveBeenCalledWith(onPerfEntry);
    expect(mockMetrics.getTTFB).toHaveBeenCalledWith(onPerfEntry);
  });
});
