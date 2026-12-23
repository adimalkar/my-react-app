const reportWebVitals = onPerfEntry => {
  if (typeof onPerfEntry === 'function') {
    import('web-vitals')
      .then((vitals) => {
        if (!vitals) {
          return;
        }
        [
          vitals.getCLS,
          vitals.getFID,
          vitals.getFCP,
          vitals.getLCP,
          vitals.getTTFB,
        ].forEach((metricFn) => {
          if (typeof metricFn === 'function') {
            try {
              metricFn(onPerfEntry);
            } catch {
              // Ignore individual metric registration failures so remaining metrics still run
            }
          }
        });
      })
      .catch(() => {});
  }
};

export default reportWebVitals;
