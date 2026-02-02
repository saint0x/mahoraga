interface SessionState {
  authenticated: boolean;
  authenticatedAt: string | null;
  requestCount: number;
  lastRequestAt: string | null;
  rateLimitResetAt: string | null;
  metadata: Record<string, unknown>;
}

const DEFAULT_STATE: SessionState = {
  authenticated: false,
  authenticatedAt: null,
  requestCount: 0,
  lastRequestAt: null,
  rateLimitResetAt: null,
  metadata: {},
};

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 100;

const sessions = new Map<string, SessionState>();

function getOrCreate(sessionId: string): SessionState {
  let state = sessions.get(sessionId);
  if (!state) {
    state = { ...DEFAULT_STATE };
    sessions.set(sessionId, state);
  }
  return state;
}

export async function getSessionState(sessionId: string): Promise<SessionState> {
  return getOrCreate(sessionId);
}

export async function authenticateSession(sessionId: string): Promise<void> {
  const state = getOrCreate(sessionId);
  state.authenticated = true;
  state.authenticatedAt = new Date().toISOString();
}

export async function checkRateLimit(
  sessionId: string
): Promise<{ allowed: boolean; remaining: number; resetAt: string | null }> {
  const state = getOrCreate(sessionId);
  const now = Date.now();
  const resetAt = state.rateLimitResetAt
    ? new Date(state.rateLimitResetAt).getTime()
    : 0;

  if (now > resetAt) {
    state.requestCount = 0;
    state.rateLimitResetAt = new Date(now + RATE_LIMIT_WINDOW_MS).toISOString();
  }

  const allowed = state.requestCount < RATE_LIMIT_MAX_REQUESTS;
  const remaining = Math.max(0, RATE_LIMIT_MAX_REQUESTS - state.requestCount);

  return { allowed, remaining, resetAt: state.rateLimitResetAt };
}

export async function incrementRequest(sessionId: string): Promise<void> {
  const state = getOrCreate(sessionId);
  const now = Date.now();
  const resetAt = state.rateLimitResetAt
    ? new Date(state.rateLimitResetAt).getTime()
    : 0;

  if (now > resetAt) {
    state.requestCount = 1;
    state.rateLimitResetAt = new Date(now + RATE_LIMIT_WINDOW_MS).toISOString();
  } else {
    state.requestCount++;
  }

  state.lastRequestAt = new Date().toISOString();
}
