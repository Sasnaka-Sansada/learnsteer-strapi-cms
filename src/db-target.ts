export type DbTarget = 'prod' | 'staging';
export type AppRuntime = 'azure' | 'local';

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  const v = value.trim().toLowerCase();
  if (v === 'true' || v === '1' || v === 'yes') return true;
  if (v === 'false' || v === '0' || v === 'no') return false;
  return fallback;
}

/**
 * Detects whether the app is running in Azure Cloud (Azure Container Apps or
 * Azure App Service) vs. locally.
 * - Azure Container Apps automatically sets CONTAINER_APP_NAME.
 * - Azure App Service automatically sets WEBSITE_SITE_NAME.
 */
export function isAzureCloud(): boolean {
  const override = process.env.APP_RUNTIME?.trim().toLowerCase();
  if (override === 'azure') return true;
  if (override === 'local') return false;
  return Boolean(process.env.CONTAINER_APP_NAME || process.env.WEBSITE_SITE_NAME);
}

export function getAppRuntime(): AppRuntime {
  return isAzureCloud() ? 'azure' : 'local';
}

/**
 * Resolves the active database projection target:
 * - Local runtime: ALWAYS locked to 'staging' (Neon staging DB only).
 * - Azure Cloud runtime: defaults to 'prod' (Azure DB), and can be switched
 *   via the feature flag (`CMS_DB_TARGET` or `BACKEND_DB_TARGET`) to 'prod' or 'staging'.
 */
export function resolveDbTarget(flagName: 'CMS_DB_TARGET' | 'BACKEND_DB_TARGET'): DbTarget {
  if (!isAzureCloud()) {
    return 'staging';
  }
  const raw = process.env[flagName]?.trim().toLowerCase();
  if (raw === 'staging') return 'staging';
  return 'prod';
}

export interface ResolvedDbConfig {
  runtime: AppRuntime;
  target: DbTarget;
  connectionString?: string;
  ssl: boolean;
  rejectUnauthorized: boolean;
}

/** Resolves the Strapi CMS database (learnsteer-strapi-cms). */
export function resolveCmsDb(): ResolvedDbConfig {
  const runtime = getAppRuntime();
  const target = resolveDbTarget('CMS_DB_TARGET');

  if (target === 'prod') {
    return {
      runtime,
      target,
      connectionString: process.env.CMS_DB_PROD_URL || process.env.DATABASE_URL,
      ssl: parseBool(process.env.CMS_DB_PROD_SSL, parseBool(process.env.DATABASE_SSL, false)),
      rejectUnauthorized: parseBool(
        process.env.CMS_DB_PROD_SSL_REJECT_UNAUTHORIZED,
        parseBool(process.env.DATABASE_SSL_REJECT_UNAUTHORIZED, false)
      ),
    };
  }

  return {
    runtime,
    target,
    connectionString: process.env.CMS_DB_STAGING_URL || process.env.DATABASE_URL,
    ssl: parseBool(process.env.CMS_DB_STAGING_SSL, parseBool(process.env.DATABASE_SSL, true)),
    rejectUnauthorized: parseBool(
      process.env.CMS_DB_STAGING_SSL_REJECT_UNAUTHORIZED,
      parseBool(process.env.DATABASE_SSL_REJECT_UNAUTHORIZED, true)
    ),
  };
}

/** Resolves the Student Platform / Backend database (learnsteer-backend sync). */
export function resolveBackendDb(): ResolvedDbConfig {
  const runtime = getAppRuntime();
  const target = resolveDbTarget('BACKEND_DB_TARGET');

  if (target === 'prod') {
    return {
      runtime,
      target,
      connectionString: process.env.BACKEND_DB_PROD_URL || process.env.STUDENT_DB_URL,
      ssl: parseBool(process.env.BACKEND_DB_PROD_SSL, parseBool(process.env.STUDENT_DB_SSL, true)),
      rejectUnauthorized: parseBool(
        process.env.BACKEND_DB_PROD_SSL_REJECT_UNAUTHORIZED,
        parseBool(process.env.STUDENT_DB_SSL_REJECT_UNAUTHORIZED, true)
      ),
    };
  }

  return {
    runtime,
    target,
    connectionString: process.env.BACKEND_DB_STAGING_URL || process.env.STUDENT_DB_URL,
    ssl: parseBool(process.env.BACKEND_DB_STAGING_SSL, parseBool(process.env.STUDENT_DB_SSL, true)),
    rejectUnauthorized: parseBool(
      process.env.BACKEND_DB_STAGING_SSL_REJECT_UNAUTHORIZED,
      parseBool(process.env.STUDENT_DB_SSL_REJECT_UNAUTHORIZED, true)
    ),
  };
}

/** Returns host/db without credentials for safe startup logging. */
export function safeDbLabel(connectionString?: string, fallbackHost?: string, fallbackDb?: string): string {
  if (connectionString) {
    try {
      const u = new URL(connectionString);
      return `${u.hostname}${u.port ? `:${u.port}` : ''}${u.pathname}`;
    } catch {
      return '(custom connection string)';
    }
  }
  if (fallbackHost) return `${fallbackHost}/${fallbackDb || 'strapi'}`;
  return '(not configured)';
}
