import pg from 'pg';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../../data');

function stripWrappingQuotes(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

const PLACEHOLDER_URL_PATTERNS = [
  /\[your[-_ ]?password\]/i,
  /\[password\]/i,
  /\[user(?:name)?\]/i,
  /\[host\]/i,
  /\[db(?:name)?\]/i,
  /<your[-_ ]?password>/i,
  /<password>/i,
  /<user(?:name)?>/i,
  /<host>/i,
  /<db(?:name)?>/i,
  /YOUR_PASSWORD/i,
];

export function isValidPostgresUrl(urlStr: string): boolean {
  if (!urlStr || typeof urlStr !== 'string') return false;
  const trimmed = stripWrappingQuotes(urlStr);
  if (!trimmed) return false;
  if (PLACEHOLDER_URL_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
      return false;
    }
    return Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isServerlessRuntime(): boolean {
  return Boolean(
    process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      process.env.NOW_REGION ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.FUNCTION_NAME
  );
}

const DATABASE_ENV_CANDIDATES = [
  'DATABASE_URL',
  'POSTGRES_URL',
  'POSTGRES_PRISMA_URL',
  'DATABASE_URL_UNPOOLED',
  'POSTGRES_URL_NON_POOLING',
  'NEON_DATABASE_URL',
  'SUPABASE_DB_URL',
] as const;

let resolvedDatabaseEnvSource: string | null = null;
let resolvedDatabaseUrl = '';

for (const key of DATABASE_ENV_CANDIDATES) {
  const candidate = stripWrappingQuotes(String(process.env[key] || ''));
  if (candidate) {
    resolvedDatabaseEnvSource = key;
    resolvedDatabaseUrl = candidate;
    if (isValidPostgresUrl(candidate)) {
      break;
    }
  }
}

export const databaseUrl = resolvedDatabaseUrl;

export const isPostgresConfigured = isValidPostgresUrl(databaseUrl);

function shouldUseSsl(urlStr: string): false | { rejectUnauthorized: boolean } {
  const lower = urlStr.toLowerCase();
  if (
    lower.includes('localhost') ||
    lower.includes('127.0.0.1') ||
    lower.includes('sslmode=disable')
  ) {
    return false;
  }
  if (lower.includes('sslmode=verify-full') || lower.includes('sslmode=verify-ca')) {
    return { rejectUnauthorized: true };
  }
  return { rejectUnauthorized: false };
}

let poolInitWarning: string | null = null;
let pool: pg.Pool | null = null;
let lastDbConnectedAt: string | null = null;
let ownerDemoTableVerified = false;

if (isPostgresConfigured) {
  try {
    const serverless = isServerlessRuntime();
    pool = new Pool({
      connectionString: databaseUrl,
      ssl: shouldUseSsl(databaseUrl),
      // Serverless + Neon PgBouncer best practice: keep per-instance concurrency low (3)
      // while giving Neon scale-to-zero computes generous cold wake-up headroom (15s).
      // Avoid startup `statement_timeout` option which is fragile on Neon PgBouncer poolers.
      max: serverless ? 3 : 10,
      idleTimeoutMillis: serverless ? 5000 : 30000,
      connectionTimeoutMillis: 15000,
      query_timeout: 15000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      allowExitOnIdle: serverless,
    });

    pool.on('connect', () => {
      lastDbConnectedAt = new Date().toISOString();
    });

    pool.on('error', (err) => {
      console.warn('[PostgreSQL] Unexpected pool error on idle client:', err.message);
    });
  } catch (err: any) {
    poolInitWarning = err?.message || 'Pool initialization error';
    console.warn('[PostgreSQL] Failed to initialize Pool, fallback to local store:', poolInitWarning);
    pool = null;
  }
} else if (databaseUrl) {
  poolInitWarning = `Configured ${resolvedDatabaseEnvSource || 'DATABASE_URL'} failed PostgreSQL URL validation`;
  console.warn('[PostgreSQL]', poolInitWarning);
}

/**
 * Detects transient Neon cold wake-up / dropped idle pooler connection errors
 * where a single idempotent retry safely recovers without surfacing a false outage.
 */
export function isTransientPgConnectionError(err: any): boolean {
  const code = typeof err?.code === 'string' ? err.code : '';
  const msg = String(err?.message || '').toLowerCase();
  if (
    code === 'ECONNRESET' ||
    code === 'EPIPE' ||
    code === '57P01' ||
    code === '57P02' ||
    code === '57P03' ||
    code === '08000' ||
    code === '08003' ||
    code === '08006'
  ) {
    return true;
  }
  return (
    msg.includes('connection terminated unexpectedly') ||
    msg.includes('client has encountered a connection error') ||
    msg.includes('socket hang up') ||
    msg.includes('econnreset')
  );
}

async function queryWithTransientRetry<R extends pg.QueryResultRow = any>(
  text: string,
  params?: any[],
  options?: { maxRetries?: number }
): Promise<pg.QueryResult<R>> {
  if (!pool) {
    const err: any = new Error('PostgreSQL pool is not configured.');
    err.code = 'ECONNREFUSED';
    err.ownerDemoFailureReason = 'DB_NOT_CONFIGURED';
    throw err;
  }
  const retries = options?.maxRetries ?? 1;
  let lastErr: any;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const result = await pool.query<R>(text, params);
      lastDbConnectedAt = new Date().toISOString();
      return result;
    } catch (err: any) {
      lastErr = err;
      if (attempt < retries && isTransientPgConnectionError(err)) {
        await new Promise((resolve) => setTimeout(resolve, 150));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

export function getOwnerDemoDbHealthState(): {
  dbConnected: boolean;
  tableExists: boolean;
  lastDbConnectedAt: string | null;
} {
  return {
    dbConnected: Boolean(pool && lastDbConnectedAt),
    tableExists: Boolean(pool && ownerDemoTableVerified),
    lastDbConnectedAt,
  };
}

export interface DatabaseIdentityDiagnostics {
  storageMode: 'postgres' | 'local_file';
  poolActive: boolean;
  isPostgresConfigured: boolean;
  isServerless: boolean;
  environment: string;
  envVarSource: string | null;
  hostMasked: string | null;
  dbName: string | null;
  port: string | null;
  initWarning: string | null;
}

/**
 * Returns non-secret database & runtime environment identity for safe diagnostic logging.
 * NEVER exposes credentials, passwords, usernames, tokens, or full DATABASE_URL strings.
 */
export function getDatabaseIdentityDiagnostics(): DatabaseIdentityDiagnostics {
  let hostMasked: string | null = null;
  let dbName: string | null = null;
  let port: string | null = null;

  if (databaseUrl && isPostgresConfigured) {
    try {
      const parsed = new URL(databaseUrl);
      const rawHost = parsed.hostname || '';
      if (rawHost.length > 8) {
        hostMasked = `${rawHost.slice(0, 4)}***${rawHost.slice(-6)}`;
      } else if (rawHost) {
        hostMasked = `${rawHost.slice(0, 2)}***`;
      }
      dbName = parsed.pathname.replace(/^\/+/, '') || 'postgres';
      port = parsed.port || '5432';
    } catch {
      hostMasked = null;
    }
  }

  return {
    storageMode: pool ? 'postgres' : 'local_file',
    poolActive: Boolean(pool),
    isPostgresConfigured,
    isServerless: isServerlessRuntime(),
    environment: String(process.env.VERCEL_ENV || process.env.APP_ENV || process.env.NODE_ENV || 'development'),
    envVarSource: resolvedDatabaseEnvSource,
    hostMasked,
    dbName,
    port,
    initWarning: poolInitWarning,
  };
}

export type DatabaseConnectivityStatus =
  | 'not_configured'
  | 'pool_initialized'
  | 'connected'
  | 'connection_failed';

export interface DatabaseHealthCheckResult {
  configured: boolean;
  poolInitialized: boolean;
  status: DatabaseConnectivityStatus;
  connected: boolean;
  readable: boolean;
  writable: boolean | null;
  storageMode: 'postgres' | 'local_file';
  environment: string;
  isServerless: boolean;
  ownerDemoCodesTableExists: boolean | null;
  ownerDemoCodesCount?: number | null;
  latencyMs: number | null;
  checkedAt: string;
  errorCategory: string | null;
  writeErrorCategory?: string | null;
}

function classifySafeHealthErrorCategory(err: any): string {
  const code = typeof err?.code === 'string' ? err.code.toUpperCase() : '';
  const msg = String(err?.message || '').toLowerCase();
  if (code === '25006' || msg.includes('read-only')) return 'read_only';
  if (code === '42501' || msg.includes('permission denied')) return 'permission_denied';
  if (code === '28P01' || code === '28000' || msg.includes('authentication')) return 'auth_failed';
  if (code === '57014' || code === 'ETIMEDOUT' || msg.includes('timeout') || msg.includes('timed out')) {
    return 'timeout';
  }
  if (
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'EHOSTUNREACH' ||
    code === 'ECONNRESET' ||
    msg.includes('connection refused') ||
    msg.includes('getaddrinfo')
  ) {
    return 'network_unreachable';
  }
  if (msg.includes('ssl') || msg.includes('certificate') || msg.includes('tls')) {
    return 'ssl_error';
  }
  return 'connection_error';
}

function withHealthTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const timeoutErr: any = new Error('Database health check timed out');
      timeoutErr.code = 'ETIMEDOUT';
      reject(timeoutErr);
    }, timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

let cachedHealthReadResult: { atMs: number; result: DatabaseHealthCheckResult } | null = null;
const HEALTH_READ_CACHE_TTL_MS = 5000;

export function getDatabasePoolState(): 'not_configured' | 'pool_initialized' {
  return isPostgresConfigured && pool ? 'pool_initialized' : 'not_configured';
}

/**
 * Runs a safe, non-destructive PostgreSQL health check.
 * - Never exposes credentials, hostnames, DB names, connection strings, or raw error messages.
 * - Never modifies `owner_demo_codes` or any application/customer records.
 * - When `includeWriteProbe` is true, runs an isolated session-local TEMP TABLE inside
 *   `BEGIN ... ROLLBACK` on a single acquired client to verify write capability safely.
 */
export async function checkDatabaseHealth(options?: {
  includeWriteProbe?: boolean;
  bypassCache?: boolean;
  skipPing?: boolean;
  timeoutMs?: number;
}): Promise<DatabaseHealthCheckResult> {
  const checkedAt = new Date().toISOString();
  const environment = String(
    process.env.VERCEL_ENV || process.env.APP_ENV || process.env.NODE_ENV || 'development'
  );
  const isServerless = isServerlessRuntime();
  const storageMode: 'postgres' | 'local_file' = pool ? 'postgres' : 'local_file';

  if (!isPostgresConfigured) {
    return {
      configured: false,
      poolInitialized: false,
      status: 'not_configured',
      connected: false,
      readable: false,
      writable: null,
      storageMode,
      environment,
      isServerless,
      ownerDemoCodesTableExists: null,
      latencyMs: null,
      checkedAt,
      errorCategory: poolInitWarning ? 'invalid_database_url' : null,
    };
  }

  if (!pool) {
    return {
      configured: true,
      poolInitialized: false,
      status: 'connection_failed',
      connected: false,
      readable: false,
      writable: null,
      storageMode,
      environment,
      isServerless,
      ownerDemoCodesTableExists: null,
      latencyMs: null,
      checkedAt,
      errorCategory: 'pool_init_failed',
    };
  }

  if (options?.skipPing) {
    return {
      configured: true,
      poolInitialized: true,
      status: 'pool_initialized',
      connected: false,
      readable: false,
      writable: null,
      storageMode,
      environment,
      isServerless,
      ownerDemoCodesTableExists: null,
      latencyMs: null,
      checkedAt,
      errorCategory: null,
    };
  }

  const includeWriteProbe = Boolean(options?.includeWriteProbe);
  const bypassCache = Boolean(options?.bypassCache);
  const timeoutMs =
    typeof options?.timeoutMs === 'number' && options.timeoutMs > 0
      ? Math.min(options.timeoutMs, 15000)
      : 5000;

  if (
    !includeWriteProbe &&
    !bypassCache &&
    cachedHealthReadResult &&
    Date.now() - cachedHealthReadResult.atMs < HEALTH_READ_CACHE_TTL_MS
  ) {
    return cachedHealthReadResult.result;
  }

  const startedAt = Date.now();
  let connected = false;
  let readable = false;
  let ownerDemoCodesTableExists: boolean | null = null;
  let ownerDemoCodesCount: number | null | undefined;
  let errorCategory: string | null = null;

  try {
    const pingRes = await withHealthTimeout(pool.query('SELECT 1 AS ok'), timeoutMs);
    connected = pingRes.rows?.[0]?.ok === 1 || Number(pingRes.rows?.[0]?.ok) === 1;
    readable = connected;
    if (connected) {
      lastDbConnectedAt = new Date().toISOString();
    }
  } catch (err: any) {
    errorCategory = classifySafeHealthErrorCategory(err);
    const failedResult: DatabaseHealthCheckResult = {
      configured: true,
      poolInitialized: true,
      status: 'connection_failed',
      connected: false,
      readable: false,
      writable: null,
      storageMode,
      environment,
      isServerless,
      ownerDemoCodesTableExists: null,
      latencyMs: Date.now() - startedAt,
      checkedAt,
      errorCategory,
    };
    if (!includeWriteProbe) {
      cachedHealthReadResult = { atMs: Date.now(), result: failedResult };
    }
    return failedResult;
  }

  if (connected) {
    try {
      const tableRes = await withHealthTimeout(
        pool.query(`SELECT to_regclass('public.owner_demo_codes') IS NOT NULL AS table_exists`),
        timeoutMs
      );
      ownerDemoCodesTableExists = Boolean(tableRes.rows?.[0]?.table_exists);
      if (ownerDemoCodesTableExists) {
        ownerDemoTableVerified = true;
      }
      if (includeWriteProbe && ownerDemoCodesTableExists) {
        const countRes = await withHealthTimeout(
          pool.query(`SELECT COUNT(*)::int AS cnt FROM owner_demo_codes`),
          timeoutMs
        );
        ownerDemoCodesCount = Number(countRes.rows?.[0]?.cnt ?? 0);
      }
    } catch {
      // Metadata check failure should not mask confirmed SELECT 1 connectivity
      ownerDemoCodesTableExists = null;
    }
  }

  let writable: boolean | null = null;
  let writeErrorCategory: string | null | undefined;

  if (connected && includeWriteProbe) {
    let client: pg.PoolClient | undefined;
    try {
      client = await withHealthTimeout(pool.connect(), timeoutMs);
      await withHealthTimeout(client.query('BEGIN'), timeoutMs);
      await withHealthTimeout(
        client.query('CREATE TEMP TABLE _st_health_probe (id INT NOT NULL) ON COMMIT DROP'),
        timeoutMs
      );
      await withHealthTimeout(
        client.query('INSERT INTO _st_health_probe (id) VALUES ($1)', [1]),
        timeoutMs
      );
      const verifyWriteRes = await withHealthTimeout(
        client.query('SELECT id FROM _st_health_probe WHERE id = $1 LIMIT 1', [1]),
        timeoutMs
      );
      writable = Number(verifyWriteRes.rows?.[0]?.id) === 1;
      await withHealthTimeout(client.query('ROLLBACK'), timeoutMs);
      writeErrorCategory = writable ? null : 'write_probe_failed';
    } catch (writeErr: any) {
      writable = false;
      writeErrorCategory = classifySafeHealthErrorCategory(writeErr);
      if (client) {
        await client.query('ROLLBACK').catch(() => undefined);
      }
    } finally {
      if (client) {
        client.release();
      }
    }
  }

  const result: DatabaseHealthCheckResult = {
    configured: true,
    poolInitialized: true,
    status: connected ? 'connected' : 'connection_failed',
    connected,
    readable,
    writable,
    storageMode,
    environment,
    isServerless,
    ownerDemoCodesTableExists,
    ...(includeWriteProbe ? { ownerDemoCodesCount: ownerDemoCodesCount ?? null } : {}),
    latencyMs: Date.now() - startedAt,
    checkedAt,
    errorCategory,
    ...(includeWriteProbe ? { writeErrorCategory: writeErrorCategory ?? null } : {}),
  };

  if (!includeWriteProbe) {
    cachedHealthReadResult = { atMs: Date.now(), result };
  }

  return result;
}

export { pool };

/**
 * Initializes the schema tables in PostgreSQL if connected.
 * Creates tables for:
 * 1. app_state (key-value store for singletons like admin_store, atomic json state)
 * 2. leads
 * 3. consultations
 * 4. clients
 * 5. proposals
 * 6. projects
 * 7. invoices
 * 8. activity_logs
 * 9. orders
 * 10. processed_events
 */
const DB_SCHEMA_VERSION = '2026-12-sales-demosdi-v4';
const FULL_SCHEMA_ADVISORY_LOCK_KEY = 88421031;
const OWNER_DEMO_ADVISORY_LOCK_KEY = 88421032;

let initializeDatabaseSchemaPromise: Promise<boolean> | null = null;

async function checkCoreSchemaUpToDate(client: pg.PoolClient): Promise<boolean> {
  try {
    const schemaCheck = await client.query(`
      SELECT
        (SELECT value->>'version' FROM app_state WHERE key = 'db_schema_version' LIMIT 1) AS version,
        to_regclass('public.demo_access_codes') AS codes_tbl,
        to_regclass('public.demo_access_sessions') AS sessions_tbl,
        to_regclass('public.owner_demo_codes') AS owner_demo_codes_tbl,
        to_regclass('public.demo_access_audit_logs') AS audit_logs_tbl,
        to_regclass('public.admin_sessions') AS admin_sessions_tbl,
        to_regclass('public.portal_sessions') AS portal_sessions_tbl,
        to_regclass('public.marketing_commissions') AS mkt_comm_tbl,
        to_regclass('public.admin_users') AS admin_users_tbl,
        to_regclass('public.support_tickets') AS support_tickets_tbl,
        to_regclass('public.impersonation_sessions') AS imp_sessions_tbl
    `);
    const row = schemaCheck.rows[0];
    return Boolean(
      row &&
        row.version === DB_SCHEMA_VERSION &&
        row.codes_tbl &&
        row.sessions_tbl &&
        row.owner_demo_codes_tbl &&
        row.audit_logs_tbl &&
        row.admin_sessions_tbl &&
        row.portal_sessions_tbl &&
        row.mkt_comm_tbl &&
        row.admin_users_tbl &&
        row.support_tickets_tbl &&
        row.imp_sessions_tbl
    );
  } catch {
    return false;
  }
}

export async function initializeDatabaseSchema(): Promise<boolean> {
  if (!pool) return false;
  if (initializeDatabaseSchemaPromise) {
    return initializeDatabaseSchemaPromise;
  }

  initializeDatabaseSchemaPromise = (async () => {
    const client = await pool!.connect();
    try {
      lastDbConnectedAt = new Date().toISOString();
      // Fast-path: if core tables and current schema version already exist, skip DDL locks on cold start
      if (await checkCoreSchemaUpToDate(client)) {
        return true;
      }

      await client.query('BEGIN');
      await client.query(`SET LOCAL lock_timeout = '8000ms'`);
      // Serialize concurrent serverless cold-start migrations across Vercel Lambda instances
      await client.query(`SELECT pg_advisory_xact_lock(${FULL_SCHEMA_ADVISORY_LOCK_KEY})`);

      // Double-check after acquiring advisory lock so waiting instances exit immediately
      if (await checkCoreSchemaUpToDate(client)) {
        await client.query('COMMIT');
        return true;
      }

    // Key-value store for resilient JSON snapshot backups & atomic synchronizations
    await client.query(`
      CREATE TABLE IF NOT EXISTS app_state (
        key VARCHAR(64) PRIMARY KEY,
        value JSONB NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Normalized Leads table (with full 2-step lead capture, UTM, consent timestamps, and follow-up history)
    await client.query(`
      CREATE TABLE IF NOT EXISTS leads (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        company VARCHAR(255),
        industry VARCHAR(128),
        service_interest VARCHAR(128),
        request_type VARCHAR(64),
        description TEXT,
        email VARCHAR(255),
        whatsapp VARCHAR(64) NOT NULL DEFAULT '',
        phone VARCHAR(64),
        address TEXT,
        budget VARCHAR(64),
        timeline VARCHAR(64),
        follow_up_preference VARCHAR(128),
        source VARCHAR(64) NOT NULL DEFAULT 'Direct Traffic',
        interest_source VARCHAR(255),
        utm JSONB DEFAULT '{}'::jsonb,
        landing_page TEXT,
        referrer TEXT,
        status VARCHAR(64) NOT NULL DEFAULT 'New Lead',
        assigned_marketing VARCHAR(128),
        next_follow_up_date VARCHAR(64),
        next_follow_up_time VARCHAR(32),
        consent_given BOOLEAN NOT NULL DEFAULT false,
        communication_consent BOOLEAN NOT NULL DEFAULT false,
        communication_consent_at TIMESTAMPTZ,
        marketing_consent BOOLEAN NOT NULL DEFAULT false,
        marketing_consent_at TIMESTAMPTZ,
        submission_id VARCHAR(128),
        consultation_id VARCHAR(64),
        client_id VARCHAR(64),
        notes JSONB DEFAULT '[]'::jsonb,
        activities JSONB DEFAULT '[]'::jsonb,
        follow_up_history JSONB DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Ensure seamless migration for pre-existing PostgreSQL databases
    const leadAlterStatements = [
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS company VARCHAR(255)`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS industry VARCHAR(128)`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS service_interest VARCHAR(128)`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS request_type VARCHAR(64)`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS description TEXT`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS budget VARCHAR(64)`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS timeline VARCHAR(64)`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS follow_up_preference VARCHAR(128)`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS interest_source VARCHAR(255)`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS utm JSONB DEFAULT '{}'::jsonb`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS landing_page TEXT`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS referrer TEXT`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS next_follow_up_time VARCHAR(32)`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS communication_consent BOOLEAN NOT NULL DEFAULT false`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS communication_consent_at TIMESTAMPTZ`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS marketing_consent BOOLEAN NOT NULL DEFAULT false`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS marketing_consent_at TIMESTAMPTZ`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS submission_id VARCHAR(128)`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS follow_up_history JSONB DEFAULT '[]'::jsonb`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS source_page TEXT`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS form_type VARCHAR(64)`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS marketing_id VARCHAR(64)`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS referral_code VARCHAR(32)`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS referral_source VARCHAR(64)`,
      `ALTER TABLE leads ADD COLUMN IF NOT EXISTS referral_attributed_at TIMESTAMPTZ`,
      `ALTER TABLE leads ALTER COLUMN source TYPE VARCHAR(64)`,
    ];
    for (const stmt of leadAlterStatements) {
      await client.query(stmt);
    }

    // Indexes for fast CRM search, filtering, analytics, and idempotency
    await client.query(`CREATE INDEX IF NOT EXISTS idx_leads_status ON leads (status);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads (created_at DESC);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_leads_source ON leads (source);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_leads_form_type ON leads (form_type);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_leads_service_interest ON leads (service_interest);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_leads_budget ON leads (budget);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_leads_whatsapp ON leads (whatsapp);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_leads_email ON leads (email);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_leads_marketing_id ON leads (marketing_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_leads_referral_code ON leads (referral_code);`);
    await client.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_submission_id ON leads (submission_id) WHERE submission_id IS NOT NULL;`);

    // Normalized Lead Activities table (Relational 1-to-Many history linked to leads.id)
    await client.query(`
      CREATE TABLE IF NOT EXISTS lead_activities (
        id VARCHAR(64) PRIMARY KEY,
        lead_id VARCHAR(64) NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
        activity_type VARCHAR(64) NOT NULL DEFAULT 'activity',
        channel VARCHAR(32),
        actor VARCHAR(128) NOT NULL DEFAULT 'System',
        action VARCHAR(160) NOT NULL,
        note TEXT,
        metadata JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_lead_activities_lead_id ON lead_activities (lead_id, created_at DESC);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_lead_activities_created_at ON lead_activities (created_at DESC);`);

    // Admin Notifications table (internal CRM alerts for incoming leads)
    await client.query(`
      CREATE TABLE IF NOT EXISTS admin_notifications (
        id VARCHAR(64) PRIMARY KEY,
        type VARCHAR(32) NOT NULL DEFAULT 'new_lead',
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        lead_id VARCHAR(64) REFERENCES leads(id) ON DELETE SET NULL,
        lead_name VARCHAR(255),
        service_interest VARCHAR(128),
        lead_source VARCHAR(64),
        read BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_admin_notifications_created_at ON admin_notifications (created_at DESC);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_admin_notifications_read ON admin_notifications (read);`);

    // Consultations table
    await client.query(`
      CREATE TABLE IF NOT EXISTS consultations (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255),
        phone VARCHAR(64) NOT NULL,
        company VARCHAR(255),
        category VARCHAR(64),
        category_name VARCHAR(128),
        budget VARCHAR(64),
        budget_range VARCHAR(128),
        message TEXT,
        priority VARCHAR(32) DEFAULT 'Sedang',
        status VARCHAR(64) DEFAULT 'Baru Masuk',
        consultation_date VARCHAR(64),
        consultation_notes TEXT,
        assigned_to VARCHAR(128),
        client_id VARCHAR(64),
        proposal_id VARCHAR(64),
        project_id VARCHAR(64),
        history JSONB DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Clients table
    await client.query(`
      CREATE TABLE IF NOT EXISTS clients (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        company VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(64) NOT NULL,
        industry VARCHAR(128),
        type VARCHAR(64) DEFAULT 'Calon Klien',
        address TEXT,
        portal_access_code VARCHAR(32) UNIQUE NOT NULL,
        total_value NUMERIC DEFAULT 0,
        projects_count INT DEFAULT 0,
        notes TEXT,
        meetings JSONB DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Proposals table
    await client.query(`
      CREATE TABLE IF NOT EXISTS proposals (
        id VARCHAR(64) PRIMARY KEY,
        consultation_id VARCHAR(64),
        client_id VARCHAR(64) NOT NULL,
        client_name VARCHAR(255) NOT NULL,
        client_company VARCHAR(255),
        title VARCHAR(255) NOT NULL,
        summary TEXT,
        scope_of_work JSONB DEFAULT '[]'::jsonb,
        deliverables JSONB DEFAULT '[]'::jsonb,
        tech_stack JSONB DEFAULT '[]'::jsonb,
        total_price NUMERIC NOT NULL,
        payment_terms JSONB NOT NULL,
        timeline VARCHAR(128),
        estimated_start_date VARCHAR(64),
        status VARCHAR(64) DEFAULT 'Draft',
        revisions_count INT DEFAULT 0,
        revisions_history JSONB DEFAULT '[]'::jsonb,
        approved_at TIMESTAMPTZ,
        rejection_reason TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Projects table
    await client.query(`
      CREATE TABLE IF NOT EXISTS projects (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        client_id VARCHAR(64) NOT NULL,
        client_name VARCHAR(255) NOT NULL,
        client_email VARCHAR(255),
        proposal_id VARCHAR(64),
        pic VARCHAR(128),
        team_members JSONB DEFAULT '[]'::jsonb,
        start_date VARCHAR(64),
        deadline VARCHAR(64),
        progress_percentage INT DEFAULT 0,
        status VARCHAR(64) DEFAULT 'Kickoff',
        milestones JSONB DEFAULT '[]'::jsonb,
        tasks JSONB DEFAULT '[]'::jsonb,
        revisions JSONB DEFAULT '[]'::jsonb,
        files JSONB DEFAULT '[]'::jsonb,
        activity_log JSONB DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Invoices table
    await client.query(`
      CREATE TABLE IF NOT EXISTS invoices (
        id VARCHAR(64) PRIMARY KEY,
        invoice_number VARCHAR(64) NOT NULL,
        project_id VARCHAR(64),
        project_name VARCHAR(255),
        client_id VARCHAR(64) NOT NULL,
        client_name VARCHAR(255) NOT NULL,
        client_email VARCHAR(255),
        title VARCHAR(255) NOT NULL,
        type VARCHAR(64) NOT NULL,
        amount NUMERIC NOT NULL,
        due_date VARCHAR(64),
        status VARCHAR(64) DEFAULT 'Menunggu Pembayaran',
        payment_url TEXT,
        payment_method VARCHAR(64),
        paid_at TIMESTAMPTZ,
        notes TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    const attributionTables = ['consultations', 'clients', 'proposals', 'projects', 'invoices'];
    for (const tbl of attributionTables) {
      await client.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS lead_id VARCHAR(64)`);
      await client.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS marketing_id VARCHAR(64)`);
      await client.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS referral_code VARCHAR(32)`);
      await client.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS referral_source VARCHAR(64)`);
      await client.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS referral_attributed_at TIMESTAMPTZ`);
    }
    await client.query(`ALTER TABLE clients ADD COLUMN IF NOT EXISTS consultation_id VARCHAR(64)`);
    await client.query(`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS paid_amount NUMERIC`);
    await client.query(`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS refunded_amount NUMERIC`);

    // Activity Logs table
    await client.query(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id VARCHAR(64) PRIMARY KEY,
        timestamp TIMESTAMPTZ DEFAULT NOW(),
        "user" VARCHAR(128) NOT NULL,
        module VARCHAR(64) NOT NULL,
        action VARCHAR(128) NOT NULL,
        details TEXT
      );
    `);

    // Orders (ArtoPay payment gateway orders) table
    await client.query(`
      CREATE TABLE IF NOT EXISTS orders (
        order_id VARCHAR(64) PRIMARY KEY,
        customer_name VARCHAR(255) NOT NULL,
        customer_email VARCHAR(255) NOT NULL,
        customer_phone VARCHAR(64),
        items JSONB NOT NULL,
        base_amount NUMERIC NOT NULL,
        unique_code INT NOT NULL,
        gross_amount NUMERIC NOT NULL,
        currency VARCHAR(8) DEFAULT 'IDR',
        status VARCHAR(32) NOT NULL,
        payment_id VARCHAR(64),
        payment_url TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        expires_at TIMESTAMPTZ,
        paid_at TIMESTAMPTZ,
        payment_method VARCHAR(64),
        dispute_reason TEXT,
        notes TEXT
      );
    `);

    // Processed Webhook Events (Idempotency) table
    await client.query(`
      CREATE TABLE IF NOT EXISTS processed_events (
        event_key VARCHAR(128) PRIMARY KEY,
        processed_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Demo Access & Admin Approval Requests table (idempotent migration)
    await client.query(`
      CREATE TABLE IF NOT EXISTS demo_access_requests (
        id VARCHAR(64) PRIMARY KEY,
        lead_id VARCHAR(64) NOT NULL,
        full_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        whatsapp VARCHAR(64) NOT NULL,
        business_name VARCHAR(255) NOT NULL,
        business_category VARCHAR(128),
        business_website TEXT,
        selected_service VARCHAR(128) NOT NULL,
        customer_notes TEXT,
        demo_id VARCHAR(64) NOT NULL,
        demo_name VARCHAR(255) NOT NULL,
        demo_slug VARCHAR(128) NOT NULL,
        demo_url TEXT,
        approval_status VARCHAR(32) NOT NULL DEFAULT 'Pending Approval',
        access_status VARCHAR(32) NOT NULL DEFAULT 'Not Granted',
        pipeline_status VARCHAR(64) NOT NULL DEFAULT 'New Demo Request',
        sales_pic VARCHAR(128),
        access_grant_token_hash VARCHAR(128),
        registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        reviewed_at TIMESTAMPTZ,
        reviewed_by VARCHAR(255),
        approved_at TIMESTAMPTZ,
        approved_by VARCHAR(255),
        rejected_at TIMESTAMPTZ,
        rejected_by VARCHAR(255),
        rejection_reason TEXT,
        granted_at TIMESTAMPTZ,
        expires_at TIMESTAMPTZ,
        revoked_at TIMESTAMPTZ,
        revoked_by VARCHAR(255),
        revoke_reason TEXT,
        first_accessed_at TIMESTAMPTZ,
        last_accessed_at TIMESTAMPTZ,
        total_access_count INT NOT NULL DEFAULT 0,
        admin_notes JSONB DEFAULT '[]'::jsonb,
        approval_history JSONB DEFAULT '[]'::jsonb,
        extensions JSONB DEFAULT '[]'::jsonb,
        customer_notification JSONB DEFAULT '{}'::jsonb,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_requests_approval_status ON demo_access_requests (approval_status);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_requests_access_status ON demo_access_requests (access_status);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_requests_lead_id ON demo_access_requests (lead_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_requests_demo_slug ON demo_access_requests (demo_slug);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_requests_registered_at ON demo_access_requests (registered_at DESC);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_requests_id_slug ON demo_access_requests (id, demo_slug);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_requests_approval_reg ON demo_access_requests (approval_status, registered_at DESC);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_requests_email_slug ON demo_access_requests (LOWER(email), demo_slug);`);

    // Idempotent column additions for Private Demo Access Code lifecycle & customer notes
    const demoReqAlterStatements = [
      `ALTER TABLE demo_access_requests ADD COLUMN IF NOT EXISTS customer_notes TEXT`,
      `ALTER TABLE demo_access_requests ADD COLUMN IF NOT EXISTS code_status VARCHAR(32) NOT NULL DEFAULT 'Not Issued'`,
      `ALTER TABLE demo_access_requests ADD COLUMN IF NOT EXISTS active_code_id VARCHAR(64)`,
      `ALTER TABLE demo_access_requests ADD COLUMN IF NOT EXISTS code_issued_at TIMESTAMPTZ`,
      `ALTER TABLE demo_access_requests ADD COLUMN IF NOT EXISTS code_expires_at TIMESTAMPTZ`,
      `ALTER TABLE demo_access_requests ADD COLUMN IF NOT EXISTS code_redeemed_at TIMESTAMPTZ`,
      `ALTER TABLE demo_access_requests ADD COLUMN IF NOT EXISTS demo_access_started_at TIMESTAMPTZ`,
      `ALTER TABLE demo_access_requests ADD COLUMN IF NOT EXISTS demo_duration_hours INT NOT NULL DEFAULT 168`,
      `ALTER TABLE demo_access_requests ADD COLUMN IF NOT EXISTS active_session_id VARCHAR(64)`,
    ];
    for (const stmt of demoReqAlterStatements) {
      await client.query(stmt);
    }

    // Safe partial unique index preventing concurrent duplicate pending requests per (lead_id, demo_slug)
    await client.query(`SAVEPOINT sp_demo_req_unique_pending`);
    try {
      await client.query(
        `CREATE UNIQUE INDEX IF NOT EXISTS idx_demo_requests_unique_pending
         ON demo_access_requests (lead_id, LOWER(demo_slug))
         WHERE approval_status IN ('Pending Approval', 'Under Review')`
      );
      await client.query(`RELEASE SAVEPOINT sp_demo_req_unique_pending`);
    } catch (idxErr: any) {
      await client.query(`ROLLBACK TO SAVEPOINT sp_demo_req_unique_pending`);
      await client.query(`RELEASE SAVEPOINT sp_demo_req_unique_pending`);
      console.warn(
        '[PostgreSQL] Non-fatal warning creating idx_demo_requests_unique_pending (existing duplicates may be present):',
        idxErr?.code || '',
        idxErr?.message
      );
    }

    // Normalized Private Demo Access Codes table (Stores salted SHA-256 hash ONLY — never plaintext)
    await client.query(`
      CREATE TABLE IF NOT EXISTS demo_access_codes (
        id VARCHAR(64) PRIMARY KEY,
        request_id VARCHAR(64) NOT NULL,
        lead_id VARCHAR(64) NOT NULL,
        demo_id VARCHAR(64) NOT NULL,
        demo_slug VARCHAR(128) NOT NULL,
        email VARCHAR(255) NOT NULL,
        code_hash VARCHAR(128) NOT NULL,
        code_salt VARCHAR(64) NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'Active',
        issued_by VARCHAR(255) NOT NULL,
        issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ,
        redeemed_at TIMESTAMPTZ,
        revoked_at TIMESTAMPTZ,
        note TEXT,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    await client.query(`ALTER TABLE demo_access_codes ALTER COLUMN expires_at DROP NOT NULL;`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_codes_request_id ON demo_access_codes (request_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_codes_demo_slug ON demo_access_codes (demo_slug);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_codes_status ON demo_access_codes (status);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_codes_slug_status_expires ON demo_access_codes (demo_slug, status, expires_at);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_codes_req_status ON demo_access_codes (request_id, status);`);

    // Normalized Private Demo Access Sessions table (Activated ONLY upon valid code redemption)
    await client.query(`
      CREATE TABLE IF NOT EXISTS demo_access_sessions (
        id VARCHAR(64) PRIMARY KEY,
        request_id VARCHAR(64) NOT NULL,
        lead_id VARCHAR(64) NOT NULL,
        code_id VARCHAR(64) NOT NULL,
        demo_id VARCHAR(64) NOT NULL,
        demo_slug VARCHAR(128) NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'Active',
        started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL,
        last_accessed_at TIMESTAMPTZ,
        revoked_at TIMESTAMPTZ,
        access_count INT NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_sessions_request_id ON demo_access_sessions (request_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_sessions_demo_slug ON demo_access_sessions (demo_slug);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_sessions_status ON demo_access_sessions (status);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_sessions_id_status_expires ON demo_access_sessions (id, status, expires_at);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_sessions_req_slug_status ON demo_access_sessions (request_id, demo_slug, status);`);

    // Owner/Sales Quick Demo Codes table (Strictly generated single-use "DEMOSDI###")
    await client.query(`
      CREATE TABLE IF NOT EXISTS owner_demo_codes (
        id VARCHAR(64) PRIMARY KEY,
        code VARCHAR(32) UNIQUE NOT NULL,
        status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
        created_by_email VARCHAR(255) NOT NULL,
        created_by_name VARCHAR(255) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ,
        demo_category VARCHAR(64),
        demo_category_label VARCHAR(255),
        customer_name VARCHAR(255),
        customer_email VARCHAR(255),
        customer_whatsapp VARCHAR(64),
        customer_business VARCHAR(255),
        lead_id VARCHAR(64),
        demo_request_id VARCHAR(64),
        revoked_at TIMESTAMPTZ,
        revoked_by VARCHAR(255),
        revoked_reason TEXT,
        used_at TIMESTAMPTZ,
        used_by_name VARCHAR(255),
        used_by_email VARCHAR(255),
        used_by_whatsapp VARCHAR(64),
        used_by_business VARCHAR(255),
        used_demo_id VARCHAR(64),
        used_demo_slug VARCHAR(128),
        used_demo_name VARCHAR(255),
        used_request_id VARCHAR(64),
        used_lead_id VARCHAR(64),
        used_session_id VARCHAR(64),
        demo_access_status VARCHAR(32),
        source_type VARCHAR(32),
        scope VARCHAR(24),
        idempotency_key VARCHAR(128),
        notes TEXT,
        marketing_id VARCHAR(64),
        referral_code VARCHAR(32),
        is_multi_use BOOLEAN NOT NULL DEFAULT false,
        usage_count INT NOT NULL DEFAULT 0,
        last_used_at TIMESTAMPTZ,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS demo_category VARCHAR(64);`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS demo_category_label VARCHAR(255);`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS customer_name VARCHAR(255);`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS customer_email VARCHAR(255);`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS customer_whatsapp VARCHAR(64);`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS customer_business VARCHAR(255);`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS lead_id VARCHAR(64);`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS demo_request_id VARCHAR(64);`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS revoked_by VARCHAR(255);`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS revoked_reason TEXT;`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS source_type VARCHAR(32);`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS scope VARCHAR(24);`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(128);`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS notes TEXT;`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS marketing_id VARCHAR(64);`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS referral_code VARCHAR(32);`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS is_multi_use BOOLEAN NOT NULL DEFAULT false;`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS usage_count INT NOT NULL DEFAULT 0;`);
    await client.query(`ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMPTZ;`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_status ON owner_demo_codes (status);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_created_at ON owner_demo_codes (created_at DESC);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_code_status ON owner_demo_codes (code, status);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_status_expires ON owner_demo_codes (status, expires_at);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_demo_category ON owner_demo_codes (demo_category);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_lead_id ON owner_demo_codes (lead_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_demo_request_id ON owner_demo_codes (demo_request_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_source_type ON owner_demo_codes (source_type);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_marketing_id ON owner_demo_codes (marketing_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_referral_code ON owner_demo_codes (referral_code);`);
    await client.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_owner_demo_codes_idempotency_key ON owner_demo_codes (idempotency_key) WHERE idempotency_key IS NOT NULL;`);

    // Structured Audit Log for all Private Demo Access verification, grants, denials, and logouts
    await client.query(`
      CREATE TABLE IF NOT EXISTS demo_access_audit_logs (
        id VARCHAR(64) PRIMARY KEY,
        code_ref VARCHAR(64),
        access_path VARCHAR(32) NOT NULL DEFAULT 'UNKNOWN',
        customer_name VARCHAR(255),
        customer_email VARCHAR(255),
        lead_id VARCHAR(64),
        request_id VARCHAR(64),
        demo_id VARCHAR(64),
        demo_slug VARCHAR(128) NOT NULL,
        verification_status VARCHAR(32) NOT NULL,
        reason VARCHAR(128),
        session_id VARCHAR(64),
        session_expires_at TIMESTAMPTZ,
        accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_audit_accessed_at ON demo_access_audit_logs (accessed_at DESC);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_audit_slug_accessed ON demo_access_audit_logs (demo_slug, accessed_at DESC);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_demo_audit_lead_id ON demo_access_audit_logs (lead_id);`);

    // Admin Dashboard persistent sessions table (shared across all serverless instances)
    await client.query(`
      CREATE TABLE IF NOT EXISTS admin_sessions (
        id VARCHAR(64) PRIMARY KEY,
        admin_email VARCHAR(255) NOT NULL,
        admin_name VARCHAR(255) NOT NULL,
        role VARCHAR(32) NOT NULL DEFAULT 'admin',
        token_hash VARCHAR(128) UNIQUE NOT NULL,
        credential_version INT NOT NULL DEFAULT 1,
        ip_address VARCHAR(128),
        user_agent TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL,
        last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        revoked_at TIMESTAMPTZ,
        revoke_reason VARCHAR(128)
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_admin_sessions_token_hash ON admin_sessions (token_hash);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_admin_sessions_email ON admin_sessions (admin_email);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions (expires_at);`);

    // Client Portal persistent sessions table (shared across serverless instances, hash-only tokens)
    await client.query(`
      CREATE TABLE IF NOT EXISTS portal_sessions (
        id VARCHAR(64) PRIMARY KEY,
        client_id VARCHAR(64) NOT NULL,
        token_hash VARCHAR(128) UNIQUE NOT NULL,
        auth_method VARCHAR(32) NOT NULL DEFAULT 'portal_code',
        ip_address VARCHAR(128),
        user_agent TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL,
        last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        revoked_at TIMESTAMPTZ,
        revoke_reason VARCHAR(128)
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_portal_sessions_token_hash ON portal_sessions (token_hash);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_portal_sessions_client_id ON portal_sessions (client_id);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_portal_sessions_expires_at ON portal_sessions (expires_at);`);

    // Permanent Media Assets table (stores Supabase Storage / legacy public URLs & metadata ONLY — never binary blobs)
    await client.query(`
      CREATE TABLE IF NOT EXISTS media_assets (
        id VARCHAR(64) PRIMARY KEY,
        category VARCHAR(32) NOT NULL,
        entity_key VARCHAR(128),
        original_filename VARCHAR(255) NOT NULL,
        object_key TEXT NOT NULL,
        variant_keys JSONB NOT NULL DEFAULT '[]'::jsonb,
        url TEXT NOT NULL,
        variants JSONB NOT NULL DEFAULT '{}'::jsonb,
        mime_type VARCHAR(64) NOT NULL,
        size_bytes INT NOT NULL,
        original_size_bytes INT,
        width INT,
        height INT,
        storage_provider VARCHAR(32) NOT NULL,
        optimized_to_webp BOOLEAN NOT NULL DEFAULT true,
        uploaded_by VARCHAR(255),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_media_assets_category ON media_assets (category);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_media_assets_entity_key ON media_assets (entity_key);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_media_assets_created_at ON media_assets (created_at DESC);`);

    // Marketing Accounts table (Referral marketers & isolated login credentials)
    await client.query(`
      CREATE TABLE IF NOT EXISTS marketing_accounts (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        whatsapp VARCHAR(64) NOT NULL DEFAULT '',
        referral_code VARCHAR(32) UNIQUE NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'active',
        password_hash TEXT NOT NULL,
        password_salt VARCHAR(64) NOT NULL,
        notes TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_marketing_accounts_code ON marketing_accounts (referral_code);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_marketing_accounts_status ON marketing_accounts (status);`);

    // Marketing Referral Events table (Clicks, Demo Registrations, Lead Submissions)
    await client.query(`
      CREATE TABLE IF NOT EXISTS marketing_referrals (
        id VARCHAR(64) PRIMARY KEY,
        marketing_id VARCHAR(64) NOT NULL,
        referral_code VARCHAR(32) NOT NULL,
        event_type VARCHAR(32) NOT NULL,
        lead_id VARCHAR(64),
        demo_slug VARCHAR(128),
        source_page TEXT,
        landing_page TEXT,
        visitor_key VARCHAR(128),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_marketing_referrals_mkt_id ON marketing_referrals (marketing_id, created_at DESC);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_marketing_referrals_code ON marketing_referrals (referral_code);`);

    // Marketing Commissions table (10% net payment received, strictly idempotent via transaction_ref)
    await client.query(`
      CREATE TABLE IF NOT EXISTS marketing_commissions (
        id VARCHAR(64) PRIMARY KEY,
        marketing_id VARCHAR(64) NOT NULL,
        referral_code VARCHAR(32) NOT NULL,
        lead_id VARCHAR(64),
        client_id VARCHAR(64),
        client_name VARCHAR(255),
        project_id VARCHAR(64),
        invoice_id VARCHAR(64),
        order_id VARCHAR(64),
        transaction_ref VARCHAR(128) UNIQUE NOT NULL,
        payment_stage_label VARCHAR(128),
        gross_transaction_amount NUMERIC NOT NULL DEFAULT 0,
        net_payment_received NUMERIC NOT NULL DEFAULT 0,
        commission_rate NUMERIC NOT NULL DEFAULT 10,
        commission_amount NUMERIC NOT NULL DEFAULT 0,
        status VARCHAR(32) NOT NULL DEFAULT 'Pending',
        payment_id VARCHAR(64),
        notes TEXT,
        approved_at TIMESTAMPTZ,
        approved_by VARCHAR(255),
        paid_at TIMESTAMPTZ,
        cancelled_at TIMESTAMPTZ,
        cancel_reason TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_marketing_commissions_mkt_id ON marketing_commissions (marketing_id, created_at DESC);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_marketing_commissions_status ON marketing_commissions (status);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_marketing_commissions_invoice_id ON marketing_commissions (invoice_id);`);

    // Marketing Commission Payments table (Payout batches)
    await client.query(`
      CREATE TABLE IF NOT EXISTS marketing_commission_payments (
        id VARCHAR(64) PRIMARY KEY,
        marketing_id VARCHAR(64) NOT NULL,
        marketing_name VARCHAR(255) NOT NULL,
        commission_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
        amount NUMERIC NOT NULL,
        payment_date VARCHAR(64) NOT NULL,
        payment_method VARCHAR(128) NOT NULL,
        reference_number VARCHAR(128),
        notes TEXT,
        paid_by VARCHAR(255) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_marketing_payments_mkt_id ON marketing_commission_payments (marketing_id, created_at DESC);`);

    // Central Command Center: Staff Users & Role Management
    await client.query(`
      CREATE TABLE IF NOT EXISTS admin_users (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        role VARCHAR(32) NOT NULL DEFAULT 'ADMIN',
        status VARCHAR(32) NOT NULL DEFAULT 'active',
        password_hash TEXT NOT NULL,
        password_salt VARCHAR(64) NOT NULL,
        phone VARCHAR(64),
        department VARCHAR(128),
        last_login_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_admin_users_role ON admin_users (role);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_admin_users_status ON admin_users (status);`);

    await client.query(`
      CREATE TABLE IF NOT EXISTS role_permissions (
        role VARCHAR(32) PRIMARY KEY,
        label VARCHAR(128) NOT NULL,
        description TEXT,
        permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
        is_system_immutable BOOLEAN NOT NULL DEFAULT false,
        updated_by VARCHAR(255),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Extend admin_sessions, clients, projects, and notifications safely
    await client.query(`ALTER TABLE admin_sessions ADD COLUMN IF NOT EXISTS user_id VARCHAR(64);`);
    await client.query(`ALTER TABLE admin_sessions ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '[]'::jsonb;`);
    await client.query(`ALTER TABLE clients ADD COLUMN IF NOT EXISTS last_portal_access_at TIMESTAMPTZ;`);
    await client.query(`ALTER TABLE clients ADD COLUMN IF NOT EXISTS login_history JSONB DEFAULT '[]'::jsonb;`);
    await client.query(`ALTER TABLE projects ADD COLUMN IF NOT EXISTS stage VARCHAR(32);`);
    await client.query(`ALTER TABLE admin_notifications ADD COLUMN IF NOT EXISTS priority VARCHAR(32) DEFAULT 'normal';`);
    await client.query(`ALTER TABLE admin_notifications ADD COLUMN IF NOT EXISTS link_url TEXT;`);
    await client.query(`ALTER TABLE admin_notifications ADD COLUMN IF NOT EXISTS entity_type VARCHAR(64);`);
    await client.query(`ALTER TABLE admin_notifications ADD COLUMN IF NOT EXISTS entity_id VARCHAR(64);`);

    // Impersonation Sessions (Super Admin View as Client Audit Trail)
    await client.query(`
      CREATE TABLE IF NOT EXISTS impersonation_sessions (
        id VARCHAR(64) PRIMARY KEY,
        token_hash VARCHAR(128) UNIQUE NOT NULL,
        super_admin_email VARCHAR(255) NOT NULL,
        super_admin_name VARCHAR(255) NOT NULL,
        client_id VARCHAR(64) NOT NULL,
        client_name VARCHAR(255) NOT NULL,
        client_company VARCHAR(255),
        started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL,
        ended_at TIMESTAMPTZ,
        ended_reason VARCHAR(64),
        activities JSONB NOT NULL DEFAULT '[]'::jsonb
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_impersonation_client_id ON impersonation_sessions (client_id, started_at DESC);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_impersonation_token_hash ON impersonation_sessions (token_hash);`);

    // Global Support Tickets & Conversation Messages
    await client.query(`
      CREATE TABLE IF NOT EXISTS support_tickets (
        id VARCHAR(64) PRIMARY KEY,
        ticket_number VARCHAR(64) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        company VARCHAR(255),
        phone VARCHAR(64),
        client_id VARCHAR(64),
        project_id VARCHAR(64),
        lead_id VARCHAR(64),
        category VARCHAR(64) NOT NULL,
        subject VARCHAR(255) NOT NULL,
        description TEXT NOT NULL,
        priority VARCHAR(32) NOT NULL DEFAULT 'Normal',
        status VARCHAR(32) NOT NULL DEFAULT 'Submitted',
        assigned_to VARCHAR(128),
        taken_over_by VARCHAR(128),
        first_response_at TIMESTAMPTZ,
        resolved_at TIMESTAMPTZ,
        closed_at TIMESTAMPTZ,
        attachment_meta JSONB,
        source VARCHAR(32) NOT NULL DEFAULT 'floating_support',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets (status);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_support_tickets_priority ON support_tickets (priority);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_support_tickets_email ON support_tickets (email);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_support_tickets_client_id ON support_tickets (client_id);`);

    await client.query(`
      CREATE TABLE IF NOT EXISTS support_ticket_messages (
        id VARCHAR(64) PRIMARY KEY,
        ticket_id VARCHAR(64) NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
        sender_type VARCHAR(32) NOT NULL,
        sender_name VARCHAR(255) NOT NULL,
        sender_role VARCHAR(64),
        message TEXT NOT NULL,
        is_internal BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_support_messages_ticket_id ON support_ticket_messages (ticket_id, created_at ASC);`);

    // System Health Incidents
    await client.query(`
      CREATE TABLE IF NOT EXISTS system_incidents (
        id VARCHAR(64) PRIMARY KEY,
        severity VARCHAR(32) NOT NULL DEFAULT 'warning',
        service VARCHAR(128) NOT NULL,
        message TEXT NOT NULL,
        details TEXT,
        resolved BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        resolved_at TIMESTAMPTZ
      );
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_system_incidents_resolved ON system_incidents (resolved, created_at DESC);`);

    await client.query(
      `INSERT INTO app_state (key, value, updated_at)
       VALUES ('db_schema_version', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [JSON.stringify({ version: DB_SCHEMA_VERSION })]
    );

    await client.query('COMMIT');
    console.log('[PostgreSQL] Database schema verified & ready.');
    return true;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {}
    initializeDatabaseSchemaPromise = null;
    console.error('[PostgreSQL] Failed to initialize schema:', err);
    throw err;
  } finally {
    client.release();
  }
  })();

  return initializeDatabaseSchemaPromise;
}

let adminSessionsSchemaPromise: Promise<boolean> | null = null;

export async function ensureAdminSessionsTable(): Promise<boolean> {
  if (!pool) return false;
  if (!adminSessionsSchemaPromise) {
    adminSessionsSchemaPromise = (async () => {
      try {
        await pool!.query(`
          CREATE TABLE IF NOT EXISTS admin_sessions (
            id VARCHAR(64) PRIMARY KEY,
            admin_email VARCHAR(255) NOT NULL,
            admin_name VARCHAR(255) NOT NULL,
            role VARCHAR(32) NOT NULL DEFAULT 'admin',
            token_hash VARCHAR(128) UNIQUE NOT NULL,
            credential_version INT NOT NULL DEFAULT 1,
            ip_address VARCHAR(128),
            user_agent TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            expires_at TIMESTAMPTZ NOT NULL,
            last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            revoked_at TIMESTAMPTZ,
            revoke_reason VARCHAR(128)
          );
        `);
        await pool!.query(`ALTER TABLE admin_sessions ADD COLUMN IF NOT EXISTS user_id VARCHAR(64);`);
        await pool!.query(`ALTER TABLE admin_sessions ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '[]'::jsonb;`);
        await pool!.query(`CREATE INDEX IF NOT EXISTS idx_admin_sessions_token_hash ON admin_sessions (token_hash);`);
        await pool!.query(`CREATE INDEX IF NOT EXISTS idx_admin_sessions_email ON admin_sessions (admin_email);`);
        await pool!.query(`CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions (expires_at);`);
        return true;
      } catch (err: any) {
        adminSessionsSchemaPromise = null;
        console.error('[PostgreSQL] Failed ensuring admin_sessions table:', err.message);
        return false;
      }
    })();
  }
  return adminSessionsSchemaPromise;
}

let portalSessionsSchemaPromise: Promise<boolean> | null = null;

export async function ensurePortalSessionsTable(): Promise<boolean> {
  if (!pool) return false;
  if (!portalSessionsSchemaPromise) {
    portalSessionsSchemaPromise = (async () => {
      try {
        await pool!.query(`
          CREATE TABLE IF NOT EXISTS portal_sessions (
            id VARCHAR(64) PRIMARY KEY,
            client_id VARCHAR(64) NOT NULL,
            token_hash VARCHAR(128) UNIQUE NOT NULL,
            auth_method VARCHAR(32) NOT NULL DEFAULT 'portal_code',
            ip_address VARCHAR(128),
            user_agent TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            expires_at TIMESTAMPTZ NOT NULL,
            last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            revoked_at TIMESTAMPTZ,
            revoke_reason VARCHAR(128)
          );
        `);
        await pool!.query(`CREATE INDEX IF NOT EXISTS idx_portal_sessions_token_hash ON portal_sessions (token_hash);`);
        await pool!.query(`CREATE INDEX IF NOT EXISTS idx_portal_sessions_client_id ON portal_sessions (client_id);`);
        await pool!.query(`CREATE INDEX IF NOT EXISTS idx_portal_sessions_expires_at ON portal_sessions (expires_at);`);
        return true;
      } catch (err: any) {
        portalSessionsSchemaPromise = null;
        console.error('[PostgreSQL] Failed ensuring portal_sessions table:', err.message);
        return false;
      }
    })();
  }
  return portalSessionsSchemaPromise;
}

/**
 * Migration helper: Imports initial data from local JSON into PostgreSQL if PostgreSQL tables are empty.
 */
export async function seedPostgresFromJson(adminData: any, orders: any[], processedEvents: string[]): Promise<void> {
  if (!pool) return;
  const client = await pool.connect();
  try {
    const res = await client.query('SELECT COUNT(*) as count FROM app_state WHERE key = $1', ['admin_store']);
    const count = parseInt(res.rows[0].count, 10);
    if (count === 0 && adminData) {
      console.log('[PostgreSQL] Seeding PostgreSQL with existing store state...');
      await client.query(
        'INSERT INTO app_state (key, value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()',
        ['admin_store', JSON.stringify(adminData)]
      );

      // Seed orders
      if (Array.isArray(orders) && orders.length > 0) {
        for (const ord of orders) {
          await client.query(
            `INSERT INTO orders (
              order_id, customer_name, customer_email, customer_phone, items,
              base_amount, unique_code, gross_amount, currency, status,
              payment_id, payment_url, created_at, expires_at, paid_at, payment_method, dispute_reason, notes
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
            ON CONFLICT (order_id) DO NOTHING`,
            [
              ord.orderId, ord.customerName, ord.customerEmail, ord.customerPhone || null, JSON.stringify(ord.items || []),
              ord.baseAmount, ord.uniqueCode, ord.grossAmount, ord.currency || 'IDR', ord.status,
              ord.paymentId || null, ord.paymentUrl || null, ord.createdAt || new Date().toISOString(), ord.expiresAt || null,
              ord.paidAt || null, ord.paymentMethod || null, ord.disputeReason || null, ord.notes || null
            ]
          );
        }
      }

      // Seed processed events
      if (Array.isArray(processedEvents) && processedEvents.length > 0) {
        for (const evt of processedEvents) {
          await client.query(
            'INSERT INTO processed_events (event_key, processed_at) VALUES ($1, NOW()) ON CONFLICT (event_key) DO NOTHING',
            [evt]
          );
        }
      }

      // Seed individual tables if available
      await syncNormalizedTables(adminData, client);

      console.log('[PostgreSQL] Seed complete.');
    }
  } catch (err) {
    console.error('[PostgreSQL] Error in seedPostgresFromJson:', err);
  } finally {
    client.release();
  }
}

/**
 * Synchronizes normalized relational tables from an adminData state snapshot.
 */
export async function syncNormalizedTables(adminData: any, existingClient?: pg.PoolClient): Promise<void> {
  if (!pool || !adminData) return;
  const client = existingClient || (await pool.connect());
  const shouldRelease = !existingClient;

  try {
    // 1. Leads & Normalized Lead Activities
    if (Array.isArray(adminData.leads)) {
      for (const lead of adminData.leads) {
        await upsertLeadRowWithClient(client, lead);
        await syncLeadActivitiesWithClient(client, lead);
      }
    }

    // 1.5 Admin Notifications (guard lead_id FK against deleted leads)
    const activeLeadIds = new Set(
      Array.isArray(adminData.leads) ? adminData.leads.map((l: any) => l?.id).filter(Boolean) : []
    );
    if (Array.isArray(adminData.notifications)) {
      for (const notif of adminData.notifications.slice(0, 100)) {
        const safeLeadId = notif.leadId && activeLeadIds.has(notif.leadId) ? notif.leadId : null;
        await client.query(`
          INSERT INTO admin_notifications (
            id, type, title, message, lead_id, lead_name, service_interest, lead_source, read, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT (id) DO UPDATE SET
            lead_id = EXCLUDED.lead_id,
            read = EXCLUDED.read
        `, [
          notif.id,
          notif.type || 'new_lead',
          notif.title,
          notif.message,
          safeLeadId,
          notif.leadName || null,
          notif.serviceInterest || null,
          notif.leadSource || null,
          Boolean(notif.read),
          notif.createdAt || new Date().toISOString(),
        ]);
      }
    }

    // 2. Consultations
    if (Array.isArray(adminData.consultations)) {
      for (const cons of adminData.consultations) {
        await client.query(`
          INSERT INTO consultations (
            id, name, email, phone, company, category, category_name, budget, budget_range,
            message, priority, status, consultation_date, consultation_notes, assigned_to,
            lead_id, marketing_id, referral_code, referral_source, referral_attributed_at,
            client_id, proposal_id, project_id, history, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26)
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            email = EXCLUDED.email,
            phone = EXCLUDED.phone,
            company = EXCLUDED.company,
            priority = EXCLUDED.priority,
            status = EXCLUDED.status,
            consultation_date = EXCLUDED.consultation_date,
            consultation_notes = EXCLUDED.consultation_notes,
            assigned_to = EXCLUDED.assigned_to,
            lead_id = EXCLUDED.lead_id,
            marketing_id = EXCLUDED.marketing_id,
            referral_code = EXCLUDED.referral_code,
            referral_source = EXCLUDED.referral_source,
            referral_attributed_at = EXCLUDED.referral_attributed_at,
            client_id = EXCLUDED.client_id,
            proposal_id = EXCLUDED.proposal_id,
            project_id = EXCLUDED.project_id,
            history = EXCLUDED.history,
            updated_at = EXCLUDED.updated_at
        `, [
          cons.id, cons.name, cons.email || null, cons.phone, cons.company || null,
          cons.category || null, cons.categoryName || null, cons.budget || null, cons.budgetRange || null,
          cons.message || null, cons.priority || 'Sedang', cons.status || 'Baru Masuk',
          cons.consultationDate || null, cons.consultationNotes || null, cons.assignedTo || null,
          cons.leadId || null, cons.marketingId || null, cons.referralCode || null, cons.referralSource || null, cons.referralAttributedAt || null,
          cons.clientId || null, cons.proposalId || null, cons.projectId || null,
          JSON.stringify(cons.history || []), cons.createdAt || new Date().toISOString(), cons.updatedAt || new Date().toISOString()
        ]);
      }
    }

    // 3. Clients
    if (Array.isArray(adminData.clients)) {
      for (const c of adminData.clients) {
        await client.query(`
          INSERT INTO clients (
            id, name, company, email, phone, industry, type, address, portal_access_code,
            total_value, projects_count, notes, meetings,
            lead_id, consultation_id, marketing_id, referral_code, referral_source, referral_attributed_at,
            created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            company = EXCLUDED.company,
            email = EXCLUDED.email,
            phone = EXCLUDED.phone,
            industry = EXCLUDED.industry,
            type = EXCLUDED.type,
            address = EXCLUDED.address,
            total_value = EXCLUDED.total_value,
            projects_count = EXCLUDED.projects_count,
            notes = EXCLUDED.notes,
            meetings = EXCLUDED.meetings,
            lead_id = EXCLUDED.lead_id,
            consultation_id = EXCLUDED.consultation_id,
            marketing_id = EXCLUDED.marketing_id,
            referral_code = EXCLUDED.referral_code,
            referral_source = EXCLUDED.referral_source,
            referral_attributed_at = EXCLUDED.referral_attributed_at,
            updated_at = EXCLUDED.updated_at
        `, [
          c.id, c.name, c.company, c.email, c.phone, c.industry || null, c.type || 'Calon Klien',
          c.address || null, c.portalAccessCode, c.totalValue || 0, c.projectsCount || 0,
          c.notes || null, JSON.stringify(c.meetings || []),
          c.leadId || null, c.consultationId || null, c.marketingId || null, c.referralCode || null, c.referralSource || null, c.referralAttributedAt || null,
          c.createdAt || new Date().toISOString(), c.updatedAt || new Date().toISOString()
        ]);
      }
    }

    // 4. Proposals
    if (Array.isArray(adminData.proposals)) {
      for (const prop of adminData.proposals) {
        await client.query(`
          INSERT INTO proposals (
            id, consultation_id, lead_id, marketing_id, referral_code, referral_source, referral_attributed_at,
            client_id, client_name, client_company, title, summary,
            scope_of_work, deliverables, tech_stack, total_price, payment_terms, timeline,
            estimated_start_date, status, revisions_count, revisions_history, approved_at,
            rejection_reason, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26)
          ON CONFLICT (id) DO UPDATE SET
            title = EXCLUDED.title,
            summary = EXCLUDED.summary,
            scope_of_work = EXCLUDED.scope_of_work,
            deliverables = EXCLUDED.deliverables,
            tech_stack = EXCLUDED.tech_stack,
            total_price = EXCLUDED.total_price,
            payment_terms = EXCLUDED.payment_terms,
            timeline = EXCLUDED.timeline,
            status = EXCLUDED.status,
            revisions_count = EXCLUDED.revisions_count,
            revisions_history = EXCLUDED.revisions_history,
            approved_at = EXCLUDED.approved_at,
            rejection_reason = EXCLUDED.rejection_reason,
            lead_id = EXCLUDED.lead_id,
            marketing_id = EXCLUDED.marketing_id,
            referral_code = EXCLUDED.referral_code,
            referral_source = EXCLUDED.referral_source,
            referral_attributed_at = EXCLUDED.referral_attributed_at,
            updated_at = EXCLUDED.updated_at
        `, [
          prop.id, prop.consultationId || null,
          prop.leadId || null, prop.marketingId || null, prop.referralCode || null, prop.referralSource || null, prop.referralAttributedAt || null,
          prop.clientId, prop.clientName, prop.clientCompany || null,
          prop.title, prop.summary || null, JSON.stringify(prop.scopeOfWork || []), JSON.stringify(prop.deliverables || []),
          JSON.stringify(prop.techStack || []), prop.totalPrice, JSON.stringify(prop.paymentTerms || {}),
          prop.timeline || null, prop.estimatedStartDate || null, prop.status || 'Draft', prop.revisionsCount || 0,
          JSON.stringify(prop.revisionsHistory || []), prop.approvedAt || null, prop.rejectionReason || null,
          prop.createdAt || new Date().toISOString(), prop.updatedAt || new Date().toISOString()
        ]);
      }
    }

    // 5. Projects
    if (Array.isArray(adminData.projects)) {
      for (const p of adminData.projects) {
        await client.query(`
          INSERT INTO projects (
            id, name, client_id, client_name, client_email, proposal_id,
            lead_id, marketing_id, referral_code, referral_source, referral_attributed_at,
            pic, team_members, start_date, deadline, progress_percentage, status, milestones, tasks, revisions,
            files, activity_log, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            pic = EXCLUDED.pic,
            team_members = EXCLUDED.team_members,
            deadline = EXCLUDED.deadline,
            progress_percentage = EXCLUDED.progress_percentage,
            status = EXCLUDED.status,
            milestones = EXCLUDED.milestones,
            tasks = EXCLUDED.tasks,
            revisions = EXCLUDED.revisions,
            files = EXCLUDED.files,
            activity_log = EXCLUDED.activity_log,
            lead_id = EXCLUDED.lead_id,
            marketing_id = EXCLUDED.marketing_id,
            referral_code = EXCLUDED.referral_code,
            referral_source = EXCLUDED.referral_source,
            referral_attributed_at = EXCLUDED.referral_attributed_at,
            updated_at = EXCLUDED.updated_at
        `, [
          p.id, p.name, p.clientId, p.clientName, p.clientEmail || null, p.proposalId || null,
          p.leadId || null, p.marketingId || null, p.referralCode || null, p.referralSource || null, p.referralAttributedAt || null,
          p.pic || null, JSON.stringify(p.teamMembers || []), p.startDate || null, p.deadline || null,
          p.progressPercentage || 0, p.status || 'Kickoff', JSON.stringify(p.milestones || []),
          JSON.stringify(p.tasks || []), JSON.stringify(p.revisions || []), JSON.stringify(p.files || []),
          JSON.stringify(p.activityLog || []), p.createdAt || new Date().toISOString(), p.updatedAt || new Date().toISOString()
        ]);
      }
    }

    // 6. Invoices
    if (Array.isArray(adminData.invoices)) {
      for (const inv of adminData.invoices) {
        await client.query(`
          INSERT INTO invoices (
            id, invoice_number, project_id, project_name, client_id, client_name, client_email,
            lead_id, marketing_id, referral_code, referral_source, referral_attributed_at,
            title, type, amount, paid_amount, refunded_amount, due_date, status, payment_url, payment_method, paid_at, notes,
            created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25)
          ON CONFLICT (id) DO UPDATE SET
            status = EXCLUDED.status,
            paid_amount = EXCLUDED.paid_amount,
            refunded_amount = EXCLUDED.refunded_amount,
            payment_url = EXCLUDED.payment_url,
            payment_method = EXCLUDED.payment_method,
            paid_at = EXCLUDED.paid_at,
            notes = EXCLUDED.notes,
            lead_id = EXCLUDED.lead_id,
            marketing_id = EXCLUDED.marketing_id,
            referral_code = EXCLUDED.referral_code,
            referral_source = EXCLUDED.referral_source,
            referral_attributed_at = EXCLUDED.referral_attributed_at,
            updated_at = EXCLUDED.updated_at
        `, [
          inv.id, inv.invoiceNumber, inv.projectId || null, inv.projectName || null,
          inv.clientId, inv.clientName, inv.clientEmail || null,
          inv.leadId || null, inv.marketingId || null, inv.referralCode || null, inv.referralSource || null, inv.referralAttributedAt || null,
          inv.title, inv.type,
          inv.amount, inv.paidAmount ?? null, inv.refundedAmount ?? null, inv.dueDate || null, inv.status || 'Menunggu Pembayaran',
          inv.paymentUrl || null, inv.paymentMethod || null, inv.paidAt || null, inv.notes || null,
          inv.createdAt || new Date().toISOString(), inv.updatedAt || new Date().toISOString()
        ]);
      }
    }

    // 7. Activity Logs
    if (Array.isArray(adminData.activityLogs)) {
      for (const log of adminData.activityLogs.slice(0, 50)) {
        await client.query(`
          INSERT INTO activity_logs (id, timestamp, "user", module, action, details)
          VALUES ($1, $2, $3, $4, $5, $6)
          ON CONFLICT (id) DO NOTHING
        `, [
          log.id, log.timestamp || new Date().toISOString(), log.user, log.module, log.action, log.details || null
        ]);
      }
    }

    // 8. Demo Approval & Access Requests
    if (Array.isArray(adminData.demoRegistrations)) {
      for (const req of adminData.demoRegistrations) {
        await client.query(`
          INSERT INTO demo_access_requests (
            id, lead_id, full_name, email, whatsapp, business_name, business_category,
            business_website, selected_service, customer_notes, demo_id, demo_name, demo_slug, demo_url,
            approval_status, access_status, pipeline_status, sales_pic, access_grant_token_hash,
            registered_at, reviewed_at, reviewed_by, approved_at, approved_by,
            rejected_at, rejected_by, rejection_reason, granted_at, expires_at,
            revoked_at, revoked_by, revoke_reason, first_accessed_at, last_accessed_at,
            total_access_count, admin_notes, approval_history, extensions, customer_notification,
            code_status, active_code_id, code_issued_at, code_expires_at, code_redeemed_at,
            demo_access_started_at, demo_duration_hours, active_session_id,
            updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7,
            $8, $9, $10, $11, $12, $13, $14,
            $15, $16, $17, $18, $19,
            $20, $21, $22, $23, $24,
            $25, $26, $27, $28, $29,
            $30, $31, $32, $33, $34,
            $35, $36, $37, $38, $39,
            $40, $41, $42, $43, $44,
            $45, $46, $47,
            NOW()
          )
          ON CONFLICT (id) DO UPDATE SET
            customer_notes = COALESCE(EXCLUDED.customer_notes, demo_access_requests.customer_notes),
            approval_status = EXCLUDED.approval_status,
            access_status = EXCLUDED.access_status,
            pipeline_status = EXCLUDED.pipeline_status,
            sales_pic = EXCLUDED.sales_pic,
            access_grant_token_hash = EXCLUDED.access_grant_token_hash,
            reviewed_at = EXCLUDED.reviewed_at,
            reviewed_by = EXCLUDED.reviewed_by,
            approved_at = EXCLUDED.approved_at,
            approved_by = EXCLUDED.approved_by,
            rejected_at = EXCLUDED.rejected_at,
            rejected_by = EXCLUDED.rejected_by,
            rejection_reason = EXCLUDED.rejection_reason,
            granted_at = EXCLUDED.granted_at,
            expires_at = EXCLUDED.expires_at,
            revoked_at = EXCLUDED.revoked_at,
            revoked_by = EXCLUDED.revoked_by,
            revoke_reason = EXCLUDED.revoke_reason,
            first_accessed_at = EXCLUDED.first_accessed_at,
            last_accessed_at = EXCLUDED.last_accessed_at,
            total_access_count = EXCLUDED.total_access_count,
            admin_notes = EXCLUDED.admin_notes,
            approval_history = EXCLUDED.approval_history,
            extensions = EXCLUDED.extensions,
            customer_notification = EXCLUDED.customer_notification,
            code_status = EXCLUDED.code_status,
            active_code_id = EXCLUDED.active_code_id,
            code_issued_at = EXCLUDED.code_issued_at,
            code_expires_at = EXCLUDED.code_expires_at,
            code_redeemed_at = EXCLUDED.code_redeemed_at,
            demo_access_started_at = EXCLUDED.demo_access_started_at,
            demo_duration_hours = EXCLUDED.demo_duration_hours,
            active_session_id = EXCLUDED.active_session_id,
            updated_at = NOW()
          WHERE NOT (
            demo_access_requests.approval_status = 'Pending Approval'
            AND EXCLUDED.approval_status = 'Approved'
            AND demo_access_requests.approved_at IS NULL
            AND COALESCE((
              SELECT MAX((entry->>'timestamp')::timestamptz)
              FROM jsonb_array_elements(COALESCE(demo_access_requests.approval_history, '[]'::jsonb)) AS entry
              WHERE entry->>'action' = 'Reset to Pending'
                AND (entry->>'timestamp') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T'
            ), demo_access_requests.updated_at) >= COALESCE(EXCLUDED.approved_at, '-infinity'::timestamptz)
          )
        `, [
          req.id,
          req.leadId,
          req.fullName,
          req.email,
          req.whatsapp,
          req.businessName,
          req.businessCategory || null,
          req.businessWebsite || null,
          req.selectedService || 'Website Development',
          req.customerNotes || null,
          req.demoId,
          req.demoName,
          req.demoSlug,
          req.demoUrl || null,
          req.approvalStatus || 'Pending Approval',
          req.accessStatus || 'Not Granted',
          req.pipelineStatus || 'New Demo Request',
          req.salesPic || null,
          req.accessGrantTokenHash || null,
          req.registeredAt || new Date().toISOString(),
          req.reviewedAt || null,
          req.reviewedBy || null,
          req.approvedAt || null,
          req.approvedBy || null,
          req.rejectedAt || null,
          req.rejectedBy || null,
          req.rejectionReason || null,
          req.grantedAt || null,
          req.expiresAt || null,
          req.revokedAt || null,
          req.revokedBy || null,
          req.revokeReason || null,
          req.firstAccessedAt || null,
          req.lastAccessedAt || null,
          req.totalAccessCount || 0,
          JSON.stringify(req.adminNotes || []),
          JSON.stringify(req.approvalHistory || []),
          JSON.stringify(req.extensions || []),
          JSON.stringify(req.customerNotification || {}),
          req.codeStatus || 'Not Issued',
          req.activeCodeId || null,
          req.codeIssuedAt || null,
          req.codeExpiresAt || null,
          req.codeRedeemedAt || null,
          req.demoAccessStartedAt || null,
          req.demoDurationHours || 168,
          req.activeSessionId || null,
        ]);
      }
    }

    // 9. Private Demo Access Codes (Hash-only)
    if (Array.isArray(adminData.demoAccessCodes)) {
      for (const code of adminData.demoAccessCodes) {
        await client.query(`
          INSERT INTO demo_access_codes (
            id, request_id, lead_id, demo_id, demo_slug, email,
            code_hash, code_salt, status, issued_by, issued_at,
            expires_at, redeemed_at, revoked_at, note, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, $11,
            $12, $13, $14, $15, NOW()
          )
          ON CONFLICT (id) DO UPDATE SET
            demo_id = EXCLUDED.demo_id,
            demo_slug = EXCLUDED.demo_slug,
            status = EXCLUDED.status,
            expires_at = EXCLUDED.expires_at,
            redeemed_at = EXCLUDED.redeemed_at,
            revoked_at = EXCLUDED.revoked_at,
            note = EXCLUDED.note,
            updated_at = NOW()
        `, [
          code.id,
          code.requestId,
          code.leadId,
          code.demoId,
          code.demoSlug,
          code.email,
          code.codeHash,
          code.codeSalt,
          code.status,
          code.issuedBy,
          code.issuedAt,
          code.expiresAt || null,
          code.redeemedAt || null,
          code.revokedAt || null,
          code.note || null,
        ]);
      }
    }

    // 10. Private Demo Access Sessions
    if (Array.isArray(adminData.demoAccessSessions)) {
      for (const sess of adminData.demoAccessSessions) {
        await client.query(`
          INSERT INTO demo_access_sessions (
            id, request_id, lead_id, code_id, demo_id, demo_slug,
            status, started_at, expires_at, last_accessed_at, revoked_at,
            access_count, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, $11,
            $12, NOW()
          )
          ON CONFLICT (id) DO UPDATE SET
            status = EXCLUDED.status,
            expires_at = EXCLUDED.expires_at,
            last_accessed_at = EXCLUDED.last_accessed_at,
            revoked_at = EXCLUDED.revoked_at,
            access_count = EXCLUDED.access_count,
            updated_at = NOW()
        `, [
          sess.id,
          sess.requestId,
          sess.leadId,
          sess.codeId,
          sess.demoId,
          sess.demoSlug,
          sess.status,
          sess.startedAt,
          sess.expiresAt,
          sess.lastAccessedAt || null,
          sess.revokedAt || null,
          sess.accessCount || 0,
        ]);
      }
    }

    // 10b. Owner/Sales Quick Demo Codes
    if (Array.isArray(adminData.ownerDemoCodes)) {
      for (const odc of adminData.ownerDemoCodes) {
        await client.query(`
          INSERT INTO owner_demo_codes (
            id, code, status, created_by_email, created_by_name, created_at, expires_at,
            demo_category, demo_category_label,
            customer_name, customer_email, customer_whatsapp, customer_business, lead_id, demo_request_id,
            revoked_at, revoked_by, revoked_reason,
            used_at, used_by_name, used_by_email, used_by_whatsapp, used_by_business,
            used_demo_id, used_demo_slug, used_demo_name,
            used_request_id, used_lead_id, used_session_id, demo_access_status,
            source_type, scope, idempotency_key, notes, marketing_id, referral_code, is_multi_use, usage_count, last_used_at,
            updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7,
            $8, $9,
            $10, $11, $12, $13, $14, $15,
            $16, $17, $18,
            $19, $20, $21, $22, $23,
            $24, $25, $26,
            $27, $28, $29, $30,
            $31, $32, $33, $34, $35, $36, $37, $38, $39,
            NOW()
          )
          ON CONFLICT (code) DO UPDATE SET
            status = CASE
              WHEN EXCLUDED.status = 'REVOKED' THEN 'REVOKED'
              WHEN owner_demo_codes.status = 'REVOKED' THEN 'REVOKED'
              WHEN owner_demo_codes.status = 'USED' THEN 'USED'
              ELSE EXCLUDED.status
            END,
            expires_at = COALESCE(EXCLUDED.expires_at, owner_demo_codes.expires_at),
            demo_category = COALESCE(EXCLUDED.demo_category, owner_demo_codes.demo_category),
            demo_category_label = COALESCE(EXCLUDED.demo_category_label, owner_demo_codes.demo_category_label),
            customer_name = COALESCE(EXCLUDED.customer_name, owner_demo_codes.customer_name),
            customer_email = COALESCE(EXCLUDED.customer_email, owner_demo_codes.customer_email),
            customer_whatsapp = COALESCE(EXCLUDED.customer_whatsapp, owner_demo_codes.customer_whatsapp),
            customer_business = COALESCE(EXCLUDED.customer_business, owner_demo_codes.customer_business),
            lead_id = COALESCE(EXCLUDED.lead_id, owner_demo_codes.lead_id),
            demo_request_id = COALESCE(EXCLUDED.demo_request_id, owner_demo_codes.demo_request_id),
            revoked_at = COALESCE(EXCLUDED.revoked_at, owner_demo_codes.revoked_at),
            revoked_by = COALESCE(EXCLUDED.revoked_by, owner_demo_codes.revoked_by),
            revoked_reason = COALESCE(EXCLUDED.revoked_reason, owner_demo_codes.revoked_reason),
            used_at = COALESCE(owner_demo_codes.used_at, EXCLUDED.used_at),
            used_by_name = COALESCE(owner_demo_codes.used_by_name, EXCLUDED.used_by_name),
            used_by_email = COALESCE(owner_demo_codes.used_by_email, EXCLUDED.used_by_email),
            used_by_whatsapp = COALESCE(owner_demo_codes.used_by_whatsapp, EXCLUDED.used_by_whatsapp),
            used_by_business = COALESCE(owner_demo_codes.used_by_business, EXCLUDED.used_by_business),
            used_demo_id = COALESCE(owner_demo_codes.used_demo_id, EXCLUDED.used_demo_id),
            used_demo_slug = COALESCE(owner_demo_codes.used_demo_slug, EXCLUDED.used_demo_slug),
            used_demo_name = COALESCE(owner_demo_codes.used_demo_name, EXCLUDED.used_demo_name),
            used_request_id = COALESCE(owner_demo_codes.used_request_id, EXCLUDED.used_request_id),
            used_lead_id = COALESCE(owner_demo_codes.used_lead_id, EXCLUDED.used_lead_id),
            used_session_id = COALESCE(owner_demo_codes.used_session_id, EXCLUDED.used_session_id),
            demo_access_status = COALESCE(EXCLUDED.demo_access_status, owner_demo_codes.demo_access_status),
            source_type = COALESCE(EXCLUDED.source_type, owner_demo_codes.source_type),
            scope = COALESCE(EXCLUDED.scope, owner_demo_codes.scope),
            idempotency_key = COALESCE(owner_demo_codes.idempotency_key, EXCLUDED.idempotency_key),
            notes = COALESCE(EXCLUDED.notes, owner_demo_codes.notes),
            marketing_id = COALESCE(EXCLUDED.marketing_id, owner_demo_codes.marketing_id),
            referral_code = COALESCE(EXCLUDED.referral_code, owner_demo_codes.referral_code),
            is_multi_use = COALESCE(EXCLUDED.is_multi_use, owner_demo_codes.is_multi_use),
            usage_count = GREATEST(COALESCE(owner_demo_codes.usage_count, 0), COALESCE(EXCLUDED.usage_count, 0)),
            last_used_at = COALESCE(
              GREATEST(owner_demo_codes.last_used_at, EXCLUDED.last_used_at),
              owner_demo_codes.last_used_at,
              EXCLUDED.last_used_at
            ),
            updated_at = NOW()
        `, [
          odc.id,
          odc.code,
          odc.status,
          odc.createdByEmail,
          odc.createdByName,
          odc.createdAt,
          odc.expiresAt || null,
          odc.demoCategory || null,
          odc.demoCategoryLabel || null,
          odc.customerName || null,
          odc.customerEmail || null,
          odc.customerWhatsapp || null,
          odc.customerBusiness || null,
          odc.leadId || null,
          odc.demoRequestId || null,
          odc.revokedAt || null,
          odc.revokedBy || null,
          odc.revokedReason || null,
          odc.usedAt || null,
          odc.usedByName || null,
          odc.usedByEmail || null,
          odc.usedByWhatsapp || null,
          odc.usedByBusiness || null,
          odc.usedDemoId || null,
          odc.usedDemoSlug || null,
          odc.usedDemoName || null,
          odc.usedRequestId || null,
          odc.usedLeadId || null,
          odc.usedSessionId || null,
          odc.demoAccessStatus || null,
          odc.sourceType || null,
          odc.scope || null,
          odc.idempotencyKey || null,
          odc.notes || null,
          odc.marketingId || null,
          odc.referralCode || null,
          Boolean(odc.isMultiUse),
          Number(odc.usageCount || 0),
          odc.lastUsedAt || null,
        ]);
      }
    }

    // 11. Marketing Accounts
    if (Array.isArray(adminData.marketingAccounts)) {
      for (const mkt of adminData.marketingAccounts) {
        await client.query(`
          INSERT INTO marketing_accounts (
            id, name, email, whatsapp, referral_code, status,
            password_hash, password_salt, notes, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            email = EXCLUDED.email,
            whatsapp = EXCLUDED.whatsapp,
            referral_code = EXCLUDED.referral_code,
            status = EXCLUDED.status,
            password_hash = EXCLUDED.password_hash,
            password_salt = EXCLUDED.password_salt,
            notes = EXCLUDED.notes,
            updated_at = EXCLUDED.updated_at
        `, [
          mkt.id, mkt.name, mkt.email, mkt.whatsapp || '', mkt.referralCode, mkt.status || 'active',
          mkt.passwordHash, mkt.passwordSalt, mkt.notes || null,
          mkt.createdAt || new Date().toISOString(), mkt.updatedAt || new Date().toISOString(),
        ]);
      }
    }

    // 12. Marketing Referral Events
    if (Array.isArray(adminData.marketingReferrals)) {
      for (const refEvt of adminData.marketingReferrals.slice(0, 1000)) {
        await client.query(`
          INSERT INTO marketing_referrals (
            id, marketing_id, referral_code, event_type, lead_id,
            demo_slug, source_page, landing_page, visitor_key, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT (id) DO NOTHING
        `, [
          refEvt.id, refEvt.marketingId, refEvt.referralCode, refEvt.eventType, refEvt.leadId || null,
          refEvt.demoSlug || null, refEvt.sourcePage || null, refEvt.landingPage || null,
          refEvt.visitorKey || null, refEvt.createdAt || new Date().toISOString(),
        ]);
      }
    }

    // 13. Marketing Commissions
    if (Array.isArray(adminData.marketingCommissions)) {
      for (const comm of adminData.marketingCommissions) {
        await client.query(`
          INSERT INTO marketing_commissions (
            id, marketing_id, referral_code, lead_id, client_id, client_name,
            project_id, invoice_id, order_id, transaction_ref, payment_stage_label,
            gross_transaction_amount, net_payment_received, commission_rate, commission_amount,
            status, payment_id, notes, approved_at, approved_by, paid_at, cancelled_at, cancel_reason,
            created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, $11,
            $12, $13, $14, $15,
            $16, $17, $18, $19, $20, $21, $22, $23,
            $24, $25
          )
          ON CONFLICT (id) DO UPDATE SET
            status = EXCLUDED.status,
            payment_id = EXCLUDED.payment_id,
            notes = EXCLUDED.notes,
            approved_at = EXCLUDED.approved_at,
            approved_by = EXCLUDED.approved_by,
            paid_at = EXCLUDED.paid_at,
            cancelled_at = EXCLUDED.cancelled_at,
            cancel_reason = EXCLUDED.cancel_reason,
            updated_at = EXCLUDED.updated_at
        `, [
          comm.id, comm.marketingId, comm.referralCode, comm.leadId || null, comm.clientId || null, comm.clientName || null,
          comm.projectId || null, comm.invoiceId || null, comm.orderId || null, comm.transactionRef, comm.paymentStageLabel || null,
          comm.grossTransactionAmount || 0, comm.netPaymentReceived || 0, comm.commissionRate ?? 10, comm.commissionAmount || 0,
          comm.status || 'Pending', comm.paymentId || null, comm.notes || null,
          comm.approvedAt || null, comm.approvedBy || null, comm.paidAt || null, comm.cancelledAt || null, comm.cancelReason || null,
          comm.createdAt || new Date().toISOString(), comm.updatedAt || new Date().toISOString(),
        ]);
      }
    }

    // 14. Marketing Commission Payments
    if (Array.isArray(adminData.marketingCommissionPayments)) {
      for (const pay of adminData.marketingCommissionPayments) {
        await client.query(`
          INSERT INTO marketing_commission_payments (
            id, marketing_id, marketing_name, commission_ids, amount,
            payment_date, payment_method, reference_number, notes, paid_by, created_at
          ) VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT (id) DO NOTHING
        `, [
          pay.id, pay.marketingId, pay.marketingName, JSON.stringify(pay.commissionIds || []),
          pay.amount, pay.paymentDate, pay.paymentMethod, pay.referenceNumber || null,
          pay.notes || null, pay.paidBy, pay.createdAt || new Date().toISOString(),
        ]);
      }
    }

    // 15. Staff Admin Users
    if (Array.isArray(adminData.staffUsers)) {
      for (const usr of adminData.staffUsers) {
        await client.query(`
          INSERT INTO admin_users (
            id, name, email, role, status, password_hash, password_salt,
            phone, department, last_login_at, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            email = EXCLUDED.email,
            role = EXCLUDED.role,
            status = EXCLUDED.status,
            password_hash = EXCLUDED.password_hash,
            password_salt = EXCLUDED.password_salt,
            phone = EXCLUDED.phone,
            department = EXCLUDED.department,
            last_login_at = EXCLUDED.last_login_at,
            updated_at = EXCLUDED.updated_at
        `, [
          usr.id, usr.name, usr.email, usr.role || 'ADMIN', usr.status || 'active',
          usr.passwordHash, usr.passwordSalt, usr.phone || null, usr.department || null,
          usr.lastLoginAt || null, usr.createdAt || new Date().toISOString(), usr.updatedAt || new Date().toISOString(),
        ]);
      }
    }

    // 16. Role Permissions Matrix
    if (Array.isArray(adminData.rolePermissions)) {
      for (const rp of adminData.rolePermissions) {
        await client.query(`
          INSERT INTO role_permissions (
            role, label, description, permissions, is_system_immutable, updated_by, updated_at
          ) VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7)
          ON CONFLICT (role) DO UPDATE SET
            label = EXCLUDED.label,
            description = EXCLUDED.description,
            permissions = EXCLUDED.permissions,
            updated_by = EXCLUDED.updated_by,
            updated_at = EXCLUDED.updated_at
        `, [
          rp.role, rp.label || rp.role, rp.description || '', JSON.stringify(rp.permissions || []),
          Boolean(rp.isSystemImmutable), rp.updatedBy || 'System', rp.updatedAt || new Date().toISOString(),
        ]);
      }
    }

    // 17. Impersonation Sessions
    if (Array.isArray(adminData.impersonationSessions)) {
      for (const imp of adminData.impersonationSessions.slice(0, 200)) {
        await client.query(`
          INSERT INTO impersonation_sessions (
            id, token_hash, super_admin_email, super_admin_name,
            client_id, client_name, client_company, started_at, expires_at,
            ended_at, ended_reason, activities
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)
          ON CONFLICT (id) DO UPDATE SET
            ended_at = EXCLUDED.ended_at,
            ended_reason = EXCLUDED.ended_reason,
            activities = EXCLUDED.activities
        `, [
          imp.id, imp.tokenHash, imp.superAdminEmail, imp.superAdminName,
          imp.clientId, imp.clientName, imp.clientCompany || null,
          imp.startedAt, imp.expiresAt, imp.endedAt || null, imp.endedReason || null,
          JSON.stringify(imp.activities || []),
        ]);
      }
    }

    // 18. Support Tickets & Conversation Messages
    if (Array.isArray(adminData.supportTickets)) {
      for (const tkt of adminData.supportTickets.slice(0, 500)) {
        await client.query(`
          INSERT INTO support_tickets (
            id, ticket_number, name, email, company, phone, client_id, project_id, lead_id,
            category, subject, description, priority, status, assigned_to, taken_over_by,
            first_response_at, resolved_at, closed_at, attachment_meta, source,
            created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9,
            $10, $11, $12, $13, $14, $15, $16,
            $17, $18, $19, $20::jsonb, $21,
            $22, $23
          )
          ON CONFLICT (id) DO UPDATE SET
            client_id = EXCLUDED.client_id,
            priority = EXCLUDED.priority,
            status = EXCLUDED.status,
            assigned_to = EXCLUDED.assigned_to,
            taken_over_by = EXCLUDED.taken_over_by,
            first_response_at = EXCLUDED.first_response_at,
            resolved_at = EXCLUDED.resolved_at,
            closed_at = EXCLUDED.closed_at,
            updated_at = EXCLUDED.updated_at
        `, [
          tkt.id, tkt.ticketNumber, tkt.name, tkt.email, tkt.company || null, tkt.phone || null,
          tkt.clientId || null, tkt.projectId || null, tkt.leadId || null,
          tkt.category, tkt.subject, tkt.description, tkt.priority || 'Normal', tkt.status || 'Submitted',
          tkt.assignedTo || null, tkt.takenOverBy || null,
          tkt.firstResponseAt || null, tkt.resolvedAt || null, tkt.closedAt || null,
          tkt.attachmentMeta ? JSON.stringify(tkt.attachmentMeta) : null,
          tkt.source || 'floating_support',
          tkt.createdAt || new Date().toISOString(), tkt.updatedAt || new Date().toISOString(),
        ]);

        if (Array.isArray(tkt.messages)) {
          for (const msg of tkt.messages) {
            await client.query(`
              INSERT INTO support_ticket_messages (
                id, ticket_id, sender_type, sender_name, sender_role, message, is_internal, created_at
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
              ON CONFLICT (id) DO NOTHING
            `, [
              msg.id, tkt.id, msg.senderType, msg.senderName, msg.senderRole || null,
              msg.message, Boolean(msg.isInternal), msg.createdAt || new Date().toISOString(),
            ]);
          }
        }
      }
    }

    // 19. System Health Incidents
    if (Array.isArray(adminData.systemIncidents)) {
      for (const inc of adminData.systemIncidents.slice(0, 200)) {
        await client.query(`
          INSERT INTO system_incidents (
            id, severity, service, message, details, resolved, created_at, resolved_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          ON CONFLICT (id) DO UPDATE SET
            resolved = EXCLUDED.resolved,
            resolved_at = EXCLUDED.resolved_at
        `, [
          inc.id, inc.severity || 'warning', inc.service, inc.message, inc.details || null,
          Boolean(inc.resolved), inc.createdAt || new Date().toISOString(), inc.resolvedAt || null,
        ]);
      }
    }
  } catch (err: any) {
    console.error('[PostgreSQL] Error syncing normalized tables:', err.message);
  } finally {
    if (shouldRelease) {
      client.release();
    }
  }
}

/**
 * Persists a newly created lead, its internal notification, and activity log atomically in a PostgreSQL transaction.
 */
export async function persistLeadTransaction(
  lead: any,
  notification: any,
  activityLog: any,
  fullStoreSnapshot: any
): Promise<boolean> {
  if (!pool) return false;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await upsertLeadRowWithClient(client, lead);
    await syncLeadActivitiesWithClient(client, lead);

    if (notification) {
      await client.query(`
        INSERT INTO admin_notifications (
          id, type, title, message, lead_id, lead_name, service_interest, lead_source, read, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (id) DO NOTHING
      `, [
        notification.id,
        notification.type || 'new_lead',
        notification.title,
        notification.message,
        notification.leadId || lead.id,
        notification.leadName || lead.name,
        notification.serviceInterest || lead.serviceInterest || null,
        notification.leadSource || lead.source || null,
        Boolean(notification.read),
        notification.createdAt || new Date().toISOString(),
      ]);
    }

    if (activityLog) {
      await client.query(`
        INSERT INTO activity_logs (id, timestamp, "user", module, action, details)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (id) DO NOTHING
      `, [
        activityLog.id,
        activityLog.timestamp || new Date().toISOString(),
        activityLog.user,
        activityLog.module,
        activityLog.action,
        activityLog.details || null,
      ]);
    }

    await client.query(
      'INSERT INTO app_state (key, value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()',
      ['admin_store', JSON.stringify(fullStoreSnapshot)]
    );

    await client.query('COMMIT');
    return true;
  } catch (err: any) {
    await client.query('ROLLBACK');
    console.error('[PostgreSQL] persistLeadTransaction rollback:', err.message);
    return false;
  } finally {
    client.release();
  }
}

/**
 * Atomically persists the full admin_store snapshot (and optionally normalized tables) inside one transaction.
 * Returns PostgreSQL's authoritative updated_at epoch ms when committed.
 */
export async function persistAdminStoreSnapshot(
  adminData: any,
  options?: { skipNormalizedSync?: boolean }
): Promise<number | null> {
  if (!pool) return null;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const res = await client.query(
      'INSERT INTO app_state (key, value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW() RETURNING updated_at',
      ['admin_store', JSON.stringify(adminData)]
    );
    if (!options?.skipNormalizedSync) {
      await syncNormalizedTables(adminData, client);
    }
    await client.query('COMMIT');
    return res.rows[0]?.updated_at ? new Date(res.rows[0].updated_at).getTime() : null;
  } catch (err: any) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {}
    console.error('[PostgreSQL] persistAdminStoreSnapshot error:', err?.message);
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Directly reads normalized demo_access_codes and demo_access_sessions from PostgreSQL
 * so codes issued on another serverless instance are guaranteed to be visible during validation.
 */
export async function fetchDemoAccessTablesFromPostgres(): Promise<{
  codes: Array<{
    id: string;
    requestId: string;
    leadId: string;
    demoId: string;
    demoSlug: string;
    email: string;
    codeHash: string;
    codeSalt: string;
    status: string;
    issuedBy: string;
    issuedAt: string;
    expiresAt?: string | null;
    redeemedAt?: string;
    revokedAt?: string;
    note?: string;
  }>;
  sessions: Array<{
    id: string;
    requestId: string;
    leadId: string;
    codeId: string;
    demoId: string;
    demoSlug: string;
    status: string;
    startedAt: string;
    expiresAt: string;
    lastAccessedAt?: string;
    revokedAt?: string;
    accessCount: number;
  }>;
} | null> {
  if (!pool) return null;
  try {
    const [codesRes, sessionsRes] = await Promise.all([
      pool.query(
        `SELECT id, request_id, lead_id, demo_id, demo_slug, email,
                code_hash, code_salt, status, issued_by, issued_at,
                expires_at, redeemed_at, revoked_at, note
         FROM demo_access_codes
         ORDER BY issued_at DESC`
      ),
      pool.query(
        `SELECT id, request_id, lead_id, code_id, demo_id, demo_slug,
                status, started_at, expires_at, last_accessed_at, revoked_at, access_count
         FROM demo_access_sessions
         ORDER BY started_at DESC`
      ),
    ]);

    const toIso = (val: any): string | undefined => {
      if (!val) return undefined;
      const d = val instanceof Date ? val : new Date(val);
      return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
    };

    const codes = codesRes.rows.map((r: any) => ({
      id: r.id,
      requestId: r.request_id,
      leadId: r.lead_id,
      demoId: r.demo_id,
      demoSlug: r.demo_slug,
      email: r.email,
      codeHash: r.code_hash,
      codeSalt: r.code_salt,
      status: r.status,
      issuedBy: r.issued_by,
      issuedAt: toIso(r.issued_at) || new Date().toISOString(),
      expiresAt: toIso(r.expires_at) || undefined,
      redeemedAt: toIso(r.redeemed_at),
      revokedAt: toIso(r.revoked_at),
      note: r.note || undefined,
    }));

    const sessions = sessionsRes.rows.map((r: any) => ({
      id: r.id,
      requestId: r.request_id,
      leadId: r.lead_id,
      codeId: r.code_id,
      demoId: r.demo_id,
      demoSlug: r.demo_slug,
      status: r.status,
      startedAt: toIso(r.started_at) || new Date().toISOString(),
      expiresAt: toIso(r.expires_at) || new Date().toISOString(),
      lastAccessedAt: toIso(r.last_accessed_at),
      revokedAt: toIso(r.revoked_at),
      accessCount: Number(r.access_count || 0),
    }));

    return { codes, sessions };
  } catch (err: any) {
    console.warn('[PostgreSQL] fetchDemoAccessTablesFromPostgres warning:', err?.message);
    return null;
  }
}

export interface PgOwnerDemoCodeRow {
  id: string;
  code: string;
  status: 'ACTIVE' | 'USED' | 'REVOKED';
  createdByEmail: string;
  createdByName: string;
  createdAt: string;
  expiresAt?: string;
  demoCategory?: string;
  demoCategoryLabel?: string;
  customerName?: string;
  customerEmail?: string;
  customerWhatsapp?: string;
  customerBusiness?: string;
  leadId?: string;
  demoRequestId?: string;
  revokedAt?: string;
  revokedBy?: string;
  revokedReason?: string;
  usedAt?: string;
  usedByName?: string;
  usedByEmail?: string;
  usedByWhatsapp?: string;
  usedByBusiness?: string;
  usedDemoId?: string;
  usedDemoSlug?: string;
  usedDemoName?: string;
  usedRequestId?: string;
  usedLeadId?: string;
  usedSessionId?: string;
  demoAccessStatus?: string;
  sourceType?: 'OWNER_GENERATED' | 'CUSTOMER_REQUEST' | 'ADMIN_DIRECT' | 'request_demo' | 'manual_admin' | 'quick_meeting';
  scope?: 'GLOBAL' | 'SINGLE_PRODUCT';
  idempotencyKey?: string;
  notes?: string;
  marketingId?: string;
  referralCode?: string;
  isMultiUse?: boolean;
  usageCount?: number;
  lastUsedAt?: string;
}

function mapPgOwnerDemoCodeRow(r: any): PgOwnerDemoCodeRow {
  const toIso = (val: any): string | undefined => {
    if (!val) return undefined;
    const d = val instanceof Date ? val : new Date(val);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  };
  const normalizedStatus = String(r.status || '').trim().toUpperCase();
  const status: PgOwnerDemoCodeRow['status'] =
    normalizedStatus === 'REVOKED'
      ? 'REVOKED'
      : normalizedStatus === 'USED'
        ? 'USED'
        : normalizedStatus === 'ACTIVE'
          ? 'ACTIVE'
          : (normalizedStatus as PgOwnerDemoCodeRow['status']) || 'ACTIVE';
  const rawSource = typeof r.source_type === 'string' ? r.source_type.trim() : '';
  const sourceType: PgOwnerDemoCodeRow['sourceType'] =
    rawSource === 'OWNER_GENERATED' ||
    rawSource === 'CUSTOMER_REQUEST' ||
    rawSource === 'ADMIN_DIRECT' ||
    rawSource === 'request_demo' ||
    rawSource === 'manual_admin' ||
    rawSource === 'quick_meeting'
      ? rawSource
      : undefined;
  const rawScope = typeof r.scope === 'string' ? r.scope.trim().toUpperCase() : '';
  const scope: PgOwnerDemoCodeRow['scope'] =
    rawScope === 'GLOBAL' || rawScope === 'SINGLE_PRODUCT' ? rawScope : undefined;
  return {
    id: String(r.id),
    code: String(r.code),
    status,
    createdByEmail: String(r.created_by_email || ''),
    createdByName: String(r.created_by_name || ''),
    createdAt: toIso(r.created_at) || new Date().toISOString(),
    expiresAt: toIso(r.expires_at),
    demoCategory: r.demo_category || undefined,
    demoCategoryLabel: r.demo_category_label || undefined,
    customerName: r.customer_name || undefined,
    customerEmail: r.customer_email || undefined,
    customerWhatsapp: r.customer_whatsapp || undefined,
    customerBusiness: r.customer_business || undefined,
    leadId: r.lead_id || undefined,
    demoRequestId: r.demo_request_id || undefined,
    revokedAt: toIso(r.revoked_at),
    revokedBy: r.revoked_by || undefined,
    revokedReason: r.revoked_reason || undefined,
    usedAt: toIso(r.used_at),
    usedByName: r.used_by_name || undefined,
    usedByEmail: r.used_by_email || undefined,
    usedByWhatsapp: r.used_by_whatsapp || undefined,
    usedByBusiness: r.used_by_business || undefined,
    usedDemoId: r.used_demo_id || undefined,
    usedDemoSlug: r.used_demo_slug || undefined,
    usedDemoName: r.used_demo_name || undefined,
    usedRequestId: r.used_request_id || undefined,
    usedLeadId: r.used_lead_id || undefined,
    usedSessionId: r.used_session_id || undefined,
    demoAccessStatus: r.demo_access_status || undefined,
    sourceType,
    scope,
    idempotencyKey: r.idempotency_key || undefined,
    notes: r.notes || undefined,
    marketingId: r.marketing_id || undefined,
    referralCode: r.referral_code || undefined,
    isMultiUse: typeof r.is_multi_use === 'boolean' ? r.is_multi_use : undefined,
    usageCount: Number(r.usage_count || 0),
    lastUsedAt: toIso(r.last_used_at),
  };
}

export type OwnerDemoFailureReason =
  | 'DB_NOT_CONFIGURED'
  | 'DB_CONNECTION_TIMEOUT'
  | 'DB_QUERY_ERROR'
  | 'SCHEMA_NOT_READY'
  | 'INSERT_FAILED'
  | 'NOT_FOUND'
  | 'EXPIRED'
  | 'REVOKED'
  | 'ALREADY_USED'
  | 'CATEGORY_MISMATCH'
  | 'INVALID_FORMAT'
  | 'REQUEST_DEMO_REQUIRED';

export interface ClassifiedPostgresError {
  errorCode: 'DB_TIMEOUT' | 'DB_UNAVAILABLE' | 'DB_SAVE_ERROR' | 'SERVER_ERROR';
  failureReason:
    | 'DB_NOT_CONFIGURED'
    | 'DB_CONNECTION_TIMEOUT'
    | 'SCHEMA_NOT_READY'
    | 'INSERT_FAILED'
    | 'DB_QUERY_ERROR';
  httpStatus: 503 | 504;
  publicMessage: string;
  pgCode: string | null;
  technicalDetail: string;
}

/**
 * Classifies PostgreSQL & network errors into safe user-facing Indonesian messages
 * plus structured server-side diagnostics (never exposes SQL, credentials, or stack traces to clients).
 */
export function classifyPostgresError(err: any): ClassifiedPostgresError {
  const pgCode = typeof err?.code === 'string' ? err.code : null;
  const rawMessage = typeof err?.message === 'string' ? err.message : String(err || 'Unknown error');
  const lower = rawMessage.toLowerCase();
  const technicalDetail = pgCode ? `[${pgCode}] ${rawMessage}` : rawMessage;
  const explicitReason = typeof err?.ownerDemoFailureReason === 'string' ? err.ownerDemoFailureReason : null;
  const stage = typeof err?.ownerDemoStage === 'string' ? err.ownerDemoStage : null;

  if (explicitReason === 'DB_NOT_CONFIGURED' || stage === 'database_not_configured') {
    return {
      errorCode: 'DB_UNAVAILABLE',
      failureReason: 'DB_NOT_CONFIGURED',
      httpStatus: 503,
      publicMessage: 'Koneksi database PostgreSQL belum aktif di server. Hubungi administrator sistem.',
      pgCode,
      technicalDetail,
    };
  }

  if (
    pgCode === '57014' ||
    pgCode === 'ETIMEDOUT' ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('canceling statement due to statement timeout') ||
    lower.includes('query read timeout') ||
    lower.includes('connection terminated due to connection timeout')
  ) {
    return {
      errorCode: 'DB_TIMEOUT',
      failureReason: 'DB_CONNECTION_TIMEOUT',
      httpStatus: 504,
      publicMessage: 'Permintaan memakan waktu terlalu lama. Silakan coba lagi.',
      pgCode,
      technicalDetail,
    };
  }

  if (
    explicitReason === 'SCHEMA_NOT_READY' ||
    err?.ownerDemoSchemaError === true ||
    pgCode === '42P01' ||
    pgCode === '42703' ||
    pgCode === '42P07'
  ) {
    return {
      errorCode: 'DB_SAVE_ERROR',
      failureReason: 'SCHEMA_NOT_READY',
      httpStatus: 503,
      publicMessage: 'Skema database sedang diperbarui. Silakan coba kembali dalam beberapa saat.',
      pgCode,
      technicalDetail,
    };
  }

  if (
    explicitReason === 'INSERT_FAILED' ||
    stage === 'verify_insert_owner_demo_code'
  ) {
    return {
      errorCode: 'DB_SAVE_ERROR',
      failureReason: 'INSERT_FAILED',
      httpStatus: 503,
      publicMessage: 'Gagal memastikan penyimpanan kode demo ke database. Silakan coba lagi.',
      pgCode,
      technicalDetail,
    };
  }

  if (
    pgCode === 'ECONNREFUSED' ||
    pgCode === 'ENOTFOUND' ||
    pgCode === 'ECONNRESET' ||
    pgCode === 'EHOSTUNREACH' ||
    pgCode === '53300' ||
    pgCode === '57P01' ||
    pgCode === '57P02' ||
    pgCode === '57P03' ||
    (pgCode !== null && pgCode.startsWith('08')) ||
    lower.includes('connection terminated') ||
    lower.includes('connect econnrefused') ||
    lower.includes('too many clients') ||
    lower.includes('cannot acquire')
  ) {
    return {
      errorCode: 'DB_UNAVAILABLE',
      failureReason: 'DB_CONNECTION_TIMEOUT',
      httpStatus: 503,
      publicMessage: 'Koneksi database sedang terganggu. Silakan coba lagi dalam beberapa saat.',
      pgCode,
      technicalDetail,
    };
  }

  if (
    pgCode === '23502' ||
    pgCode === '23503' ||
    pgCode === '23514' ||
    pgCode === '22P02' ||
    (pgCode !== null && /^[0-9A-Z]{5}$/.test(pgCode))
  ) {
    return {
      errorCode: 'DB_SAVE_ERROR',
      failureReason: stage === 'insert_owner_demo_code' ? 'INSERT_FAILED' : 'DB_QUERY_ERROR',
      httpStatus: 503,
      publicMessage: 'Gagal memproses data kode demo di database. Silakan coba lagi.',
      pgCode,
      technicalDetail,
    };
  }

  return {
    errorCode: 'SERVER_ERROR',
    failureReason: stage === 'insert_owner_demo_code' ? 'INSERT_FAILED' : 'DB_QUERY_ERROR',
    httpStatus: 503,
    publicMessage: 'Terjadi gangguan pada server saat memproses kode demo. Silakan coba lagi.',
    pgCode,
    technicalDetail,
  };
}

export function getPoolDiagnostics(): {
  configured: boolean;
  totalCount: number;
  idleCount: number;
  waitingCount: number;
} {
  if (!pool) {
    return { configured: false, totalCount: 0, idleCount: 0, waitingCount: 0 };
  }
  return {
    configured: true,
    totalCount: pool.totalCount,
    idleCount: pool.idleCount,
    waitingCount: pool.waitingCount,
  };
}

let ensureOwnerDemoCodesTablePromise: Promise<boolean> | null = null;

/**
 * Safely rolls back an active transaction with a bounded timeout so a broken socket
 * can never stall the finally block and wedge the serverless connection pool.
 */
async function safeRollbackClient(client: pg.PoolClient): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    await Promise.race([
      client.query('ROLLBACK'),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('ROLLBACK_TIMEOUT')), 2000);
      }),
    ]);
    return true;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function shouldDestroyPoolClient(err: any): boolean {
  if (!err) return false;
  const code = typeof err?.code === 'string' ? err.code : '';
  const msg = String(err?.message || '').toLowerCase();
  if (
    code === '57014' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNRESET' ||
    code === 'EPIPE' ||
    code === '57P01' ||
    code === '57P02' ||
    code === '57P03' ||
    code.startsWith('08')
  ) {
    return true;
  }
  return (
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('connection terminated') ||
    msg.includes('client has encountered a connection error') ||
    msg.includes('socket hang up')
  );
}

const OWNER_DEMO_CODES_COLUMN_ALTER_MAP: Array<{ col: string; sql: string }> = [
  { col: 'status', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE';` },
  { col: 'created_by_email', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS created_by_email VARCHAR(255) NOT NULL DEFAULT '';` },
  { col: 'created_by_name', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS created_by_name VARCHAR(255) NOT NULL DEFAULT '';` },
  { col: 'created_at', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();` },
  { col: 'expires_at', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;` },
  { col: 'demo_category', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS demo_category VARCHAR(64);` },
  { col: 'demo_category_label', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS demo_category_label VARCHAR(255);` },
  { col: 'customer_name', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS customer_name VARCHAR(255);` },
  { col: 'customer_email', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS customer_email VARCHAR(255);` },
  { col: 'customer_whatsapp', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS customer_whatsapp VARCHAR(64);` },
  { col: 'customer_business', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS customer_business VARCHAR(255);` },
  { col: 'lead_id', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS lead_id VARCHAR(64);` },
  { col: 'demo_request_id', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS demo_request_id VARCHAR(64);` },
  { col: 'revoked_at', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;` },
  { col: 'revoked_by', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS revoked_by VARCHAR(255);` },
  { col: 'revoked_reason', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS revoked_reason TEXT;` },
  { col: 'used_at', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS used_at TIMESTAMPTZ;` },
  { col: 'used_by_name', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS used_by_name VARCHAR(255);` },
  { col: 'used_by_email', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS used_by_email VARCHAR(255);` },
  { col: 'used_by_whatsapp', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS used_by_whatsapp VARCHAR(64);` },
  { col: 'used_by_business', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS used_by_business VARCHAR(255);` },
  { col: 'used_demo_id', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS used_demo_id VARCHAR(64);` },
  { col: 'used_demo_slug', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS used_demo_slug VARCHAR(128);` },
  { col: 'used_demo_name', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS used_demo_name VARCHAR(255);` },
  { col: 'used_request_id', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS used_request_id VARCHAR(64);` },
  { col: 'used_lead_id', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS used_lead_id VARCHAR(64);` },
  { col: 'used_session_id', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS used_session_id VARCHAR(64);` },
  { col: 'demo_access_status', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS demo_access_status VARCHAR(32);` },
  { col: 'source_type', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS source_type VARCHAR(32);` },
  { col: 'scope', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS scope VARCHAR(24);` },
  { col: 'idempotency_key', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(128);` },
  { col: 'notes', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS notes TEXT;` },
  { col: 'marketing_id', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS marketing_id VARCHAR(64);` },
  { col: 'referral_code', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS referral_code VARCHAR(32);` },
  { col: 'is_multi_use', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS is_multi_use BOOLEAN NOT NULL DEFAULT false;` },
  { col: 'usage_count', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS usage_count INT NOT NULL DEFAULT 0;` },
  { col: 'last_used_at', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMPTZ;` },
  { col: 'updated_at', sql: `ALTER TABLE owner_demo_codes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();` },
];

const OWNER_DEMO_CODES_INDEX_MAP: Array<{ name: string; sql: string }> = [
  { name: 'idx_owner_demo_codes_status', sql: `CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_status ON owner_demo_codes (status);` },
  { name: 'idx_owner_demo_codes_created_at', sql: `CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_created_at ON owner_demo_codes (created_at DESC);` },
  { name: 'idx_owner_demo_codes_code_status', sql: `CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_code_status ON owner_demo_codes (code, status);` },
  { name: 'idx_owner_demo_codes_status_expires', sql: `CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_status_expires ON owner_demo_codes (status, expires_at);` },
  { name: 'idx_owner_demo_codes_demo_category', sql: `CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_demo_category ON owner_demo_codes (demo_category);` },
  { name: 'idx_owner_demo_codes_lead_id', sql: `CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_lead_id ON owner_demo_codes (lead_id);` },
  { name: 'idx_owner_demo_codes_demo_request_id', sql: `CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_demo_request_id ON owner_demo_codes (demo_request_id);` },
  { name: 'idx_owner_demo_codes_source_type', sql: `CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_source_type ON owner_demo_codes (source_type);` },
  { name: 'idx_owner_demo_codes_marketing_id', sql: `CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_marketing_id ON owner_demo_codes (marketing_id);` },
  { name: 'idx_owner_demo_codes_referral_code', sql: `CREATE INDEX IF NOT EXISTS idx_owner_demo_codes_referral_code ON owner_demo_codes (referral_code);` },
  { name: 'idx_owner_demo_codes_idempotency_key', sql: `CREATE UNIQUE INDEX IF NOT EXISTS idx_owner_demo_codes_idempotency_key ON owner_demo_codes (idempotency_key) WHERE idempotency_key IS NOT NULL;` },
];

/**
 * Lightweight, single-flight, advisory-locked, self-healing DDL bootstrap exclusively
 * for `owner_demo_codes`. Runs ONE lock-free catalog diff query first; healthy tables
 * execute zero DDL locks, and tables missing specific columns/indexes only alter those
 * exact missing items instead of issuing 71+ redundant statements inside one transaction.
 */
export async function ensureOwnerDemoCodesTable(options?: { force?: boolean }): Promise<boolean> {
  if (!pool) return false;
  if (options?.force) {
    ensureOwnerDemoCodesTablePromise = null;
    ownerDemoTableVerified = false;
  }
  if (!ensureOwnerDemoCodesTablePromise) {
    ensureOwnerDemoCodesTablePromise = (async () => {
      try {
        // 1. Single lock-free catalog check fetching exact existing columns & indexes (~5-15ms)
        const checkRes = await queryWithTransientRetry(
          `SELECT to_regclass('public.owner_demo_codes') AS tbl,
                  COALESCE(
                    (
                      SELECT ARRAY_AGG(column_name::text)
                      FROM information_schema.columns
                      WHERE table_schema = 'public'
                        AND table_name = 'owner_demo_codes'
                    ),
                    ARRAY[]::text[]
                  ) AS existing_cols,
                  COALESCE(
                    (
                      SELECT ARRAY_AGG(indexname::text)
                      FROM pg_indexes
                      WHERE schemaname = 'public'
                        AND tablename = 'owner_demo_codes'
                    ),
                    ARRAY[]::text[]
                  ) AS existing_indexes`
        );
        const tableExists = Boolean(checkRes.rows[0]?.tbl);
        const existingCols = new Set<string>(
          Array.isArray(checkRes.rows[0]?.existing_cols) ? checkRes.rows[0].existing_cols : []
        );
        const existingIndexes = new Set<string>(
          Array.isArray(checkRes.rows[0]?.existing_indexes) ? checkRes.rows[0].existing_indexes : []
        );

        const missingColumnAlters = tableExists
          ? OWNER_DEMO_CODES_COLUMN_ALTER_MAP.filter((def) => !existingCols.has(def.col))
          : [];
        const missingIndexes = tableExists
          ? OWNER_DEMO_CODES_INDEX_MAP.filter((def) => !existingIndexes.has(def.name))
          : OWNER_DEMO_CODES_INDEX_MAP;

        if (tableExists && missingColumnAlters.length === 0 && missingIndexes.length === 0) {
          ownerDemoTableVerified = true;
          return true;
        }

        // 2. Non-destructive targeted DDL migration (only missing columns/indexes!)
        const runDdl = async (
          exec: (sql: string, params?: any[]) => Promise<any>,
          useSavepoints: boolean
        ) => {
          if (!tableExists) {
            await exec(`
              CREATE TABLE IF NOT EXISTS owner_demo_codes (
                id VARCHAR(64) PRIMARY KEY,
                code VARCHAR(32) UNIQUE NOT NULL,
                status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
                created_by_email VARCHAR(255) NOT NULL,
                created_by_name VARCHAR(255) NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                expires_at TIMESTAMPTZ,
                demo_category VARCHAR(64),
                demo_category_label VARCHAR(255),
                customer_name VARCHAR(255),
                customer_email VARCHAR(255),
                customer_whatsapp VARCHAR(64),
                customer_business VARCHAR(255),
                lead_id VARCHAR(64),
                demo_request_id VARCHAR(64),
                revoked_at TIMESTAMPTZ,
                revoked_by VARCHAR(255),
                revoked_reason TEXT,
                used_at TIMESTAMPTZ,
                used_by_name VARCHAR(255),
                used_by_email VARCHAR(255),
                used_by_whatsapp VARCHAR(64),
                used_by_business VARCHAR(255),
                used_demo_id VARCHAR(64),
                used_demo_slug VARCHAR(128),
                used_demo_name VARCHAR(255),
                used_request_id VARCHAR(64),
                used_lead_id VARCHAR(64),
                used_session_id VARCHAR(64),
                demo_access_status VARCHAR(32),
                source_type VARCHAR(32),
                scope VARCHAR(24),
                idempotency_key VARCHAR(128),
                notes TEXT,
                marketing_id VARCHAR(64),
                referral_code VARCHAR(32),
                is_multi_use BOOLEAN NOT NULL DEFAULT false,
                usage_count INT NOT NULL DEFAULT 0,
                last_used_at TIMESTAMPTZ,
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
              );
            `);
          } else {
            for (const def of missingColumnAlters) {
              await exec(def.sql);
            }
          }

          for (let i = 0; i < missingIndexes.length; i++) {
            const idxDef = missingIndexes[i];
            const savepointName = `sp_odc_idx_${i}`;
            if (useSavepoints) {
              await exec(`SAVEPOINT ${savepointName}`);
            }
            try {
              await exec(idxDef.sql);
              if (useSavepoints) {
                await exec(`RELEASE SAVEPOINT ${savepointName}`);
              }
            } catch (idxErr: any) {
              if (useSavepoints) {
                await exec(`ROLLBACK TO SAVEPOINT ${savepointName}`);
                await exec(`RELEASE SAVEPOINT ${savepointName}`);
              }
              console.warn(
                '[PostgreSQL] Non-fatal index creation warning on owner_demo_codes:',
                idxDef.name,
                idxErr?.code || '',
                idxErr?.message
              );
            }
          }
        };

        if (typeof pool!.connect === 'function') {
          const client = await pool!.connect();
          let destroyClient = false;
          try {
            lastDbConnectedAt = new Date().toISOString();
            await client.query('BEGIN');
            await client.query(`SET LOCAL lock_timeout = '5000ms'`);
            await client.query(`SELECT pg_advisory_xact_lock(${OWNER_DEMO_ADVISORY_LOCK_KEY})`);
            await runDdl((sql, params) => client.query(sql, params), true);
            await client.query('COMMIT');
          } catch (txErr: any) {
            const rolledBack = await safeRollbackClient(client);
            destroyClient = !rolledBack || shouldDestroyPoolClient(txErr);
            throw txErr;
          } finally {
            client.release(destroyClient ? true : undefined);
          }
        } else {
          await runDdl((sql, params) => queryWithTransientRetry(sql, params), false);
        }

        ownerDemoTableVerified = true;
        return true;
      } catch (err: any) {
        ensureOwnerDemoCodesTablePromise = null;
        ownerDemoTableVerified = false;
        if (err && typeof err === 'object' && !err.ownerDemoFailureReason) {
          if (err.code === '42P01' || err.code === '42703' || err.code === '42P07') {
            err.ownerDemoSchemaError = true;
          }
        }
        throw err;
      }
    })();
  }
  return ensureOwnerDemoCodesTablePromise;
}

function isOwnerDemoSchemaMissingError(err: any): boolean {
  return err?.code === '42703' || err?.code === '42P01';
}

const OWNER_DEMO_CODE_SELECT_COLS = `
  id, code, status, created_by_email, created_by_name, created_at, expires_at,
  demo_category, demo_category_label,
  customer_name, customer_email, customer_whatsapp, customer_business, lead_id, demo_request_id,
  revoked_at, revoked_by, revoked_reason,
  used_at, used_by_name, used_by_email, used_by_whatsapp, used_by_business,
  used_demo_id, used_demo_slug, used_demo_name,
  used_request_id, used_lead_id, used_session_id, demo_access_status,
  source_type, scope, idempotency_key, notes, marketing_id, referral_code, is_multi_use, usage_count, last_used_at
`;

export async function fetchOwnerDemoCodesFromPostgres(options?: {
  throwOnError?: boolean;
}): Promise<PgOwnerDemoCodeRow[] | null> {
  if (!pool) return null;
  try {
    await ensureOwnerDemoCodesTable();
    let res;
    try {
      res = await queryWithTransientRetry(
        `SELECT ${OWNER_DEMO_CODE_SELECT_COLS}
         FROM owner_demo_codes
         ORDER BY created_at DESC`
      );
    } catch (queryErr: any) {
      if (isOwnerDemoSchemaMissingError(queryErr)) {
        await ensureOwnerDemoCodesTable({ force: true });
        res = await queryWithTransientRetry(
          `SELECT ${OWNER_DEMO_CODE_SELECT_COLS}
           FROM owner_demo_codes
           ORDER BY created_at DESC`
        );
      } else {
        throw queryErr;
      }
    }
    return res.rows.map(mapPgOwnerDemoCodeRow);
  } catch (err: any) {
    console.warn('[PostgreSQL] fetchOwnerDemoCodesFromPostgres warning:', err?.code || '', err?.message);
    if (options?.throwOnError) {
      throw err;
    }
    return null;
  }
}

export async function fetchOwnerDemoCodeStringsFromPostgres(): Promise<string[]> {
  if (!pool) return [];
  await ensureOwnerDemoCodesTable();
  try {
    const res = await queryWithTransientRetry(`SELECT code FROM owner_demo_codes`);
    return res.rows.map((r: any) => String(r.code || '').trim().toUpperCase()).filter(Boolean);
  } catch (queryErr: any) {
    if (isOwnerDemoSchemaMissingError(queryErr)) {
      await ensureOwnerDemoCodesTable({ force: true });
      const res = await queryWithTransientRetry(`SELECT code FROM owner_demo_codes`);
      return res.rows.map((r: any) => String(r.code || '').trim().toUpperCase()).filter(Boolean);
    }
    throw queryErr;
  }
}

export async function fetchOwnerDemoCodeByCodeFromPostgres(
  code: string
): Promise<PgOwnerDemoCodeRow | null> {
  if (!pool) return null;
  const canonical = String(code || '').trim().toUpperCase();
  if (!canonical) return null;

  const runLookup = async () => {
    // 1. Primary fast indexed exact match on UNIQUE(code)
    const exactRes = await queryWithTransientRetry(
      `SELECT ${OWNER_DEMO_CODE_SELECT_COLS}
       FROM owner_demo_codes
       WHERE code = $1
       LIMIT 1`,
      [canonical]
    );
    if (exactRes.rows[0]) {
      return mapPgOwnerDemoCodeRow(exactRes.rows[0]);
    }
    // 2. Resilient normalized fallback in case any legacy/manual row has whitespace or mixed casing
    const normalizedRes = await queryWithTransientRetry(
      `SELECT ${OWNER_DEMO_CODE_SELECT_COLS}
       FROM owner_demo_codes
       WHERE UPPER(BTRIM(code)) = $1
       LIMIT 1`,
      [canonical]
    );
    if (!normalizedRes.rows[0]) return null;
    return mapPgOwnerDemoCodeRow(normalizedRes.rows[0]);
  };

  await ensureOwnerDemoCodesTable();
  try {
    return await runLookup();
  } catch (queryErr: any) {
    if (isOwnerDemoSchemaMissingError(queryErr)) {
      await ensureOwnerDemoCodesTable({ force: true });
      return await runLookup();
    }
    throw queryErr;
  }
}

export async function insertOwnerDemoCodeInPostgres(
  record: PgOwnerDemoCodeRow,
  options?: {
    onStage?: (stage: string, meta?: Record<string, unknown>) => void;
  }
): Promise<{
  inserted: boolean;
  duplicate: boolean;
  idempotentReplay?: boolean;
  verifiedReadBack?: boolean;
  record?: PgOwnerDemoCodeRow;
}> {
  if (!pool) return { inserted: false, duplicate: false };
  const canonicalCode = String(record.code || '').trim().toUpperCase();
  const cleanIdempotencyKey =
    typeof record.idempotencyKey === 'string' && record.idempotencyKey.trim()
      ? record.idempotencyKey.trim().slice(0, 128)
      : null;
  const emitStage = options?.onStage;

  const runTransactionalInsert = async () => {
    let currentStage = 'DATABASE_CONNECTION_STARTED';
    emitStage?.('DATABASE_CONNECTION_STARTED', { poolStats: getPoolDiagnostics() });
    const client = await pool!.connect();
    let destroyClient = false;
    try {
      lastDbConnectedAt = new Date().toISOString();
      await client.query('BEGIN');

      // 1. Safe retry guard: if this idempotency key already committed, return the exact existing row
      if (cleanIdempotencyKey) {
        const existingByKey = await client.query(
          `SELECT ${OWNER_DEMO_CODE_SELECT_COLS}
           FROM owner_demo_codes
           WHERE idempotency_key = $1
           LIMIT 1`,
          [cleanIdempotencyKey]
        );
        if (existingByKey.rows[0]) {
          await client.query('COMMIT');
          currentStage = 'TRANSACTION_COMMITTED';
          emitStage?.('TRANSACTION_COMMITTED', { idempotentReplay: true, codeRef: existingByKey.rows[0].code });
          return {
            inserted: true,
            duplicate: false,
            idempotentReplay: true,
            verifiedReadBack: true,
            record: mapPgOwnerDemoCodeRow(existingByKey.rows[0]),
          };
        }
      }

      // 2. Atomic parameterized INSERT inside transaction with RETURNING
      currentStage = 'DATABASE_INSERT_STARTED';
      emitStage?.('DATABASE_INSERT_STARTED', { codeRef: canonicalCode });
      const res = await client.query(
        `INSERT INTO owner_demo_codes (
           id, code, status, created_by_email, created_by_name, created_at, expires_at,
           demo_category, demo_category_label,
           customer_name, customer_email, customer_whatsapp, customer_business, lead_id, demo_request_id,
           source_type, scope, idempotency_key, notes, marketing_id, referral_code, is_multi_use, usage_count, last_used_at,
           updated_at
         ) VALUES ($1, $2, 'ACTIVE', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, NOW())
         RETURNING ${OWNER_DEMO_CODE_SELECT_COLS}`,
        [
          record.id,
          canonicalCode,
          record.createdByEmail,
          record.createdByName,
          record.createdAt,
          record.expiresAt || null,
          record.demoCategory || null,
          record.demoCategoryLabel || null,
          record.customerName || null,
          record.customerEmail || null,
          record.customerWhatsapp || null,
          record.customerBusiness || null,
          record.leadId || null,
          record.demoRequestId || null,
          record.sourceType || null,
          record.scope || null,
          cleanIdempotencyKey,
          record.notes || null,
          record.marketingId || null,
          record.referralCode || null,
          Boolean(record.isMultiUse),
          Number(record.usageCount || 0),
          record.lastUsedAt || null,
        ]
      );

      const insertedRow = res.rows[0];
      if (!insertedRow || String(insertedRow.code || '').trim().toUpperCase() !== canonicalCode) {
        await safeRollbackClient(client);
        const err: any = new Error('PostgreSQL INSERT did not return the persisted owner_demo_codes row.');
        err.ownerDemoStage = 'DATABASE_INSERT_COMPLETED';
        err.ownerDemoFailureReason = 'INSERT_FAILED';
        throw err;
      }

      currentStage = 'DATABASE_INSERT_COMPLETED';
      emitStage?.('DATABASE_INSERT_COMPLETED', { codeRef: canonicalCode });
      await client.query('COMMIT');
      currentStage = 'TRANSACTION_COMMITTED';
      emitStage?.('TRANSACTION_COMMITTED', { idempotentReplay: false, codeRef: canonicalCode });
      return {
        inserted: true,
        duplicate: false,
        idempotentReplay: false,
        verifiedReadBack: true,
        record: mapPgOwnerDemoCodeRow(insertedRow),
      };
    } catch (txErr: any) {
      const rolledBack = await safeRollbackClient(client);
      destroyClient = !rolledBack || shouldDestroyPoolClient(txErr);
      if (txErr && typeof txErr === 'object' && !txErr.ownerDemoStage) {
        txErr.ownerDemoStage = currentStage;
      }
      // Handle concurrent idempotency collision gracefully by reading committed row
      if (txErr?.code === '23505' && cleanIdempotencyKey) {
        const constraint = String(txErr?.constraint || '');
        if (!constraint || constraint.includes('idempotency')) {
          const replay = await queryWithTransientRetry(
            `SELECT ${OWNER_DEMO_CODE_SELECT_COLS}
             FROM owner_demo_codes
             WHERE idempotency_key = $1
             LIMIT 1`,
            [cleanIdempotencyKey]
          );
          if (replay.rows[0]) {
            emitStage?.('TRANSACTION_COMMITTED', { idempotentReplay: true, codeRef: replay.rows[0].code });
            return {
              inserted: true,
              duplicate: false,
              idempotentReplay: true,
              verifiedReadBack: true,
              record: mapPgOwnerDemoCodeRow(replay.rows[0]),
            };
          }
        }
      }
      throw txErr;
    } finally {
      client.release(destroyClient ? true : undefined);
    }
  };

  try {
    await ensureOwnerDemoCodesTable();
  } catch (schemaErr: any) {
    if (schemaErr && typeof schemaErr === 'object' && !schemaErr.ownerDemoStage) {
      schemaErr.ownerDemoStage = 'DATABASE_CONNECTION_STARTED';
    }
    throw schemaErr;
  }

  try {
    return await runTransactionalInsert();
  } catch (err: any) {
    if (err?.code === '23505') {
      return { inserted: false, duplicate: true };
    }
    if (isOwnerDemoSchemaMissingError(err)) {
      await ensureOwnerDemoCodesTable({ force: true });
      try {
        return await runTransactionalInsert();
      } catch (retryErr: any) {
        if (retryErr?.code === '23505') {
          return { inserted: false, duplicate: true };
        }
        throw retryErr;
      }
    }
    throw err;
  }
}

export async function revokeOwnerDemoCodeInPostgres(params: {
  code: string;
  revokedAt: string;
  revokedBy: string;
  revokedReason?: string;
}): Promise<{ revoked: boolean; record?: PgOwnerDemoCodeRow }> {
  if (!pool) return { revoked: false };
  const canonical = String(params.code || '').trim().toUpperCase();
  await ensureOwnerDemoCodesTable();
  const res = await queryWithTransientRetry(
    `UPDATE owner_demo_codes
     SET status = 'REVOKED',
         revoked_at = $2,
         revoked_by = $3,
         revoked_reason = $4,
         demo_access_status = 'Revoked',
         updated_at = NOW()
     WHERE code = $1 OR UPPER(BTRIM(code)) = $1
     RETURNING ${OWNER_DEMO_CODE_SELECT_COLS}`,
    [canonical, params.revokedAt, params.revokedBy, params.revokedReason || null]
  );
  if (res.rowCount && res.rows[0]) {
    return { revoked: true, record: mapPgOwnerDemoCodeRow(res.rows[0]) };
  }
  return { revoked: false };
}

/**
 * Validates and records a category redemption for an ACTIVE, unexpired quick demo code in PostgreSQL.
 * Keeps `status = 'ACTIVE'` and NEVER modifies/extends `expires_at` so the same code can be redeemed
 * separately for different demo categories during its 6-hour validity window, while rejecting
 * expired, revoked, or legacy-used codes authoritatively in PostgreSQL.
 */
export async function claimOwnerDemoCodeInPostgres(params: {
  code: string;
  usedAt: string;
  usedByName: string;
  usedByEmail: string;
  usedByWhatsapp: string;
  usedByBusiness: string;
  usedDemoId: string;
  usedDemoSlug: string;
  usedDemoName: string;
  usedRequestId: string;
  usedLeadId: string;
  usedSessionId: string;
  demoAccessStatus: string;
}): Promise<{
  outcome: 'claimed' | 'not_found' | 'already_used' | 'expired' | 'revoked' | 'no_db';
  record?: PgOwnerDemoCodeRow;
}> {
  if (!pool) return { outcome: 'no_db' };
  const canonical = String(params.code || '').trim().toUpperCase();

  const runClaim = async () => {
    const updateRes = await queryWithTransientRetry(
      `UPDATE owner_demo_codes
       SET used_at = COALESCE(used_at, $2),
           used_by_name = $3,
           used_by_email = $4,
           used_by_whatsapp = $5,
           used_by_business = $6,
           used_demo_id = $7,
           used_demo_slug = $8,
           used_demo_name = $9,
           used_request_id = $10,
           used_lead_id = $11,
           used_session_id = $12,
           demo_access_status = $13,
           usage_count = COALESCE(usage_count, 0) + 1,
           last_used_at = $2::timestamptz,
           updated_at = NOW()
       WHERE (code = $1 OR UPPER(BTRIM(code)) = $1)
         AND status = 'ACTIVE'
         AND (expires_at IS NULL OR expires_at > $2::timestamptz)
       RETURNING ${OWNER_DEMO_CODE_SELECT_COLS}`,
      [
        canonical,
        params.usedAt,
        params.usedByName,
        params.usedByEmail,
        params.usedByWhatsapp,
        params.usedByBusiness,
        params.usedDemoId,
        params.usedDemoSlug,
        params.usedDemoName,
        params.usedRequestId,
        params.usedLeadId,
        params.usedSessionId,
        params.demoAccessStatus,
      ],
      { maxRetries: 0 }
    );

    if (updateRes.rowCount && updateRes.rows[0]) {
      return { outcome: 'claimed' as const, record: mapPgOwnerDemoCodeRow(updateRes.rows[0]) };
    }

    const checkRes = await queryWithTransientRetry(
      `SELECT status, expires_at FROM owner_demo_codes WHERE code = $1 OR UPPER(BTRIM(code)) = $1 LIMIT 1`,
      [canonical]
    );
    if (checkRes.rows.length === 0) {
      return { outcome: 'not_found' as const };
    }
    const row = checkRes.rows[0];
    const rowStatus = String(row.status || '').trim().toUpperCase();
    if (rowStatus === 'REVOKED') {
      return { outcome: 'revoked' as const };
    }
    if (
      rowStatus === 'ACTIVE' &&
      row.expires_at &&
      new Date(row.expires_at).getTime() <= Date.parse(params.usedAt)
    ) {
      return { outcome: 'expired' as const };
    }
    return { outcome: 'already_used' as const };
  };

  await ensureOwnerDemoCodesTable();
  try {
    return await runClaim();
  } catch (err: any) {
    if (isOwnerDemoSchemaMissingError(err)) {
      await ensureOwnerDemoCodesTable({ force: true });
      return await runClaim();
    }
    throw err;
  }
}

/**
 * Test-only hook allowing automated regression tests to inject a simulated PostgreSQL pool
 * to verify real multi-instance serverless persistence, self-healing schema retries, and DB failures.
 */
export function __setTestPoolOverride(overridePool: pg.Pool | null): void {
  if (process.env.NODE_ENV !== 'test') return;
  pool = overridePool;
  lastDbConnectedAt = null;
  ownerDemoTableVerified = false;
  initializeDatabaseSchemaPromise = null;
  ensureOwnerDemoCodesTablePromise = null;
  ensureDemoGeneratorSessionTablePromise = null;
  ensureDemoAuditTablePromise = null;
  ensureDemoAccessCoreTablesPromise = null;
  adminSessionsSchemaPromise = null;
  portalSessionsSchemaPromise = null;
}

// ============================================================================
// FREE SECURE DEMO CODE GENERATOR: 15-MINUTE SESSION TABLE (PIN + ADMIN EMAIL)
// Non-destructive migration: preserves `owner_demo_codes` and never drops
// legacy tables automatically; zero OTP table usage.
// ============================================================================

export interface PgDemoGeneratorSessionRow {
  id: string;
  adminEmail: string;
  adminName: string;
  adminRole: string;
  tokenHash: string;
  authMethod: string;
  ipAddress?: string;
  userAgent?: string;
  expiresAt: string;
  revokedAt?: string;
  createdAt: string;
  lastUsedAt: string;
}

let ensureDemoGeneratorSessionTablePromise: Promise<boolean> | null = null;

/**
 * Lightweight, lock-free bootstrap exclusively for `demo_generator_sessions`.
 * Never alters or truncates `owner_demo_codes` and never drops existing tables.
 */
export async function ensureDemoGeneratorSessionTable(): Promise<boolean> {
  if (!pool) return false;
  if (!ensureDemoGeneratorSessionTablePromise) {
    ensureDemoGeneratorSessionTablePromise = (async () => {
      try {
        const checkRes = await pool!.query(`
          SELECT to_regclass('public.demo_generator_sessions') AS sess_tbl
        `);
        const exists = Boolean(checkRes.rows[0]?.sess_tbl);

        if (!exists) {
          await pool!.query(`
            CREATE TABLE IF NOT EXISTS demo_generator_sessions (
              id VARCHAR(64) PRIMARY KEY,
              admin_email VARCHAR(255) NOT NULL,
              admin_name VARCHAR(255) NOT NULL,
              admin_role VARCHAR(32) NOT NULL,
              token_hash VARCHAR(128) UNIQUE NOT NULL,
              auth_method VARCHAR(32) NOT NULL DEFAULT 'pin',
              ip_address VARCHAR(128),
              user_agent TEXT,
              expires_at TIMESTAMPTZ NOT NULL,
              revoked_at TIMESTAMPTZ,
              created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
              last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
          `);
        } else {
          // Non-destructive upgrade for databases created before PIN auth
          try {
            await pool!.query(
              `ALTER TABLE demo_generator_sessions ADD COLUMN IF NOT EXISTS auth_method VARCHAR(32) NOT NULL DEFAULT 'pin';`
            );
          } catch (alterErr: any) {
            console.warn('[PostgreSQL] Non-fatal column check warning on demo_generator_sessions:', alterErr?.code || '', alterErr?.message);
          }
        }

        try {
          await pool!.query(
            `CREATE INDEX IF NOT EXISTS idx_demo_gen_sessions_token_hash ON demo_generator_sessions (token_hash);`
          );
          await pool!.query(
            `CREATE INDEX IF NOT EXISTS idx_demo_gen_sessions_expires_at ON demo_generator_sessions (expires_at);`
          );
          await pool!.query(
            `CREATE INDEX IF NOT EXISTS idx_demo_gen_sessions_email_created ON demo_generator_sessions (admin_email, created_at DESC);`
          );
        } catch (idxErr: any) {
          console.warn('[PostgreSQL] Non-fatal index warning on demo_generator_sessions:', idxErr?.code || '', idxErr?.message);
        }

        return true;
      } catch (err) {
        ensureDemoGeneratorSessionTablePromise = null;
        throw err;
      }
    })();
  }
  return ensureDemoGeneratorSessionTablePromise;
}

export async function findActiveAdminAccountByEmailInPostgres(email: string): Promise<{
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
} | null> {
  if (!pool) return null;
  try {
    const res = await pool.query(
      `SELECT id, name, email, role, status
       FROM admin_users
       WHERE LOWER(email) = $1
       LIMIT 1`,
      [email.trim().toLowerCase()]
    );
    const r = res.rows[0];
    if (!r) return null;
    return {
      id: String(r.id),
      email: String(r.email).trim().toLowerCase(),
      name: String(r.name || 'Admin Smart Tech'),
      role: String(r.role || 'ADMIN'),
      status: String(r.status || 'active'),
    };
  } catch (err: any) {
    if (err?.code === '42P01') {
      return null;
    }
    throw err;
  }
}

export async function insertDemoGeneratorSessionInPostgres(
  row: PgDemoGeneratorSessionRow
): Promise<void> {
  if (!pool) return;
  await ensureDemoGeneratorSessionTable();
  await pool.query(
    `INSERT INTO demo_generator_sessions (
       id, admin_email, admin_name, admin_role, token_hash, auth_method,
       ip_address, user_agent, expires_at, created_at, last_used_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      row.id,
      row.adminEmail.trim().toLowerCase(),
      row.adminName,
      row.adminRole,
      row.tokenHash,
      row.authMethod || 'pin',
      row.ipAddress || null,
      row.userAgent || null,
      row.expiresAt,
      row.createdAt,
      row.lastUsedAt,
    ]
  );
}

export async function findDemoGeneratorSessionByTokenHashInPostgres(
  tokenHash: string
): Promise<PgDemoGeneratorSessionRow | null> {
  if (!pool) return null;
  await ensureDemoGeneratorSessionTable();
  const res = await pool.query(
    `SELECT id, admin_email, admin_name, admin_role, token_hash, auth_method,
            ip_address, user_agent, expires_at, revoked_at, created_at, last_used_at
     FROM demo_generator_sessions
     WHERE token_hash = $1
     LIMIT 1`,
    [tokenHash]
  );
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    adminEmail: r.admin_email,
    adminName: r.admin_name,
    adminRole: r.admin_role,
    tokenHash: r.token_hash,
    authMethod: r.auth_method || 'pin',
    ipAddress: r.ip_address || undefined,
    userAgent: r.user_agent || undefined,
    expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : new Date(0).toISOString(),
    revokedAt: r.revoked_at ? new Date(r.revoked_at).toISOString() : undefined,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    lastUsedAt: r.last_used_at ? new Date(r.last_used_at).toISOString() : new Date().toISOString(),
  };
}

export async function revokeDemoGeneratorSessionByTokenHashInPostgres(
  tokenHash: string
): Promise<void> {
  if (!pool) return;
  await ensureDemoGeneratorSessionTable();
  await pool.query(
    `UPDATE demo_generator_sessions SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL`,
    [tokenHash]
  );
}

export async function upsertMediaAssetInPostgres(asset: {
  id: string;
  category: string;
  entityKey?: string;
  originalFilename: string;
  objectKey: string;
  variantKeys?: string[];
  url: string;
  variants: Record<string, string>;
  mimeType: string;
  sizeBytes: number;
  originalSizeBytes?: number;
  width: number | null;
  height: number | null;
  storageProvider: string;
  optimizedToWebp: boolean;
  uploadedBy?: string;
  createdAt: string;
  updatedAt: string;
}): Promise<boolean> {
  if (!pool) return false;
  try {
    await pool.query(
      `INSERT INTO media_assets (
        id, category, entity_key, original_filename, object_key, variant_keys,
        url, variants, mime_type, size_bytes, original_size_bytes,
        width, height, storage_provider, optimized_to_webp, uploaded_by,
        created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6::jsonb,
        $7, $8::jsonb, $9, $10, $11,
        $12, $13, $14, $15, $16,
        $17, $18
      )
      ON CONFLICT (id) DO UPDATE SET
        category = EXCLUDED.category,
        entity_key = EXCLUDED.entity_key,
        original_filename = EXCLUDED.original_filename,
        object_key = EXCLUDED.object_key,
        variant_keys = EXCLUDED.variant_keys,
        url = EXCLUDED.url,
        variants = EXCLUDED.variants,
        mime_type = EXCLUDED.mime_type,
        size_bytes = EXCLUDED.size_bytes,
        original_size_bytes = EXCLUDED.original_size_bytes,
        width = EXCLUDED.width,
        height = EXCLUDED.height,
        storage_provider = EXCLUDED.storage_provider,
        optimized_to_webp = EXCLUDED.optimized_to_webp,
        uploaded_by = EXCLUDED.uploaded_by,
        updated_at = EXCLUDED.updated_at`,
      [
        asset.id,
        asset.category,
        asset.entityKey || null,
        asset.originalFilename,
        asset.objectKey,
        JSON.stringify(asset.variantKeys || []),
        asset.url,
        JSON.stringify(asset.variants || {}),
        asset.mimeType,
        asset.sizeBytes,
        asset.originalSizeBytes ?? null,
        asset.width ?? null,
        asset.height ?? null,
        asset.storageProvider,
        Boolean(asset.optimizedToWebp),
        asset.uploadedBy || null,
        asset.createdAt,
        asset.updatedAt,
      ]
    );
    return true;
  } catch (err: any) {
    console.warn('[PostgreSQL] upsertMediaAssetInPostgres warning:', err?.message);
    return false;
  }
}

export async function deleteMediaAssetInPostgres(assetId: string): Promise<boolean> {
  if (!pool) return false;
  try {
    await pool.query('DELETE FROM media_assets WHERE id = $1', [assetId]);
    return true;
  } catch (err: any) {
    console.warn('[PostgreSQL] deleteMediaAssetInPostgres warning:', err?.message);
    return false;
  }
}

export async function fetchMediaAssetsFromPostgres(): Promise<
  Array<{
    id: string;
    category: 'logo' | 'profile' | 'portfolio' | 'demo' | 'media';
    entityKey?: string;
    originalFilename: string;
    objectKey: string;
    variantKeys?: string[];
    url: string;
    variants: Record<string, string>;
    mimeType: string;
    sizeBytes: number;
    originalSizeBytes?: number;
    width: number | null;
    height: number | null;
    storageProvider: 'supabase-storage' | 'local-filesystem' | 'cloudflare-r2';
    optimizedToWebp: boolean;
    uploadedBy?: string;
    createdAt: string;
    updatedAt: string;
  }> | null
> {
  if (!pool) return null;
  try {
    const res = await pool.query(
      `SELECT id, category, entity_key, original_filename, object_key, variant_keys,
              url, variants, mime_type, size_bytes, original_size_bytes,
              width, height, storage_provider, optimized_to_webp, uploaded_by,
              created_at, updated_at
       FROM media_assets
       ORDER BY created_at DESC
       LIMIT 500`
    );
    const toIso = (val: any): string => {
      if (!val) return new Date().toISOString();
      const d = val instanceof Date ? val : new Date(val);
      return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
    };
    const normalizeProvider = (
      raw: unknown
    ): 'supabase-storage' | 'local-filesystem' | 'cloudflare-r2' => {
      if (raw === 'supabase-storage') return 'supabase-storage';
      if (raw === 'cloudflare-r2') return 'cloudflare-r2';
      return 'local-filesystem';
    };
    return res.rows.map((r: any) => ({
      id: r.id,
      category: r.category,
      entityKey: r.entity_key || undefined,
      originalFilename: r.original_filename,
      objectKey: r.object_key,
      variantKeys: Array.isArray(r.variant_keys) ? r.variant_keys : [],
      url: r.url,
      variants: r.variants && typeof r.variants === 'object' ? r.variants : {},
      mimeType: r.mime_type,
      sizeBytes: Number(r.size_bytes || 0),
      originalSizeBytes: r.original_size_bytes != null ? Number(r.original_size_bytes) : undefined,
      width: r.width != null ? Number(r.width) : null,
      height: r.height != null ? Number(r.height) : null,
      storageProvider: normalizeProvider(r.storage_provider),
      optimizedToWebp: Boolean(r.optimized_to_webp),
      uploadedBy: r.uploaded_by || undefined,
      createdAt: toIso(r.created_at),
      updatedAt: toIso(r.updated_at),
    }));
  } catch (err: any) {
    console.warn('[PostgreSQL] fetchMediaAssetsFromPostgres warning:', err?.message);
    return null;
  }
}

function buildDeterministicLeadActivityId(leadId: string, act: any, index: number): string {
  if (typeof act?.id === 'string' && act.id.trim().length > 0 && act.id.trim().length <= 64) {
    return act.id.trim();
  }
  const fingerprint = `${leadId}|${act?.date || ''}|${act?.user || ''}|${act?.action || ''}|${act?.note || ''}|${index}`;
  const hash = crypto.createHash('sha256').update(fingerprint).digest('hex').slice(0, 24);
  return `LACT-${hash}`;
}

async function upsertLeadRowWithClient(client: pg.PoolClient, lead: any): Promise<void> {
  await client.query(
    `INSERT INTO leads (
      id, name, company, industry, service_interest, request_type, description,
      email, whatsapp, phone, address, budget, timeline, follow_up_preference,
      source, source_page, form_type, interest_source, utm, landing_page, referrer,
      status, assigned_marketing, marketing_id, referral_code, referral_source, referral_attributed_at,
      next_follow_up_date, next_follow_up_time,
      consent_given, communication_consent, communication_consent_at,
      marketing_consent, marketing_consent_at, submission_id,
      consultation_id, client_id, notes, activities, follow_up_history,
      created_at, updated_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7,
      $8, $9, $10, $11, $12, $13, $14,
      $15, $16, $17, $18, $19, $20, $21,
      $22, $23, $24, $25, $26, $27, $28, $29,
      $30, $31, $32,
      $33, $34, $35,
      $36, $37, $38, $39, $40,
      $41, $42
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name,
      company = EXCLUDED.company,
      industry = EXCLUDED.industry,
      service_interest = EXCLUDED.service_interest,
      request_type = EXCLUDED.request_type,
      description = EXCLUDED.description,
      email = EXCLUDED.email,
      whatsapp = EXCLUDED.whatsapp,
      phone = EXCLUDED.phone,
      address = EXCLUDED.address,
      budget = EXCLUDED.budget,
      timeline = EXCLUDED.timeline,
      follow_up_preference = EXCLUDED.follow_up_preference,
      source = EXCLUDED.source,
      source_page = EXCLUDED.source_page,
      form_type = EXCLUDED.form_type,
      interest_source = EXCLUDED.interest_source,
      utm = EXCLUDED.utm,
      landing_page = EXCLUDED.landing_page,
      referrer = EXCLUDED.referrer,
      status = EXCLUDED.status,
      assigned_marketing = EXCLUDED.assigned_marketing,
      marketing_id = EXCLUDED.marketing_id,
      referral_code = EXCLUDED.referral_code,
      referral_source = EXCLUDED.referral_source,
      referral_attributed_at = EXCLUDED.referral_attributed_at,
      next_follow_up_date = EXCLUDED.next_follow_up_date,
      next_follow_up_time = EXCLUDED.next_follow_up_time,
      communication_consent = EXCLUDED.communication_consent,
      communication_consent_at = EXCLUDED.communication_consent_at,
      marketing_consent = EXCLUDED.marketing_consent,
      marketing_consent_at = EXCLUDED.marketing_consent_at,
      consultation_id = EXCLUDED.consultation_id,
      client_id = EXCLUDED.client_id,
      notes = EXCLUDED.notes,
      activities = EXCLUDED.activities,
      follow_up_history = EXCLUDED.follow_up_history,
      updated_at = EXCLUDED.updated_at`,
    [
      lead.id,
      lead.name,
      lead.company || null,
      lead.industry || null,
      lead.serviceInterest || null,
      lead.requestType || null,
      lead.description || null,
      lead.email || null,
      lead.whatsapp || '',
      lead.phone || null,
      lead.address || null,
      lead.budget || null,
      lead.timeline || null,
      lead.followUpPreference || null,
      lead.source || 'Direct Traffic',
      lead.sourcePage || lead.landingPage || null,
      lead.formType || null,
      lead.interestSource || null,
      JSON.stringify(lead.utm || {}),
      lead.landingPage || lead.sourcePage || null,
      lead.referrer || null,
      lead.status || 'New Lead',
      lead.assignedMarketing || null,
      lead.marketingId || null,
      lead.referralCode || null,
      lead.referralSource || null,
      lead.referralAttributedAt || null,
      lead.nextFollowUpDate || null,
      lead.nextFollowUpTime || null,
      lead.consentGiven !== false,
      lead.communicationConsent !== undefined ? Boolean(lead.communicationConsent) : lead.consentGiven !== false,
      lead.communicationConsentAt || null,
      Boolean(lead.marketingConsent),
      lead.marketingConsentAt || null,
      lead.submissionId || null,
      lead.consultationId || null,
      lead.clientId || null,
      JSON.stringify(lead.notes || []),
      JSON.stringify(lead.activities || []),
      JSON.stringify(lead.followUpHistory || []),
      lead.createdAt || new Date().toISOString(),
      lead.updatedAt || new Date().toISOString(),
    ]
  );
}

async function syncLeadActivitiesWithClient(client: pg.PoolClient, lead: any): Promise<void> {
  if (!lead?.id || !Array.isArray(lead.activities) || lead.activities.length === 0) return;
  for (let i = 0; i < lead.activities.length; i++) {
    const act = lead.activities[i];
    if (!act || typeof act !== 'object') continue;
    const actId = buildDeterministicLeadActivityId(lead.id, act, i);
    const createdAt = act.date || lead.updatedAt || lead.createdAt || new Date().toISOString();
    await client.query(
      `INSERT INTO lead_activities (
        id, lead_id, activity_type, channel, actor, action, note, metadata, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)
      ON CONFLICT (id) DO NOTHING`,
      [
        actId,
        lead.id,
        typeof act.activityType === 'string' && act.activityType.trim()
          ? act.activityType.trim().slice(0, 64)
          : 'activity',
        typeof act.channel === 'string' && act.channel.trim()
          ? act.channel.trim().slice(0, 32)
          : null,
        String(act.user || 'System').slice(0, 128),
        String(act.action || 'Aktivitas Lead').slice(0, 160),
        act.note ? String(act.note) : null,
        JSON.stringify(act.metadata && typeof act.metadata === 'object' ? act.metadata : {}),
        createdAt,
      ]
    );
  }
}

export async function upsertLeadAndActivitiesInPostgres(lead: any): Promise<boolean> {
  if (!pool || !lead?.id) return false;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await upsertLeadRowWithClient(client, lead);
    await syncLeadActivitiesWithClient(client, lead);
    await client.query('COMMIT');
    return true;
  } catch (err: any) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {}
    console.warn('[PostgreSQL] upsertLeadAndActivitiesInPostgres warning:', err?.message);
    return false;
  } finally {
    client.release();
  }
}

export async function deleteLeadInPostgres(leadId: string): Promise<boolean> {
  if (!pool || !leadId) return false;
  try {
    // ON DELETE CASCADE automatically removes linked rows from lead_activities
    await pool.query('DELETE FROM leads WHERE id = $1', [leadId]);
    return true;
  } catch (err: any) {
    console.warn('[PostgreSQL] deleteLeadInPostgres warning:', err?.message);
    return false;
  }
}

export async function fetchLeadsAndActivitiesFromPostgres(): Promise<{
  leads: any[];
  activitiesByLeadId: Record<string, any[]>;
} | null> {
  if (!pool) return null;
  try {
    const [leadsRes, actsRes] = await Promise.all([
      pool.query(
        `SELECT id, name, company, industry, service_interest, request_type, description,
                email, whatsapp, phone, address, budget, timeline, follow_up_preference,
                source, source_page, form_type, interest_source, utm, landing_page, referrer,
                status, assigned_marketing, marketing_id, referral_code, referral_source, referral_attributed_at,
                next_follow_up_date, next_follow_up_time,
                consent_given, communication_consent, communication_consent_at,
                marketing_consent, marketing_consent_at, submission_id,
                consultation_id, client_id, notes, activities, follow_up_history,
                created_at, updated_at
         FROM leads
         ORDER BY created_at DESC`
      ),
      pool.query(
        `SELECT id, lead_id, activity_type, channel, actor, action, note, metadata, created_at
         FROM lead_activities
         ORDER BY created_at DESC`
      ),
    ]);

    const toIso = (val: any): string | undefined => {
      if (!val) return undefined;
      const d = val instanceof Date ? val : new Date(val);
      return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
    };

    const activitiesByLeadId: Record<string, any[]> = {};
    for (const row of actsRes.rows) {
      const lid = row.lead_id;
      if (!activitiesByLeadId[lid]) activitiesByLeadId[lid] = [];
      activitiesByLeadId[lid].push({
        id: row.id,
        leadId: row.lead_id,
        activityType: row.activity_type || 'activity',
        channel: row.channel || undefined,
        date: toIso(row.created_at) || new Date().toISOString(),
        user: row.actor || 'System',
        action: row.action,
        note: row.note || undefined,
        metadata: row.metadata && typeof row.metadata === 'object' ? row.metadata : undefined,
      });
    }

    const leads = leadsRes.rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      company: r.company || '',
      industry: r.industry || '',
      serviceInterest: r.service_interest || '',
      requestType: r.request_type || '',
      description: r.description || '',
      email: r.email || '',
      whatsapp: r.whatsapp || '',
      phone: r.phone || '',
      address: r.address || '',
      budget: r.budget || '',
      timeline: r.timeline || '',
      followUpPreference: r.follow_up_preference || '',
      source: r.source || 'Direct Traffic',
      sourcePage: r.source_page || r.landing_page || '',
      formType: r.form_type || undefined,
      interestSource: r.interest_source || '',
      utm: r.utm && typeof r.utm === 'object' ? r.utm : {},
      landingPage: r.landing_page || r.source_page || '',
      referrer: r.referrer || '',
      status: r.status || 'New Lead',
      assignedMarketing: r.assigned_marketing || 'Belum Ditugaskan',
      marketingId: r.marketing_id || undefined,
      referralCode: r.referral_code || undefined,
      referralSource: r.referral_source || undefined,
      referralAttributedAt: toIso(r.referral_attributed_at),
      nextFollowUpDate: r.next_follow_up_date || '',
      nextFollowUpTime: r.next_follow_up_time || '',
      consentGiven: r.consent_given !== false,
      communicationConsent: r.communication_consent !== false,
      communicationConsentAt: toIso(r.communication_consent_at),
      marketingConsent: Boolean(r.marketing_consent),
      marketingConsentAt: toIso(r.marketing_consent_at),
      submissionId: r.submission_id || undefined,
      consultationId: r.consultation_id || undefined,
      clientId: r.client_id || undefined,
      notes: Array.isArray(r.notes) ? r.notes : [],
      activities:
        activitiesByLeadId[r.id] && activitiesByLeadId[r.id].length > 0
          ? activitiesByLeadId[r.id]
          : Array.isArray(r.activities)
            ? r.activities
            : [],
      followUpHistory: Array.isArray(r.follow_up_history) ? r.follow_up_history : [],
      createdAt: toIso(r.created_at) || new Date().toISOString(),
      updatedAt: toIso(r.updated_at) || new Date().toISOString(),
    }));

    return { leads, activitiesByLeadId };
  } catch (err: any) {
    console.warn('[PostgreSQL] fetchLeadsAndActivitiesFromPostgres warning:', err?.message);
    return null;
  }
}

// ============================================================================
// FAST INDEXED SINGLE-ROW DEMO ACCESS & AUDIT LOG HELPERS
// Replaces heavy 19-table syncFromPostgresIfStale(true) & flushToStorage()
// on hot Private Demo Access verification, redemption, revocation & audit routes.
// ============================================================================

let ensureDemoAuditTablePromise: Promise<boolean> | null = null;
let ensureDemoAccessCoreTablesPromise: Promise<boolean> | null = null;
const DEMO_AUDIT_ADVISORY_LOCK_KEY = 88421033;
const DEMO_CORE_ADVISORY_LOCK_KEY = 88421034;

export async function ensureDemoAuditTable(options?: { force?: boolean }): Promise<boolean> {
  if (!pool) return false;
  if (options?.force) {
    ensureDemoAuditTablePromise = null;
  }
  if (!ensureDemoAuditTablePromise) {
    ensureDemoAuditTablePromise = (async () => {
      try {
        const chk = await queryWithTransientRetry(
          `SELECT to_regclass('public.demo_access_audit_logs') AS tbl`
        );
        if (chk.rows[0]?.tbl) return true;

        const runAuditDdl = async (exec: (sql: string, params?: any[]) => Promise<any>) => {
          await exec(`
            CREATE TABLE IF NOT EXISTS demo_access_audit_logs (
              id VARCHAR(64) PRIMARY KEY,
              code_ref VARCHAR(64),
              access_path VARCHAR(32) NOT NULL DEFAULT 'UNKNOWN',
              customer_name VARCHAR(255),
              customer_email VARCHAR(255),
              lead_id VARCHAR(64),
              request_id VARCHAR(64),
              demo_id VARCHAR(64),
              demo_slug VARCHAR(128) NOT NULL,
              verification_status VARCHAR(32) NOT NULL,
              reason VARCHAR(128),
              session_id VARCHAR(64),
              session_expires_at TIMESTAMPTZ,
              accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
          `);
          await exec(`CREATE INDEX IF NOT EXISTS idx_demo_audit_accessed_at ON demo_access_audit_logs (accessed_at DESC);`).catch(() => {});
          await exec(`CREATE INDEX IF NOT EXISTS idx_demo_audit_slug_accessed ON demo_access_audit_logs (demo_slug, accessed_at DESC);`).catch(() => {});
          await exec(`CREATE INDEX IF NOT EXISTS idx_demo_audit_lead_id ON demo_access_audit_logs (lead_id);`).catch(() => {});
        };

        if (typeof pool!.connect === 'function') {
          const client = await pool!.connect();
          try {
            lastDbConnectedAt = new Date().toISOString();
            await client.query('BEGIN');
            await client.query(`SET LOCAL lock_timeout = '8000ms'`);
            await client.query(`SELECT pg_advisory_xact_lock(${DEMO_AUDIT_ADVISORY_LOCK_KEY})`);
            await runAuditDdl((sql, params) => client.query(sql, params));
            await client.query('COMMIT');
          } catch (txErr) {
            try {
              await client.query('ROLLBACK');
            } catch (_) {}
            throw txErr;
          } finally {
            client.release();
          }
        } else {
          await runAuditDdl((sql, params) => queryWithTransientRetry(sql, params));
        }

        return true;
      } catch (err: any) {
        ensureDemoAuditTablePromise = null;
        console.warn('[PostgreSQL] ensureDemoAuditTable warning:', err?.code || '', err?.message || err);
        return false;
      }
    })();
  }
  return ensureDemoAuditTablePromise;
}

/**
 * Lightweight, non-blocking bootstrap for `demo_access_requests` and `demo_access_sessions`
 * so serverless cold-start Redemption works cleanly even without running the full 25-table DDL.
 */
export async function ensureDemoAccessCoreTables(options?: { force?: boolean }): Promise<boolean> {
  if (!pool) return false;
  if (options?.force) {
    ensureDemoAccessCoreTablesPromise = null;
  }
  if (!ensureDemoAccessCoreTablesPromise) {
    ensureDemoAccessCoreTablesPromise = (async () => {
      try {
        const chk = await queryWithTransientRetry(
          `SELECT to_regclass('public.demo_access_requests') AS req_tbl,
                  to_regclass('public.demo_access_sessions') AS sess_tbl,
                  EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public'
                      AND table_name = 'demo_access_requests'
                      AND column_name = 'customer_notes'
                  ) AS has_customer_notes`
        );
        const reqExists = Boolean(chk.rows[0]?.req_tbl);
        const sessExists = Boolean(chk.rows[0]?.sess_tbl);
        const hasCustomerNotes = Boolean(chk.rows[0]?.has_customer_notes);
        if (reqExists && sessExists && hasCustomerNotes) {
          return true;
        }

        const runCoreDdl = async (
          exec: (sql: string, params?: any[]) => Promise<any>,
          useSavepoints: boolean
        ) => {
          await exec(`
            CREATE TABLE IF NOT EXISTS demo_access_requests (
              id VARCHAR(64) PRIMARY KEY,
              lead_id VARCHAR(64) NOT NULL,
              full_name VARCHAR(255) NOT NULL,
              email VARCHAR(255) NOT NULL,
              whatsapp VARCHAR(64) NOT NULL,
              business_name VARCHAR(255) NOT NULL,
              business_category VARCHAR(128),
              business_website VARCHAR(255),
              selected_service VARCHAR(128) NOT NULL,
              customer_notes TEXT,
              demo_id VARCHAR(64) NOT NULL,
              demo_name VARCHAR(255) NOT NULL,
              demo_slug VARCHAR(128) NOT NULL,
              demo_url TEXT,
              approval_status VARCHAR(32) NOT NULL DEFAULT 'Pending Approval',
              access_status VARCHAR(32) NOT NULL DEFAULT 'Not Granted',
              pipeline_status VARCHAR(64) NOT NULL DEFAULT 'New Demo Request',
              sales_pic VARCHAR(128),
              access_grant_token_hash VARCHAR(128),
              registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
              reviewed_at TIMESTAMPTZ,
              reviewed_by VARCHAR(128),
              approved_at TIMESTAMPTZ,
              approved_by VARCHAR(128),
              rejected_at TIMESTAMPTZ,
              rejected_by VARCHAR(128),
              rejection_reason TEXT,
              granted_at TIMESTAMPTZ,
              expires_at TIMESTAMPTZ,
              revoked_at TIMESTAMPTZ,
              revoked_by VARCHAR(128),
              revoke_reason TEXT,
              first_accessed_at TIMESTAMPTZ,
              last_accessed_at TIMESTAMPTZ,
              total_access_count INTEGER NOT NULL DEFAULT 0,
              admin_notes JSONB DEFAULT '[]'::jsonb,
              approval_history JSONB DEFAULT '[]'::jsonb,
              extensions JSONB DEFAULT '[]'::jsonb,
              customer_notification JSONB DEFAULT '{}'::jsonb,
              code_status VARCHAR(32) DEFAULT 'Not Issued',
              active_code_id VARCHAR(64),
              code_issued_at TIMESTAMPTZ,
              code_expires_at TIMESTAMPTZ,
              code_redeemed_at TIMESTAMPTZ,
              demo_access_started_at TIMESTAMPTZ,
              demo_duration_hours INTEGER DEFAULT 168,
              active_session_id VARCHAR(64),
              updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
          `);
          await exec(`ALTER TABLE demo_access_requests ADD COLUMN IF NOT EXISTS customer_notes TEXT;`);
          if (useSavepoints) {
            await exec(`SAVEPOINT sp_core_demo_req_unique_pending`);
          }
          try {
            await exec(
              `CREATE UNIQUE INDEX IF NOT EXISTS idx_demo_requests_unique_pending
               ON demo_access_requests (lead_id, LOWER(demo_slug))
               WHERE approval_status IN ('Pending Approval', 'Under Review');`
            );
            if (useSavepoints) {
              await exec(`RELEASE SAVEPOINT sp_core_demo_req_unique_pending`);
            }
          } catch (idxErr: any) {
            if (useSavepoints) {
              await exec(`ROLLBACK TO SAVEPOINT sp_core_demo_req_unique_pending`);
              await exec(`RELEASE SAVEPOINT sp_core_demo_req_unique_pending`);
            }
            console.warn(
              '[PostgreSQL] Non-fatal warning creating idx_demo_requests_unique_pending:',
              idxErr?.code || '',
              idxErr?.message
            );
          }
          await exec(`
            CREATE TABLE IF NOT EXISTS demo_access_sessions (
              id VARCHAR(64) PRIMARY KEY,
              request_id VARCHAR(64) NOT NULL,
              lead_id VARCHAR(64) NOT NULL,
              code_id VARCHAR(64) NOT NULL,
              demo_id VARCHAR(64) NOT NULL,
              demo_slug VARCHAR(128) NOT NULL,
              status VARCHAR(32) NOT NULL DEFAULT 'Active',
              started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
              expires_at TIMESTAMPTZ NOT NULL,
              last_accessed_at TIMESTAMPTZ,
              revoked_at TIMESTAMPTZ,
              access_count INTEGER NOT NULL DEFAULT 0,
              updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
          `);
        };

        if (typeof pool!.connect === 'function') {
          const client = await pool!.connect();
          try {
            lastDbConnectedAt = new Date().toISOString();
            await client.query('BEGIN');
            await client.query(`SET LOCAL lock_timeout = '8000ms'`);
            await client.query(`SELECT pg_advisory_xact_lock(${DEMO_CORE_ADVISORY_LOCK_KEY})`);
            await runCoreDdl((sql, params) => client.query(sql, params), true);
            await client.query('COMMIT');
          } catch (txErr) {
            try {
              await client.query('ROLLBACK');
            } catch (_) {}
            throw txErr;
          } finally {
            client.release();
          }
        } else {
          await runCoreDdl((sql, params) => queryWithTransientRetry(sql, params), false);
        }

        return true;
      } catch (err: any) {
        ensureDemoAccessCoreTablesPromise = null;
        console.warn('[PostgreSQL] ensureDemoAccessCoreTables warning:', err?.code || '', err?.message || err);
        return false;
      }
    })();
  }
  return ensureDemoAccessCoreTablesPromise;
}

function toIsoOpt(val: any): string | undefined {
  if (!val) return undefined;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

const DEMO_REQUEST_SELECT_COLS = `
  id, lead_id, full_name, email, whatsapp, business_name, business_category,
  business_website, selected_service, customer_notes, demo_id, demo_name, demo_slug, demo_url,
  approval_status, access_status, pipeline_status, sales_pic, access_grant_token_hash,
  registered_at, reviewed_at, reviewed_by, approved_at, approved_by,
  rejected_at, rejected_by, rejection_reason, granted_at, expires_at,
  revoked_at, revoked_by, revoke_reason, first_accessed_at, last_accessed_at,
  total_access_count, admin_notes, approval_history, extensions, customer_notification,
  code_status, active_code_id, code_issued_at, code_expires_at, code_redeemed_at,
  demo_access_started_at, demo_duration_hours, active_session_id, updated_at
`;

function mapPgDemoRequestRow(r: any): any {
  const registeredAtIso = toIsoOpt(r.registered_at) || new Date().toISOString();
  return {
    id: r.id,
    leadId: r.lead_id,
    fullName: r.full_name,
    email: r.email,
    whatsapp: r.whatsapp,
    businessName: r.business_name,
    businessCategory: r.business_category || undefined,
    businessWebsite: r.business_website || undefined,
    selectedService: r.selected_service,
    customerNotes: r.customer_notes || undefined,
    demoId: r.demo_id,
    demoName: r.demo_name,
    demoSlug: r.demo_slug,
    demoUrl: r.demo_url || undefined,
    approvalStatus: r.approval_status,
    accessStatus: r.access_status,
    pipelineStatus: r.pipeline_status,
    salesPic: r.sales_pic || undefined,
    accessGrantTokenHash: r.access_grant_token_hash || undefined,
    registeredAt: registeredAtIso,
    registrationDate: registeredAtIso.slice(0, 10),
    registrationTime: registeredAtIso.slice(11, 19),
    reviewedAt: toIsoOpt(r.reviewed_at),
    reviewedBy: r.reviewed_by || undefined,
    approvedAt: toIsoOpt(r.approved_at),
    approvedBy: r.approved_by || undefined,
    rejectedAt: toIsoOpt(r.rejected_at),
    rejectedBy: r.rejected_by || undefined,
    rejectionReason: r.rejection_reason || undefined,
    grantedAt: toIsoOpt(r.granted_at),
    expiresAt: toIsoOpt(r.expires_at),
    revokedAt: toIsoOpt(r.revoked_at),
    revokedBy: r.revoked_by || undefined,
    revokeReason: r.revoke_reason || undefined,
    firstAccessedAt: toIsoOpt(r.first_accessed_at),
    lastAccessedAt: toIsoOpt(r.last_accessed_at),
    totalAccessCount: Number(r.total_access_count || 0),
    adminNotes: Array.isArray(r.admin_notes) ? r.admin_notes : [],
    approvalHistory: Array.isArray(r.approval_history) ? r.approval_history : [],
    extensions: Array.isArray(r.extensions) ? r.extensions : [],
    customerNotification:
      r.customer_notification && typeof r.customer_notification === 'object'
        ? r.customer_notification
        : undefined,
    codeStatus: r.code_status || 'Not Issued',
    activeCodeId: r.active_code_id || undefined,
    codeIssuedAt: toIsoOpt(r.code_issued_at),
    codeExpiresAt: toIsoOpt(r.code_expires_at),
    codeRedeemedAt: toIsoOpt(r.code_redeemed_at),
    demoAccessStartedAt: toIsoOpt(r.demo_access_started_at),
    demoDurationHours: Number(r.demo_duration_hours || 168),
    activeSessionId: r.active_session_id || undefined,
    sessionId: r.active_session_id || undefined,
    updatedAt: toIsoOpt(r.updated_at),
  };
}

export async function fetchDemoRequestByIdFromPostgres(requestId: string): Promise<any | null> {
  if (!pool || !requestId) return null;
  try {
    await ensureDemoAccessCoreTables();
    const res = await pool.query(
      `SELECT ${DEMO_REQUEST_SELECT_COLS}
       FROM demo_access_requests
       WHERE id = $1
       LIMIT 1`,
      [requestId]
    );
    const r = res.rows[0];
    if (!r) return null;
    return mapPgDemoRequestRow(r);
  } catch (err: any) {
    console.warn('[PostgreSQL] fetchDemoRequestByIdFromPostgres warning:', err?.message);
    return null;
  }
}

export async function fetchDemoRequestsFromPostgres(limit = 500): Promise<any[] | null> {
  if (!pool) return null;
  const safeLimit = Math.min(2000, Math.max(1, Number(limit) || 500));
  try {
    await ensureDemoAccessCoreTables();
    const res = await queryWithTransientRetry(
      `SELECT ${DEMO_REQUEST_SELECT_COLS}
       FROM demo_access_requests
       ORDER BY registered_at DESC
       LIMIT $1`,
      [safeLimit]
    );
    return res.rows.map(mapPgDemoRequestRow);
  } catch (err: any) {
    console.warn('[PostgreSQL] fetchDemoRequestsFromPostgres warning:', err?.message);
    return null;
  }
}

export async function findActivePendingDemoRequestInPostgres(
  leadId: string,
  demoSlug: string
): Promise<any | null> {
  if (!pool || !leadId || !demoSlug) return null;
  try {
    await ensureDemoAccessCoreTables();
    const res = await queryWithTransientRetry(
      `SELECT ${DEMO_REQUEST_SELECT_COLS}
       FROM demo_access_requests
       WHERE lead_id = $1
         AND LOWER(demo_slug) = LOWER($2)
         AND approval_status IN ('Pending Approval', 'Under Review')
       ORDER BY registered_at DESC
       LIMIT 1`,
      [leadId, demoSlug]
    );
    const r = res.rows[0];
    return r ? mapPgDemoRequestRow(r) : null;
  } catch (err: any) {
    console.warn('[PostgreSQL] findActivePendingDemoRequestInPostgres warning:', err?.message);
    return null;
  }
}

export async function fetchDemoSessionByIdFromPostgres(sessionId: string): Promise<{
  id: string;
  requestId: string;
  leadId: string;
  codeId: string;
  demoId: string;
  demoSlug: string;
  status: string;
  startedAt: string;
  expiresAt: string;
  lastAccessedAt?: string;
  revokedAt?: string;
  accessCount: number;
} | null> {
  if (!pool || !sessionId) return null;
  try {
    const res = await pool.query(
      `SELECT id, request_id, lead_id, code_id, demo_id, demo_slug,
              status, started_at, expires_at, last_accessed_at, revoked_at, access_count
       FROM demo_access_sessions
       WHERE id = $1
       LIMIT 1`,
      [sessionId]
    );
    const r = res.rows[0];
    if (!r) return null;
    return {
      id: r.id,
      requestId: r.request_id,
      leadId: r.lead_id,
      codeId: r.code_id,
      demoId: r.demo_id,
      demoSlug: r.demo_slug,
      status: r.status,
      startedAt: toIsoOpt(r.started_at) || new Date().toISOString(),
      expiresAt: toIsoOpt(r.expires_at) || new Date().toISOString(),
      lastAccessedAt: toIsoOpt(r.last_accessed_at),
      revokedAt: toIsoOpt(r.revoked_at),
      accessCount: Number(r.access_count || 0),
    };
  } catch (err: any) {
    console.warn('[PostgreSQL] fetchDemoSessionByIdFromPostgres warning:', err?.message);
    return null;
  }
}

export async function fetchDemoCodesBySlugFromPostgres(demoSlug: string): Promise<
  Array<{
    id: string;
    requestId: string;
    leadId: string;
    demoId: string;
    demoSlug: string;
    email: string;
    codeHash: string;
    codeSalt: string;
    status: string;
    issuedBy: string;
    issuedAt: string;
    expiresAt?: string;
    redeemedAt?: string;
    revokedAt?: string;
    note?: string;
  }> | null
> {
  if (!pool) return null;
  try {
    // Indexed lookup prioritizing requested slug first, limited to recent codes so latency stays <15ms
    const res = await pool.query(
      `SELECT id, request_id, lead_id, demo_id, demo_slug, email,
              code_hash, code_salt, status, issued_by, issued_at,
              expires_at, redeemed_at, revoked_at, note
       FROM demo_access_codes
       WHERE demo_slug = $1
       ORDER BY issued_at DESC
       LIMIT 250`,
      [demoSlug]
    );
    return res.rows.map((r: any) => ({
      id: r.id,
      requestId: r.request_id,
      leadId: r.lead_id,
      demoId: r.demo_id,
      demoSlug: r.demo_slug,
      email: r.email,
      codeHash: r.code_hash,
      codeSalt: r.code_salt,
      status: r.status,
      issuedBy: r.issued_by,
      issuedAt: toIsoOpt(r.issued_at) || new Date().toISOString(),
      expiresAt: toIsoOpt(r.expires_at),
      redeemedAt: toIsoOpt(r.redeemed_at),
      revokedAt: toIsoOpt(r.revoked_at),
      note: r.note || undefined,
    }));
  } catch (err: any) {
    console.warn('[PostgreSQL] fetchDemoCodesBySlugFromPostgres warning:', err?.message);
    return null;
  }
}

export async function claimDemoAccessCodeInPostgres(
  codeId: string,
  redeemedAtIso: string
): Promise<'claimed' | 'already_used_or_inactive' | 'no_db'> {
  if (!pool) return 'no_db';
  try {
    const res = await pool.query(
      `UPDATE demo_access_codes
       SET status = 'Redeemed', redeemed_at = $2, updated_at = NOW()
       WHERE id = $1
         AND status = 'Active'
         AND (expires_at IS NULL OR expires_at > $2::timestamptz)
       RETURNING id`,
      [codeId, redeemedAtIso]
    );
    return res.rowCount && res.rowCount > 0 ? 'claimed' : 'already_used_or_inactive';
  } catch (err: any) {
    console.warn('[PostgreSQL] claimDemoAccessCodeInPostgres warning:', err?.message);
    return 'no_db';
  }
}

export async function upsertDemoRequestInPostgresWithStatus(
  reg: any
): Promise<{ ok: boolean; duplicatePending?: boolean; existingRequest?: any }> {
  if (!pool || !reg?.id) return { ok: false };
  try {
    const coreReady = await ensureDemoAccessCoreTables();
    if (!coreReady) return { ok: false };
    await queryWithTransientRetry(
      `INSERT INTO demo_access_requests (
         id, lead_id, full_name, email, whatsapp, business_name, business_category,
         business_website, selected_service, customer_notes, demo_id, demo_name, demo_slug, demo_url,
         approval_status, access_status, pipeline_status, sales_pic, access_grant_token_hash,
         registered_at, reviewed_at, reviewed_by, approved_at, approved_by,
         rejected_at, rejected_by, rejection_reason, granted_at, expires_at,
         revoked_at, revoked_by, revoke_reason, first_accessed_at, last_accessed_at,
         total_access_count, admin_notes, approval_history, extensions, customer_notification,
         code_status, active_code_id, code_issued_at, code_expires_at, code_redeemed_at,
         demo_access_started_at, demo_duration_hours, active_session_id, updated_at
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,
         $20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,
         $36::jsonb,$37::jsonb,$38::jsonb,$39::jsonb,$40,$41,$42,$43,$44,$45,$46,$47,NOW()
       )
       ON CONFLICT (id) DO UPDATE SET
         customer_notes = COALESCE(EXCLUDED.customer_notes, demo_access_requests.customer_notes),
         approval_status = EXCLUDED.approval_status,
         access_status = EXCLUDED.access_status,
         pipeline_status = EXCLUDED.pipeline_status,
         sales_pic = EXCLUDED.sales_pic,
         access_grant_token_hash = EXCLUDED.access_grant_token_hash,
         reviewed_at = EXCLUDED.reviewed_at,
         reviewed_by = EXCLUDED.reviewed_by,
         approved_at = EXCLUDED.approved_at,
         approved_by = EXCLUDED.approved_by,
         rejected_at = EXCLUDED.rejected_at,
         rejected_by = EXCLUDED.rejected_by,
         rejection_reason = EXCLUDED.rejection_reason,
         granted_at = EXCLUDED.granted_at,
         expires_at = EXCLUDED.expires_at,
         revoked_at = EXCLUDED.revoked_at,
         revoked_by = EXCLUDED.revoked_by,
         revoke_reason = EXCLUDED.revoke_reason,
         first_accessed_at = EXCLUDED.first_accessed_at,
         last_accessed_at = EXCLUDED.last_accessed_at,
         total_access_count = EXCLUDED.total_access_count,
         admin_notes = EXCLUDED.admin_notes,
         approval_history = EXCLUDED.approval_history,
         extensions = EXCLUDED.extensions,
         customer_notification = EXCLUDED.customer_notification,
         code_status = EXCLUDED.code_status,
         active_code_id = EXCLUDED.active_code_id,
         code_issued_at = EXCLUDED.code_issued_at,
         code_expires_at = EXCLUDED.code_expires_at,
         code_redeemed_at = EXCLUDED.code_redeemed_at,
         demo_access_started_at = EXCLUDED.demo_access_started_at,
         demo_duration_hours = EXCLUDED.demo_duration_hours,
         active_session_id = EXCLUDED.active_session_id,
         updated_at = NOW()
       WHERE NOT (
         demo_access_requests.approval_status = 'Pending Approval'
         AND EXCLUDED.approval_status = 'Approved'
         AND demo_access_requests.approved_at IS NULL
         AND COALESCE((
           SELECT MAX((entry->>'timestamp')::timestamptz)
           FROM jsonb_array_elements(COALESCE(demo_access_requests.approval_history, '[]'::jsonb)) AS entry
           WHERE entry->>'action' = 'Reset to Pending'
             AND (entry->>'timestamp') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T'
         ), demo_access_requests.updated_at) >= COALESCE(EXCLUDED.approved_at, '-infinity'::timestamptz)
       )`,
      [
        reg.id,
        reg.leadId || '',
        reg.fullName || '',
        reg.email || '',
        reg.whatsapp || '',
        reg.businessName || '',
        reg.businessCategory || null,
        reg.businessWebsite || null,
        reg.selectedService || 'Website',
        reg.customerNotes || null,
        reg.demoId || '',
        reg.demoName || '',
        reg.demoSlug || '',
        reg.demoUrl || null,
        reg.approvalStatus || 'Pending Approval',
        reg.accessStatus || 'Not Granted',
        reg.pipelineStatus || 'New Demo Request',
        reg.salesPic || null,
        reg.accessGrantTokenHash || null,
        reg.registeredAt || new Date().toISOString(),
        reg.reviewedAt || null,
        reg.reviewedBy || null,
        reg.approvedAt || null,
        reg.approvedBy || null,
        reg.rejectedAt || null,
        reg.rejectedBy || null,
        reg.rejectionReason || null,
        reg.grantedAt || null,
        reg.expiresAt || null,
        reg.revokedAt || null,
        reg.revokedBy || null,
        reg.revokeReason || null,
        reg.firstAccessedAt || null,
        reg.lastAccessedAt || null,
        Number(reg.totalAccessCount || 0),
        JSON.stringify(reg.adminNotes || []),
        JSON.stringify(reg.approvalHistory || []),
        JSON.stringify(reg.extensions || []),
        JSON.stringify(reg.customerNotification || {}),
        reg.codeStatus || 'Not Issued',
        reg.activeCodeId || null,
        reg.codeIssuedAt || null,
        reg.codeExpiresAt || null,
        reg.codeRedeemedAt || null,
        reg.demoAccessStartedAt || null,
        Number(reg.demoDurationHours || 168),
        reg.activeSessionId || reg.sessionId || null,
      ],
      { maxRetries: 0 }
    );
    return { ok: true };
  } catch (err: any) {
    if (err?.code === '23505' && reg?.leadId && reg?.demoSlug) {
      const existingRequest = await findActivePendingDemoRequestInPostgres(reg.leadId, reg.demoSlug);
      if (existingRequest) {
        return { ok: true, duplicatePending: true, existingRequest };
      }
    }
    console.warn('[PostgreSQL] upsertDemoRequestInPostgres warning:', err?.message);
    return { ok: false };
  }
}

/**
 * Atomically resets a single Demo Access request to Pending Approval inside ONE PostgreSQL transaction:
 * 1. Revokes all linked owner_demo_codes (ACTIVE/USED -> REVOKED, preserving redemption audit fields).
 * 2. Revokes all linked demo_access_codes (Active/Redeemed -> Revoked).
 * 3. Revokes all linked active demo_access_sessions (Active -> Revoked).
 * 4. Resets demo_access_requests row directly with cleared approval/code/session refs and new audit entry.
 * 5. Locks and patches live app_state ('admin_store') JSONB snapshot so stale in-memory snapshots cannot revert it.
 */
export async function resetDemoRequestToPendingInPostgres(params: {
  requestId: string;
  nowIso: string;
  actorLabel: string;
  reason: string;
  fallbackReg: any;
  previousQuickCodeId?: string;
  previousQuickCode?: string;
  previousAccessCodeId?: string;
  previousSessionId?: string;
  leadActivityId: string;
  activityLogEntry: any;
}): Promise<{
  committed: boolean;
  appStateUpdatedAt: number | null;
  revokedOwnerCodes: string[];
  revokedAccessCodeIds: string[];
  revokedSessionIds: string[];
  approvalHistory: any[];
  updatedRequest: any;
}> {
  if (!pool) {
    throw new Error('PostgreSQL database pool is not configured.');
  }
  await ensureDemoAccessCoreTables();
  await ensureOwnerDemoCodesTable();

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Lock the authoritative app_state row first (consistent lock ordering)
    const stateRes = await client.query(
      `SELECT value, updated_at FROM app_state WHERE key = $1 FOR UPDATE`,
      ['admin_store']
    );
    const liveState: any =
      stateRes.rows.length > 0 && stateRes.rows[0].value && typeof stateRes.rows[0].value === 'object'
        ? stateRes.rows[0].value
        : null;

    // Lock target demo_access_requests row if present
    const reqRes = await client.query(
      `SELECT ${DEMO_REQUEST_SELECT_COLS}
       FROM demo_access_requests
       WHERE id = $1
       FOR UPDATE`,
      [params.requestId]
    );
    const pgReq = reqRes.rows[0] ? mapPgDemoRequestRow(reqRes.rows[0]) : null;
    const stateReq = liveState && Array.isArray(liveState.demoRegistrations)
      ? liveState.demoRegistrations.find((r: any) => r?.id === params.requestId)
      : null;

    const baseReg = pgReq || stateReq || params.fallbackReg;
    if (!baseReg) {
      throw new Error('Permohonan demo tidak ditemukan di database.');
    }

    const previousStatus = baseReg.approvalStatus || 'Approved';
    const prevQuickCodeId =
      params.previousQuickCodeId || stateReq?.activeQuickCodeId || undefined;
    const prevQuickCodeRaw =
      params.previousQuickCode || stateReq?.activeQuickCode || '';
    const prevQuickCode = prevQuickCodeRaw
      ? String(prevQuickCodeRaw).trim().toUpperCase()
      : '';
    const prevAccessCodeId =
      params.previousAccessCodeId || pgReq?.activeCodeId || stateReq?.activeCodeId || undefined;
    const prevSessionId =
      params.previousSessionId || pgReq?.activeSessionId || stateReq?.activeSessionId || undefined;

    const revokedOwnerCodesSet = new Set<string>();
    const revokedAccessCodeIdsSet = new Set<string>();
    const revokedSessionIdsSet = new Set<string>();
    if (prevSessionId) revokedSessionIdsSet.add(String(prevSessionId));

    // 1. Revoke linked owner_demo_codes (both ACTIVE and USED)
    const ownerConds: string[] = ['demo_request_id = $1', 'used_request_id = $1'];
    const ownerParams: any[] = [params.requestId];
    if (prevQuickCodeId) {
      ownerParams.push(prevQuickCodeId);
      ownerConds.push(`id = $${ownerParams.length}`);
    }
    if (prevQuickCode) {
      ownerParams.push(prevQuickCode);
      ownerConds.push(`UPPER(BTRIM(code)) = $${ownerParams.length}`);
    }
    const ownerLookupRes = await client.query(
      `SELECT id, code, status, used_session_id
       FROM owner_demo_codes
       WHERE ${ownerConds.join(' OR ')}
       FOR UPDATE`,
      ownerParams
    );
    const ownerIdsToRevoke: string[] = [];
    for (const row of ownerLookupRes.rows) {
      if (row.used_session_id) {
        revokedSessionIdsSet.add(String(row.used_session_id));
      }
      const st = String(row.status || '').toUpperCase();
      if (st === 'ACTIVE' || st === 'USED') {
        ownerIdsToRevoke.push(String(row.id));
        revokedOwnerCodesSet.add(String(row.code));
      }
    }
    if (ownerIdsToRevoke.length > 0) {
      await client.query(
        `UPDATE owner_demo_codes
         SET status = 'REVOKED',
             revoked_at = COALESCE(revoked_at, $2::timestamptz),
             revoked_by = $3,
             revoked_reason = $4,
             demo_access_status = 'Revoked',
             updated_at = NOW()
         WHERE id = ANY($1::text[])`,
        [ownerIdsToRevoke, params.nowIso, params.actorLabel, params.reason]
      );
    }

    // 2. Revoke linked demo_access_codes
    const codeUpdateRes = await client.query(
      `UPDATE demo_access_codes
       SET status = 'Revoked',
           revoked_at = COALESCE(revoked_at, $2::timestamptz),
           note = CASE WHEN COALESCE(note, '') = '' THEN $3 ELSE note || ' | ' || $3 END,
           updated_at = NOW()
       WHERE (request_id = $1 OR ($4::text IS NOT NULL AND id = $4))
         AND status IN ('Active', 'Redeemed')
       RETURNING id`,
      [params.requestId, params.nowIso, params.reason, prevAccessCodeId || null]
    );
    for (const row of codeUpdateRes.rows) {
      revokedAccessCodeIdsSet.add(String(row.id));
    }

    // 3. Revoke all linked active demo_access_sessions
    const sessionIdsList = Array.from(revokedSessionIdsSet);
    const sessUpdateRes = await client.query(
      `UPDATE demo_access_sessions
       SET status = 'Revoked',
           revoked_at = COALESCE(revoked_at, $2::timestamptz),
           updated_at = NOW()
       WHERE (request_id = $1 OR ($3::text[] IS NOT NULL AND array_length($3::text[], 1) > 0 AND id = ANY($3::text[])))
         AND status = 'Active'
       RETURNING id`,
      [params.requestId, params.nowIso, sessionIdsList]
    );
    for (const row of sessUpdateRes.rows) {
      revokedSessionIdsSet.add(String(row.id));
    }

    const revokedOwnerCodes = Array.from(revokedOwnerCodesSet);
    const revokedAccessCodeIds = Array.from(revokedAccessCodeIdsSet);
    const revokedSessionIds = Array.from(revokedSessionIdsSet);

    // Build authoritative audit entry preserving prior history
    const mergedHistory: any[] = [];
    const seenAuditIds = new Set<string>();
    const addHistory = (arr: any) => {
      if (!Array.isArray(arr)) return;
      for (const item of arr) {
        if (!item) continue;
        const key = item.id || `${item.timestamp}-${item.action}`;
        if (seenAuditIds.has(key)) continue;
        seenAuditIds.add(key);
        mergedHistory.push(item);
      }
    };
    addHistory(pgReq?.approvalHistory);
    addHistory(stateReq?.approvalHistory);
    addHistory(params.fallbackReg?.approvalHistory);
    mergedHistory.sort((a, b) => Date.parse(b?.timestamp || '') - Date.parse(a?.timestamp || ''));

    const summaryParts: string[] = [
      `Status dikembalikan dari "${previousStatus}" ke "Pending Approval"`,
      `owner_demo_codes dicabut: ${revokedOwnerCodes.length}${revokedOwnerCodes.length ? ` (${revokedOwnerCodes.join(', ')})` : ''}`,
      `demo_access_codes dicabut: ${revokedAccessCodeIds.length}`,
      `sesi dicabut: ${revokedSessionIds.length}`,
    ];
    const auditEntry = {
      id: `AUD-${Date.now().toString(36).toUpperCase()}-RST`,
      timestamp: params.nowIso,
      actor: params.actorLabel,
      action: 'Reset to Pending',
      note: `${summaryParts.join(' · ')}. Alasan: ${params.reason}`,
    };
    const nextApprovalHistory = [auditEntry, ...mergedHistory];

    // 4. Directly update demo_access_requests (or insert if missing) with cleared approval/code/session fields
    if (pgReq) {
      await client.query(
        `UPDATE demo_access_requests
         SET approval_status = 'Pending Approval',
             access_status = 'Not Granted',
             code_status = 'Not Issued',
             pipeline_status = 'New Demo Request',
             approved_at = NULL,
             approved_by = NULL,
             granted_at = NULL,
             expires_at = NULL,
             demo_access_started_at = NULL,
             access_grant_token_hash = NULL,
             active_code_id = NULL,
             code_issued_at = NULL,
             code_expires_at = NULL,
             code_redeemed_at = NULL,
             active_session_id = NULL,
             revoked_at = NULL,
             revoked_by = NULL,
             revoke_reason = NULL,
             approval_history = $2::jsonb,
             updated_at = NOW()
         WHERE id = $1`,
        [params.requestId, JSON.stringify(nextApprovalHistory)]
      );
    } else {
      await client.query(
        `INSERT INTO demo_access_requests (
           id, lead_id, full_name, email, whatsapp, business_name, business_category,
           business_website, selected_service, customer_notes, demo_id, demo_name, demo_slug, demo_url,
           approval_status, access_status, pipeline_status, sales_pic, access_grant_token_hash,
           registered_at, reviewed_at, reviewed_by, approved_at, approved_by,
           rejected_at, rejected_by, rejection_reason, granted_at, expires_at,
           revoked_at, revoked_by, revoke_reason, first_accessed_at, last_accessed_at,
           total_access_count, admin_notes, approval_history, extensions, customer_notification,
           code_status, active_code_id, code_issued_at, code_expires_at, code_redeemed_at,
           demo_access_started_at, demo_duration_hours, active_session_id, updated_at
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,
           'Pending Approval','Not Granted','New Demo Request',$15,NULL,
           $16,$17,$18,NULL,NULL,
           $19,$20,$21,NULL,NULL,
           NULL,NULL,NULL,$22,$23,
           $24,$25::jsonb,$26::jsonb,$27::jsonb,$28::jsonb,
           'Not Issued',NULL,NULL,NULL,NULL,
           NULL,$29,NULL,NOW()
         )`,
        [
          baseReg.id,
          baseReg.leadId || '',
          baseReg.fullName || '',
          baseReg.email || '',
          baseReg.whatsapp || '',
          baseReg.businessName || '',
          baseReg.businessCategory || null,
          baseReg.businessWebsite || null,
          baseReg.selectedService || 'Website',
          baseReg.customerNotes || null,
          baseReg.demoId || '',
          baseReg.demoName || '',
          baseReg.demoSlug || '',
          baseReg.demoUrl || null,
          baseReg.salesPic || null,
          baseReg.registeredAt || params.nowIso,
          baseReg.reviewedAt || null,
          baseReg.reviewedBy || null,
          baseReg.rejectedAt || null,
          baseReg.rejectedBy || null,
          baseReg.rejectionReason || null,
          baseReg.firstAccessedAt || null,
          baseReg.lastAccessedAt || null,
          Number(baseReg.totalAccessCount || 0),
          JSON.stringify(baseReg.adminNotes || []),
          JSON.stringify(nextApprovalHistory),
          JSON.stringify(baseReg.extensions || []),
          JSON.stringify(baseReg.customerNotification || {}),
          Number(baseReg.demoDurationHours || 168),
        ]
      );
    }

    // 5. Patch live app_state ('admin_store') inside the exact same transaction
    const resetPatch = (r: any) => {
      const copy = { ...(r || {}) };
      copy.approvalStatus = 'Pending Approval';
      copy.accessStatus = 'Not Granted';
      copy.codeStatus = 'Not Issued';
      copy.pipelineStatus = 'New Demo Request';
      copy.resetAt = params.nowIso;
      copy.updatedAt = params.nowIso;
      delete copy.approvedAt;
      delete copy.approvedBy;
      delete copy.grantedAt;
      delete copy.expiresAt;
      delete copy.demoAccessStartedAt;
      delete copy.accessGrantTokenHash;
      delete copy.activeCodeId;
      delete copy.codeIssuedAt;
      delete copy.codeIssuedBy;
      delete copy.codeExpiresAt;
      delete copy.codeRedeemedAt;
      delete copy.activeSessionId;
      delete copy.activeQuickCode;
      delete copy.activeQuickCodeId;
      delete copy.activeQuickCodeCreatedAt;
      delete copy.activeQuickCodeExpiresAt;
      delete copy.activeQuickCodeStatus;
      delete copy.revokedAt;
      delete copy.revokedBy;
      delete copy.revokeReason;
      if (copy.marketingStatus === 'Demo Disetujui') {
        delete copy.marketingStatus;
      }
      copy.approvalHistory = nextApprovalHistory;
      return copy;
    };

    const updatedRequest = resetPatch(baseReg);
    let appStateUpdatedAt: number | null = null;

    if (liveState) {
      if (Array.isArray(liveState.demoRegistrations)) {
        let foundInState = false;
        liveState.demoRegistrations = liveState.demoRegistrations.map((r: any) => {
          if (r?.id === params.requestId) {
            foundInState = true;
            return resetPatch(r);
          }
          return r;
        });
        if (!foundInState) {
          liveState.demoRegistrations.unshift(updatedRequest);
        }
      }
      if (Array.isArray(liveState.ownerDemoCodes)) {
        const revokedUpper = new Set(revokedOwnerCodes.map((c) => c.trim().toUpperCase()));
        liveState.ownerDemoCodes = liveState.ownerDemoCodes.map((oc: any) => {
          const codeUpper = String(oc?.code || '').trim().toUpperCase();
          if (
            revokedUpper.has(codeUpper) ||
            oc?.demoRequestId === params.requestId ||
            oc?.usedRequestId === params.requestId
          ) {
            const st = String(oc?.status || '').toUpperCase();
            if (st === 'ACTIVE' || st === 'USED') {
              return {
                ...oc,
                status: 'REVOKED',
                revokedAt: oc.revokedAt || params.nowIso,
                revokedBy: params.actorLabel,
                revokedReason: params.reason,
                demoAccessStatus: 'Revoked',
              };
            }
          }
          return oc;
        });
      }
      if (Array.isArray(liveState.demoAccessCodes)) {
        const revokedCodeSet = new Set(revokedAccessCodeIds);
        liveState.demoAccessCodes = liveState.demoAccessCodes.map((c: any) => {
          if (
            revokedCodeSet.has(String(c?.id || '')) ||
            (c?.requestId === params.requestId && (c?.status === 'Active' || c?.status === 'Redeemed'))
          ) {
            return {
              ...c,
              status: 'Revoked',
              revokedAt: c.revokedAt || params.nowIso,
              note: c.note ? `${c.note} | ${params.reason}` : params.reason,
            };
          }
          return c;
        });
      }
      if (Array.isArray(liveState.demoAccessSessions)) {
        const revokedSessSet = new Set(revokedSessionIds);
        liveState.demoAccessSessions = liveState.demoAccessSessions.map((s: any) => {
          if (
            revokedSessSet.has(String(s?.id || '')) ||
            (s?.requestId === params.requestId && s?.status === 'Active')
          ) {
            return {
              ...s,
              status: 'Revoked',
              revokedAt: s.revokedAt || params.nowIso,
            };
          }
          return s;
        });
      }
      if (Array.isArray(liveState.leads) && baseReg.leadId) {
        liveState.leads = liveState.leads.map((l: any) => {
          if (l?.id !== baseReg.leadId) return l;
          const acts = Array.isArray(l.activities) ? [...l.activities] : [];
          acts.unshift({
            id: params.leadActivityId,
            leadId: l.id,
            activityType: 'demo',
            channel: 'Admin Permintaan Demo',
            date: params.nowIso,
            user: params.actorLabel,
            action: 'Reset Approval ke Pending Approval',
            note: `Permohonan ${params.requestId} (${baseReg.demoName}) dikembalikan ke Pending Approval. Kode dicabut: ${revokedOwnerCodes.length + revokedAccessCodeIds.length}, sesi dicabut: ${revokedSessionIds.length}. Alasan: ${params.reason}`,
          });
          return {
            ...l,
            accessStatus: 'Not Granted',
            status: l.status === 'Demo Access Granted' ? 'New Demo Request' : l.status,
            updatedAt: params.nowIso,
            activities: acts,
          };
        });
      }
      if (Array.isArray(liveState.activityLogs) && params.activityLogEntry) {
        liveState.activityLogs.unshift(params.activityLogEntry);
        if (liveState.activityLogs.length > 200) {
          liveState.activityLogs = liveState.activityLogs.slice(0, 200);
        }
      }

      const updStateRes = await client.query(
        `UPDATE app_state
         SET value = $1::jsonb, updated_at = NOW()
         WHERE key = $2
         RETURNING updated_at`,
        [JSON.stringify(liveState), 'admin_store']
      );
      appStateUpdatedAt = updStateRes.rows[0]?.updated_at
        ? new Date(updStateRes.rows[0].updated_at).getTime()
        : null;
    }

    // Update lead row in normalized leads table if present
    if (baseReg.leadId) {
      await client.query(
        `UPDATE leads
         SET access_status = 'Not Granted',
             status = CASE WHEN status = 'Demo Access Granted' THEN 'New Demo Request' ELSE status END,
             updated_at = NOW()
         WHERE id = $1`,
        [baseReg.leadId]
      ).catch(() => undefined);
    }

    await client.query('COMMIT');

    return {
      committed: true,
      appStateUpdatedAt,
      revokedOwnerCodes,
      revokedAccessCodeIds,
      revokedSessionIds,
      approvalHistory: nextApprovalHistory,
      updatedRequest,
    };
  } catch (err: any) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {}
    console.error('[PostgreSQL] resetDemoRequestToPendingInPostgres error:', err?.message || err);
    throw err;
  } finally {
    client.release();
  }
}

export async function upsertDemoRequestInPostgres(reg: any): Promise<boolean> {
  const res = await upsertDemoRequestInPostgresWithStatus(reg);
  return res.ok;
}

export async function upsertDemoSessionInPostgres(sess: {
  id: string;
  requestId: string;
  leadId: string;
  codeId: string;
  demoId: string;
  demoSlug: string;
  status: string;
  startedAt: string;
  expiresAt: string;
  lastAccessedAt?: string;
  revokedAt?: string;
  accessCount: number;
}): Promise<boolean> {
  if (!pool || !sess?.id) return false;
  try {
    const coreReady = await ensureDemoAccessCoreTables();
    if (!coreReady) return false;
    await queryWithTransientRetry(
      `INSERT INTO demo_access_sessions (
         id, request_id, lead_id, code_id, demo_id, demo_slug,
         status, started_at, expires_at, last_accessed_at, revoked_at, access_count, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW())
       ON CONFLICT (id) DO UPDATE SET
         status = EXCLUDED.status,
         expires_at = EXCLUDED.expires_at,
         last_accessed_at = EXCLUDED.last_accessed_at,
         revoked_at = EXCLUDED.revoked_at,
         access_count = EXCLUDED.access_count,
         updated_at = NOW()`,
      [
        sess.id,
        sess.requestId,
        sess.leadId,
        sess.codeId,
        sess.demoId,
        sess.demoSlug,
        sess.status,
        sess.startedAt,
        sess.expiresAt,
        sess.lastAccessedAt || null,
        sess.revokedAt || null,
        Number(sess.accessCount || 0),
      ]
    );
    return true;
  } catch (err: any) {
    console.warn('[PostgreSQL] upsertDemoSessionInPostgres warning:', err?.message);
    return false;
  }
}

export async function recordDemoVisitInPostgres(
  requestId: string,
  sessionId: string | undefined,
  accessedAtIso: string
): Promise<void> {
  if (!pool) return;
  try {
    const ops: Promise<any>[] = [
      pool.query(
        `UPDATE demo_access_requests
         SET total_access_count = COALESCE(total_access_count, 0) + 1,
             first_accessed_at = COALESCE(first_accessed_at, $2::timestamptz),
             last_accessed_at = $2::timestamptz,
             updated_at = NOW()
         WHERE id = $1`,
        [requestId, accessedAtIso]
      ),
    ];
    if (sessionId) {
      ops.push(
        pool.query(
          `UPDATE demo_access_sessions
           SET access_count = COALESCE(access_count, 0) + 1,
               last_accessed_at = $2::timestamptz,
               updated_at = NOW()
           WHERE id = $1`,
          [sessionId, accessedAtIso]
        )
      );
    }
    await Promise.all(ops);
  } catch (err: any) {
    console.warn('[PostgreSQL] recordDemoVisitInPostgres warning:', err?.message);
  }
}

export async function revokeDemoSessionInPostgres(
  sessionId: string,
  revokedAtIso: string
): Promise<boolean> {
  if (!pool || !sessionId) return false;
  try {
    await pool.query(
      `UPDATE demo_access_sessions
       SET status = 'Revoked', revoked_at = $2::timestamptz, updated_at = NOW()
       WHERE id = $1`,
      [sessionId, revokedAtIso]
    );
    return true;
  } catch (err: any) {
    console.warn('[PostgreSQL] revokeDemoSessionInPostgres warning:', err?.message);
    return false;
  }
}

export async function insertDemoAccessAuditLogInPostgres(entry: {
  id: string;
  codeRef?: string;
  accessPath: string;
  customerName?: string;
  customerEmail?: string;
  leadId?: string;
  requestId?: string;
  demoId?: string;
  demoSlug: string;
  verificationStatus: string;
  reason?: string;
  sessionId?: string;
  sessionExpiresAt?: string;
  accessedAt: string;
}): Promise<boolean> {
  if (!pool) return false;
  const runInsert = () =>
    queryWithTransientRetry(
      `INSERT INTO demo_access_audit_logs (
         id, code_ref, access_path, customer_name, customer_email, lead_id,
         request_id, demo_id, demo_slug, verification_status, reason,
         session_id, session_expires_at, accessed_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       ON CONFLICT (id) DO NOTHING`,
      [
        entry.id,
        entry.codeRef || null,
        entry.accessPath || 'UNKNOWN',
        entry.customerName || null,
        entry.customerEmail || null,
        entry.leadId || null,
        entry.requestId || null,
        entry.demoId || null,
        entry.demoSlug || '',
        entry.verificationStatus,
        entry.reason || null,
        entry.sessionId || null,
        entry.sessionExpiresAt || null,
        entry.accessedAt,
      ]
    );
  try {
    const ready = await ensureDemoAuditTable();
    if (!ready) return false;
    try {
      await runInsert();
    } catch (insertErr: any) {
      if (insertErr?.code === '42P01') {
        const recreated = await ensureDemoAuditTable({ force: true });
        if (!recreated) return false;
        await runInsert();
      } else {
        throw insertErr;
      }
    }
    return true;
  } catch (err: any) {
    console.warn('[PostgreSQL] insertDemoAccessAuditLogInPostgres warning:', err?.code || '', err?.message);
    return false;
  }
}

export async function fetchDemoAccessAuditLogsFromPostgres(limit = 100): Promise<any[] | null> {
  if (!pool) return null;
  const safeLimit = Math.min(500, Math.max(1, Number(limit) || 100));
  const runSelect = () =>
    queryWithTransientRetry(
      `SELECT id, code_ref, access_path, customer_name, customer_email, lead_id,
              request_id, demo_id, demo_slug, verification_status, reason,
              session_id, session_expires_at, accessed_at
       FROM demo_access_audit_logs
       ORDER BY accessed_at DESC
       LIMIT $1`,
      [safeLimit]
    );
  try {
    const ready = await ensureDemoAuditTable();
    if (!ready) return null;
    let res;
    try {
      res = await runSelect();
    } catch (selectErr: any) {
      if (selectErr?.code === '42P01') {
        const recreated = await ensureDemoAuditTable({ force: true });
        if (!recreated) return null;
        res = await runSelect();
      } else {
        throw selectErr;
      }
    }
    return res.rows.map((r: any) => ({
      id: r.id,
      codeRef: r.code_ref || undefined,
      accessPath: r.access_path,
      customerName: r.customer_name || undefined,
      customerEmail: r.customer_email || undefined,
      leadId: r.lead_id || undefined,
      requestId: r.request_id || undefined,
      demoId: r.demo_id || undefined,
      demoSlug: r.demo_slug,
      verificationStatus: r.verification_status,
      reason: r.reason || undefined,
      sessionId: r.session_id || undefined,
      sessionExpiresAt: toIsoOpt(r.session_expires_at),
      accessedAt: toIsoOpt(r.accessed_at) || new Date().toISOString(),
    }));
  } catch (err: any) {
    console.warn('[PostgreSQL] fetchDemoAccessAuditLogsFromPostgres warning:', err?.code || '', err?.message);
    return null;
  }
}


