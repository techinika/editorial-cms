import { createClient, SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_PROJECT_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_API_KEY;
const serviceKey = process.env.SERVICE_KEY;

let _supabase: SupabaseClient | null = null;
let _supabaseAdmin: SupabaseClient | null = null;
let _mockClient: SupabaseClient | null = null;
let _warnedMock = false;

function createMockSupabaseClient(): SupabaseClient {
  if (!_warnedMock) {
    _warnedMock = true;
    console.warn(
      "[AI Studio] Supabase env vars not configured — using in-memory mock client",
    );
  }

  const createQueryBuilder = (isSingle = false): unknown => {
    let singleMode = isSingle;
    const result = () =>
      singleMode
        ? { data: null, error: null, count: 0 }
        : { data: [], error: null, count: 0 };

    const builder: unknown = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === "then") {
            return (
              onFulfilled?: (val: unknown) => unknown,
              onRejected?: (err: unknown) => unknown,
            ) => Promise.resolve(result()).then(onFulfilled, onRejected);
          }
          if (prop === "catch") {
            return (onRejected?: (err: unknown) => unknown) =>
              Promise.resolve(result()).catch(onRejected);
          }
          if (prop === "finally") {
            return (onFinally?: () => void) =>
              Promise.resolve(result()).finally(onFinally);
          }
          if (prop === "single" || prop === "maybeSingle") {
            return () => {
              singleMode = true;
              return builder;
            };
          }
          return () => builder;
        },
      },
    );
    return builder;
  };

  const mockChannel = () => {
    const ch: Record<string, unknown> = {
      on: () => ch,
      subscribe: () => ch,
      unsubscribe: async () => "ok",
    };
    return ch;
  };

  return {
    from: () => createQueryBuilder(false),
    rpc: () => createQueryBuilder(false),
    channel: () => mockChannel(),
    removeChannel: async () => "ok",
    removeAllChannels: async () => [],
    auth: {
      getUser: async () => ({ data: { user: null }, error: null }),
      getSession: async () => ({ data: { session: null }, error: null }),
    },
  } as unknown as SupabaseClient;
}

const getMockClient = (): SupabaseClient => {
  if (!_mockClient) {
    _mockClient = createMockSupabaseClient();
  }
  return _mockClient;
};

// Anon client - safe for client-side use (respects RLS)
export const getSupabase = (): SupabaseClient => {
  if (!supabaseUrl || !supabaseAnonKey) {
    return getMockClient();
  }
  if (!_supabase) {
    _supabase = createClient(supabaseUrl, supabaseAnonKey);
  }
  return _supabase;
};

// Admin client - server-side only (bypasses RLS). Never export to client components.
export const getSupabaseAdmin = (): SupabaseClient => {
  if (!supabaseUrl || !serviceKey) {
    if (supabaseUrl && supabaseAnonKey) {
      return getSupabase();
    }
    return getMockClient();
  }
  if (!_supabaseAdmin) {
    _supabaseAdmin = createClient(supabaseUrl, serviceKey);
  }
  return _supabaseAdmin;
};

// Default lazy export for client components (anon key)
const supabaseProxy = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    return (getSupabase() as unknown as Record<string | symbol, unknown>)[prop];
  },
});

export default supabaseProxy;

// Lazy admin client - only instantiated when first accessed on the server.
// Do NOT import this in client components — it will leak the service key.
let _supabaseAdminExport: SupabaseClient | null = null;
export const getSupabaseAdminClient = (): SupabaseClient => {
  if (!_supabaseAdminExport) {
    _supabaseAdminExport = getSupabaseAdmin();
  }
  return _supabaseAdminExport;
};

// Backward-compat proxy: accessing supabaseAdminClient.xxx lazily creates the client.
// This keeps all existing module imports working without changes.
export const supabaseAdminClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    return (getSupabaseAdminClient() as unknown as Record<string | symbol, unknown>)[
      prop
    ];
  },
});
