import http from 'node:http';

// A stand-in for the Google and Meta endpoints used by the Phase 6 browser tests.
const PORT = 4010;
const events = new Map<string, Record<string, unknown>>();
let messageCounter = 0;

function readBody(req: http.IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function send(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const path = new URL(req.url ?? '/', `http://localhost:${PORT}`).pathname;
  const body = await readBody(req);

  if (path === '/__health') return send(res, 200, { ok: true });

  // Google OAuth token endpoint (refresh token exchange)
  if (req.method === 'POST' && path === '/token') {
    return send(res, 200, {
      access_token: 'fake-access-token',
      expires_in: 3600,
      token_type: 'Bearer',
    });
  }

  // Google Calendar: create event with a Meet conference
  if (req.method === 'POST' && path === '/calendar/v3/calendars/primary/events') {
    const event = JSON.parse(body.toString('utf8')) as { id: string };
    if (events.has(event.id)) {
      return send(res, 409, {
        error: { code: 409, message: 'The requested identifier already exists.' },
      });
    }
    const code = `${event.id.slice(2, 5)}-${event.id.slice(5, 9)}-${event.id.slice(9, 12)}`;
    const stored = {
      ...event,
      status: 'confirmed',
      hangoutLink: `https://meet.google.com/${code}`,
      conferenceData: {
        conferenceId: code,
        createRequest: { status: { statusCode: 'success' } },
        entryPoints: [{ entryPointType: 'video', uri: `https://meet.google.com/${code}` }],
      },
    };
    events.set(event.id, stored);
    return send(res, 200, stored);
  }

  const eventMatch = /^\/calendar\/v3\/calendars\/primary\/events\/([^/]+)$/.exec(path);
  if (req.method === 'GET' && eventMatch) {
    const found = events.get(eventMatch[1] ?? '');
    return found ? send(res, 200, found) : send(res, 404, { error: { message: 'Not found' } });
  }

  // WhatsApp Cloud API: media upload and messages
  if (req.method === 'POST' && /^\/[^/]+\/[^/]+\/media$/.test(path)) {
    return send(res, 200, { id: 'fake-media-1' });
  }
  if (req.method === 'POST' && /^\/[^/]+\/[^/]+\/messages$/.test(path)) {
    messageCounter += 1;
    return send(res, 200, {
      messaging_product: 'whatsapp',
      contacts: [{ input: 'x', wa_id: 'x' }],
      messages: [{ id: `wamid.FAKE${Date.now()}${messageCounter}` }],
    });
  }

  send(res, 404, { error: { message: `No fake route for ${req.method} ${path}` } });
});

server.listen(PORT, () => console.log(`Fake providers listening on :${PORT}`));
