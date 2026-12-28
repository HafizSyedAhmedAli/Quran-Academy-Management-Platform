// Test helper: a scripted stand-in for `fetch`, used to simulate Google and Meta responses.
export type RecordedCall = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: BodyInit | null | undefined;
};

export function fakeFetch(...responders: Array<() => Response | Promise<Response>>) {
  const calls: RecordedCall[] = [];
  const queue = [...responders];
  const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: Object.fromEntries(Object.entries((init?.headers ?? {}) as Record<string, string>)),
      body: init?.body,
    });
    const next = queue.shift();
    if (!next) throw new Error(`Unexpected request to ${String(input)}`);
    return next();
  }) as typeof fetch;
  return { fetch: fn, calls };
}

export const jsonResponse = (status: number, body: unknown) => () =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const networkFailure = () => () => {
  throw new TypeError('fetch failed');
};
