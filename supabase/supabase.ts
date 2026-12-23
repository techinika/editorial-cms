import { createClient, SupabaseClient } from "@supabase/supabase-js";

let _supabase: SupabaseClient | null = null;
let _supabaseAdmin: SupabaseClient | null = null;
let _mockClient: SupabaseClient | null = null;
let _warnedMock = false;
let _warnedMissingServiceKey = false;

function getSupabaseUrl(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_PROJECT_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    undefined
  );
}

function getPublishableKey(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_API_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    undefined
  );
}

function getSecretKey(): string | undefined {
  return (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SERVICE_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    undefined
  );
}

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

// Public/publishable client - safe for client-side use (respects RLS)
export const getSupabase = (): SupabaseClient => {
  const supabaseUrl = getSupabaseUrl();
  const publicKey = getPublishableKey();
  if (!supabaseUrl || !publicKey) {
    return getMockClient();
  }
  if (!_supabase) {
    _supabase = createClient(supabaseUrl, publicKey);
  }
  return _supabase;
};

// Secret/service admin client - server-side only (bypasses RLS). Never export to client components.
export const getSupabaseAdmin = (): SupabaseClient => {
  if (typeof window !== "undefined") {
    throw new Error("Server Supabase admin client cannot be used in the browser");
  }
  const supabaseUrl = getSupabaseUrl();
  const secretKey = getSecretKey();
  const publicKey = getPublishableKey();

  if (!supabaseUrl || !secretKey) {
    if (!_warnedMissingServiceKey) {
      _warnedMissingServiceKey = true;
      console.error(
        "[supabase] Missing server secret key (expected SUPABASE_SECRET_KEY, SERVICE_KEY, SUPABASE_SERVICE_KEY, or SUPABASE_SERVICE_ROLE_KEY).",
      );
    }
    if (supabaseUrl && publicKey) {
      return getSupabase();
    }
    return getMockClient();
  }
  if (!_supabaseAdmin) {
    _supabaseAdmin = createClient(supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return _supabaseAdmin;
};

// Default lazy export for client components (publishable/anon key)
const supabaseProxy = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    return (getSupabase() as unknown as Record<string | symbol, unknown>)[prop];
  },
});

export default supabaseProxy;

// Lazy admin client - only instantiated when first accessed on the server.
// Do NOT import this in client components — it will leak the secret/service key.
export const getSupabaseAdminClient = (): SupabaseClient => {
  return getSupabaseAdmin();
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
