import { Pool, PoolClient, PoolConfig } from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { AsyncLocalStorage } from 'async_hooks';
import { initDnsCache } from './dns-cache';

// Initialize resilient DNS caching before database connections are made
initDnsCache();

// Load environment variables from apps/api/.env or root .env
dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const dbUrl = process.env.DATABASE_URL;

// Strict check: Require DATABASE_URL or exit with clear error
if (!dbUrl || dbUrl.trim() === '') {
  console.error('\n===============================================================');
  console.error('FATAL ERROR: DATABASE_URL environment variable is not configured.');
  console.error('Please configure DATABASE_URL in .env before starting the API.');
  console.error('===============================================================\n');
  process.exit(1);
}

// Normalize sslmode=require to sslmode=verify-full to satisfy pg v8/v9 libpq requirements and silence node warnings
const normalizedDbUrl = dbUrl.replace('sslmode=require', 'sslmode=verify-full');

// Request-level metrics storage using Node AsyncLocalStorage
export interface RequestMetrics {
  queryCount: number;
  dbDuration: number;
  connectDuration: number;
}
export const requestMetricsStorage = new AsyncLocalStorage<RequestMetrics>();

// Parse DATABASE_URL safely for dev-only diagnostics
export function getDatabaseInfo() {
  try {
    const parsed = new URL(normalizedDbUrl);
    return {
      host: parsed.hostname,
      database: parsed.pathname ? parsed.pathname.replace(/^\//, '') : 'unknown',
      user: parsed.username || 'unknown',
      environment: process.env.NODE_ENV || 'development',
    };
  } catch (err) {
    return {
      host: 'unknown',
      database: 'unknown',
      user: 'unknown',
      environment: process.env.NODE_ENV || 'development',
    };
  }
}

const isNeon = normalizedDbUrl.includes('.neon.tech');

// Optimized Connection Pool for Neon Serverless PostgreSQL with PgBouncer
const poolConfig: PoolConfig = {
  connectionString: normalizedDbUrl,
  ssl: (process.env.NODE_ENV === 'production' || isNeon || normalizedDbUrl.includes('sslmode='))
    ? { rejectUnauthorized: false }
    : false,
  // Connection Pool Sizing
  max: parseInt(process.env.DB_POOL_MAX || '20', 10),
  min: parseInt(process.env.DB_POOL_MIN || '0', 10),
  // Retain idle connections briefly (25s) so NAT/Neon PgBouncer does not silently drop half-open TLS sockets
  idleTimeoutMillis: 25000,
  // Timeout connection attempts after 25s (allows Neon serverless compute cold starts without premature failure)
  connectionTimeoutMillis: 25000,
  // TCP KeepAlive prevents silent firewall/NAT socket drops
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
};

export const pool = new Pool(poolConfig);

const dbInfo = getDatabaseInfo();
console.log('\n===============================================================');
console.log(`[DB Connection] Host:        ${dbInfo.host}`);
console.log(`[DB Connection] Database:    ${dbInfo.database}`);
console.log(`[DB Connection] User:        ${dbInfo.user}`);
console.log(`[DB Connection] Environment: ${dbInfo.environment}`);
console.log(`[DB Connection] Pool Max:    ${poolConfig.max} (Min: ${poolConfig.min}, IdleTimeout: ${poolConfig.idleTimeoutMillis}ms)`);
console.log('===============================================================\n');

pool.on('connect', () => {
  if (process.env.NODE_ENV !== 'production' && process.env.VERBOSE_DB === 'true') {
    console.log(`[PostgreSQL] Connected successfully to host '${dbInfo.host}' (Database: '${dbInfo.database}').`);
  }
});

pool.on('error', (err) => {
  console.error('[PostgreSQL Pool Error] Unexpected error on idle database client:', err.message);
});

// Periodic lightweight keep-alive ping only while active/pooled connections exist
if (process.env.DISABLE_DB_KEEPALIVE !== 'true') {
  setInterval(async () => {
    if (pool.totalCount === 0) return;
    try {
      await pool.query('SELECT 1');
    } catch (err: any) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[DB Keepalive Ping Notice]:', err.message);
      }
    }
  }, 50000).unref();
}

// Threshold for slow query warning in milliseconds (measured purely in SQL execution time)
const SLOW_QUERY_THRESHOLD_MS = parseInt(process.env.DB_SLOW_QUERY_MS || '500', 10);

// Helper to determine if an error is transient and network-related
function isTransientNetworkError(err: any): boolean {
  if (!err) return false;
  const code = err.code;
  const msg = err.message || '';
  return (
    code === 'ENOTFOUND' ||
    code === 'EAI_AGAIN' ||
    code === 'ECONNRESET' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNREFUSED' ||
    code === '57P01' || // admin_shutdown / terminating connection
    code === '57P02' || // crash_shutdown
    code === '57P03' || // cannot_connect_now
    msg.includes('Connection terminated unexpectedly') ||
    msg.includes('timeout exceeded when trying to connect') ||
    msg.includes('Connection timeout') ||
    msg.includes('client has encountered a connection error and is not queryable')
  );
}

// Sleep helper with jitter for exponential backoff
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface ManagedClientHandle {
  client: PoolClient;
  connectDuration: number;
  hasClientErrored: () => boolean;
  releaseSafely: (destroyClient?: boolean) => void;
}

/**
 * Attaches an active-lifecycle 'error' listener onto a checked-out pg PoolClient.
 * Why: pg-pool strips its idle error listener on pool.connect() (pg-pool/index.js:344);
 * without an attached listener while checked out, a sudden Neon/TCP drop emits an unhandled
 * 'error' event from pg/lib/client.js and crashes the Node/API process.
 */
function guardCheckedOutClient(client: PoolClient, contextLabel: string): Omit<ManagedClientHandle, 'client' | 'connectDuration'> {
  let errored = false;
  let released = false;

  const onClientError = (clientErr: Error) => {
    errored = true;
    console.warn(`[DB Active Client Notice] (${contextLabel}): ${clientErr?.message || clientErr}`);
  };

  client.on('error', onClientError);

  return {
    hasClientErrored: () => errored,
    releaseSafely: (destroyClient = false) => {
      if (released) return;
      released = true;
      client.removeListener('error', onClientError);
      try {
        client.release(destroyClient || errored);
      } catch {
        // Guard against double-release or already-closed socket cleanup errors
      }
    },
  };
}

function isBrokenPoolClient(client: PoolClient): boolean {
  const internal = client as any;
  return Boolean(internal._ending || internal._ended || internal._queryable === false);
}

// Acquire client from pool with bounded exponential backoff retry for transient network glitches
async function acquireClientWithRetry(maxRetries = 2, contextLabel = 'query'): Promise<ManagedClientHandle> {
  let attempt = 0;
  let lastError: any;

  while (attempt <= maxRetries) {
    const startConnect = Date.now();
    try {
      const client = await pool.connect();
      const connectDuration = Date.now() - startConnect;

      // Discard half-open/stale clients immediately before attempting SQL execution
      if (isBrokenPoolClient(client)) {
        try {
          client.release(true);
        } catch {
          // Ignore teardown errors on stale sockets
        }
        throw new Error('Connection terminated unexpectedly');
      }

      const guard = guardCheckedOutClient(client, contextLabel);
      return { client, connectDuration, ...guard };
    } catch (err: any) {
      lastError = err;
      attempt++;
      if (attempt <= maxRetries && isTransientNetworkError(err)) {
        const delay = Math.min(200 * Math.pow(2, attempt - 1), 1000);
        console.warn(`[DB Connection Retry] Transient error (${err.code || err.message}). Retrying connect in ${delay}ms (attempt ${attempt}/${maxRetries})...`);
        await sleep(delay);
      } else {
        break;
      }
    }
  }

  throw lastError;
}

export const acquireManagedClient = async (contextLabel = 'transaction'): Promise<ManagedClientHandle> => {
  return acquireClientWithRetry(2, contextLabel);
};

// Sanitize query text for safe logging (never log sensitive user data)
function sanitizeQueryForLog(sql: string): string {
  return sql
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/password_hash\s*=\s*'[^']*'/gi, "password_hash = '[REDACTED]'")
    .replace(/refresh_token\s*=\s*'[^']*'/gi, "refresh_token = '[REDACTED]'")
    .replace(/initial_password\s*=\s*'[^']*'/gi, "initial_password = '[REDACTED]'");
}

/**
 * Execute query with separate measurement for connection acquisition vs SQL execution time,
 * bounded retry for idempotent SELECT queries, and accurate dev performance logging.
 */
export const query = async (text: string, params?: any[]) => {
  const isSelect = /^\s*(SELECT|WITH)\b/i.test(text);
  let attempt = 0;
  const maxQueryRetries = isSelect ? 2 : 0; // Only retry idempotent read queries

  while (true) {
    const { client, connectDuration, hasClientErrored, releaseSafely } = await acquireClientWithRetry(2, 'query');
    const sqlStart = Date.now();

    try {
      const res = await client.query(text, params);
      const sqlDuration = Date.now() - sqlStart;
      releaseSafely(false);

      // Track metrics in active request store if present
      const store = requestMetricsStorage.getStore();
      if (store) {
        store.queryCount++;
        store.dbDuration += sqlDuration;
        store.connectDuration += connectDuration;
      }

      const safeText = sanitizeQueryForLog(text);

      // Warning when pure SQL execution exceeds threshold
      if (sqlDuration >= SLOW_QUERY_THRESHOLD_MS) {
        console.warn(
          `\x1b[33m[DB SLOW QUERY WARNING]\x1b[0m (${sqlDuration}ms SQL time, ${connectDuration}ms connect) ${safeText.substring(0, 150)}...`
        );
      } else if (connectDuration >= 600 && process.env.NODE_ENV !== 'production' && process.env.VERBOSE_DB === 'true') {
        // High connection latency notice (WAN TLS handshake to cloud database)
        console.log(
          `\x1b[36m[DB Connect Latency Notice]\x1b[0m (${connectDuration}ms connect, ${sqlDuration}ms SQL) ${safeText.substring(0, 80)}...`
        );
      } else if (process.env.NODE_ENV !== 'production' && process.env.VERBOSE_DB === 'true') {
        console.log('Executed query', { text: safeText.substring(0, 100), sqlDuration, connectDuration, rows: res.rowCount });
      }

      return res;
    } catch (err: any) {
      const sqlDuration = Date.now() - sqlStart;
      releaseSafely(hasClientErrored() || isTransientNetworkError(err)); // Destroy broken socket cleanly

      if (attempt < maxQueryRetries && isTransientNetworkError(err)) {
        attempt++;
        console.warn(`[DB Read Retry] Retrying idempotent SELECT query after connection reset (${err.message})...`);
        await sleep(150);
        continue;
      }

      console.error(`[DB Query Error] (${sqlDuration}ms SQL, ${connectDuration}ms connect) ${sanitizeQueryForLog(text).substring(0, 100)}:`, err.message);
      throw err;
    }
  }
};
