import { ApiError, parseError, request, setTokenProvider } from '@/api/client';

function jsonResponse(status: number, body: unknown) {
  return { ok: status < 400, status, json: async () => body, arrayBuffer: async () => new ArrayBuffer(0) } as unknown as Response;
}

describe('api client', () => {
  const onRefreshed = jest.fn(async () => undefined);
  const onSignedOut = jest.fn(async () => undefined);
  let access = 'old-access';

  beforeEach(() => {
    jest.restoreAllMocks();
    onRefreshed.mockClear();
    onSignedOut.mockClear();
    access = 'old-access';
    setTokenProvider({
      getAccess: () => access,
      getRefresh: () => 'refresh-token-value-123456',
      onRefreshed: async (t) => {
        access = t.access_token;
        await onRefreshed();
      },
      onSignedOut,
    });
  });

  it('turns FastAPI validation errors into field errors', async () => {
    const err = await parseError(jsonResponse(422, { detail: [{ loc: ['body', 'mood'], msg: 'Input should be less than or equal to 10' }] }));
    expect(err).toBeInstanceOf(ApiError);
    expect(err.fieldErrors.mood).toContain('less than');
  });

  it('uses friendly French messages for network failures', async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
    await expect(request('/me')).rejects.toMatchObject({ status: 0, message: expect.stringContaining('connexion') });
  });

  it('refreshes once on 401 and retries with the new token', async () => {
    const calls: string[] = [];
    global.fetch = jest.fn(async (url: string, init?: RequestInit) => {
      calls.push(`${url} ${(init?.headers as Record<string, string>)?.Authorization ?? ''}`);
      if (url.endsWith('/auth/refresh')) return jsonResponse(200, { access_token: 'new-access', refresh_token: 'r2', token_type: 'bearer', access_token_expires_at: '' });
      return (init?.headers as Record<string, string>).Authorization === 'Bearer new-access' ? jsonResponse(200, { ok: true }) : jsonResponse(401, { detail: 'expired' });
    }) as unknown as typeof fetch;
    await expect(request('/me')).resolves.toEqual({ ok: true });
    expect(onRefreshed).toHaveBeenCalledTimes(1);
    expect(calls.at(-1)).toContain('Bearer new-access');
  });

  it('signs out locally when the refresh token is rejected', async () => {
    global.fetch = jest.fn(async () => jsonResponse(401, { detail: 'Session invalide' })) as unknown as typeof fetch;
    await expect(request('/me')).rejects.toMatchObject({ status: 401 });
    expect(onSignedOut).toHaveBeenCalled();
  });
});
