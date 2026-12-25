const originalFetch = globalThis.fetch.bind(globalThis);

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (url.includes('anchorbrowser.io') || url.includes('api.anchorbrowser.io')) {
    throw new Error('Anchor network calls are blocked in ordinary tests.');
  }
  return originalFetch(input, init);
}) as typeof fetch;
