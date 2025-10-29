import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

// Create a singleton pool instance
let pool: Pool | null = null;

/**
 * Get database configuration from environment variables
 * @returns Database configuration object
 */
function getDbConfig() {
  const sslEnabled = process.env.DB_SSL_ENABLED === 'true';

  return {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    database: process.env.DB_NAME || 'irvine_office_chat',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    // SSL configuration for AWS RDS (disabled for local development)
    ssl: sslEnabled ? {
      rejectUnauthorized: false, // For AWS RDS with self-signed certificates
    } : false,
    // Connection pool settings
    max: 20, // Maximum number of clients in the pool
    min: 2, // Minimum number of clients in the pool
    idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
    connectionTimeoutMillis: 10000, // Return error after 10 seconds if connection cannot be established
  };
}

/**
 * Get or create a PostgreSQL connection pool
 * @returns Pool instance
 */
export function getPool(): Pool {
  if (!pool) {
    const dbConfig = getDbConfig();

    // Debug: log config (remove in production)
    console.log('DB Config:', {
      ...dbConfig,
      password: dbConfig.password ? `${dbConfig.password.substring(0, 3)}***` : 'empty',
      passwordType: typeof dbConfig.password,
      passwordLength: dbConfig.password?.length
    });

    pool = new Pool(dbConfig);

    // Handle pool errors
    pool.on('error', (err: Error) => {
      console.error('Unexpected error on idle client', err);
      process.exit(-1);
    });

    // Log pool connection
    pool.on('connect', () => {
      console.log('New client connected to the database');
    });

    // Log pool removal
    pool.on('remove', () => {
      console.log('Client removed from the pool');
    });
  }

  return pool;
}

/**
 * Execute a query with automatic client management
 * @param text SQL query string
 * @param params Query parameters
 * @returns Query result
 */
export async function query<T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  const pool = getPool();
  const start = Date.now();

  try {
    const result = await pool.query<T>(text, params);
    const duration = Date.now() - start;

    console.log('Executed query', {
      text,
      duration,
      rows: result.rowCount,
    });

    return result;
  } catch (error) {
    console.error('Database query error:', {
      text,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw error;
  }
}

/**
 * Get a client from the pool for transaction management
 * @returns PoolClient instance
 */
export async function getClient(): Promise<PoolClient> {
  const pool = getPool();
  const client = await pool.connect();

  const query = client.query.bind(client);
  const release = client.release.bind(client);

  // Set a timeout of 5 seconds, after which we will log this client's last query
  const timeout = setTimeout(() => {
    console.error('A client has been checked out for more than 5 seconds!');
  }, 5000);

  // Monkey patch the client to clear the timeout on release
  client.release = () => {
    clearTimeout(timeout);
    client.query = query;
    client.release = release;
    return release();
  };

  return client;
}

/**
 * Execute a transaction with automatic rollback on error
 * @param callback Transaction callback function
 * @returns Transaction result
 */
export async function transaction<T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getClient();

  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Close the database pool (useful for graceful shutdown)
 */
export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    console.log('Database pool closed');
  }
}

/**
 * Test database connection
 * @returns true if connection is successful
 */
export async function testConnection(): Promise<boolean> {
  try {
    const result = await query('SELECT NOW() as current_time, version() as version');
    console.log('Database connection successful:', result.rows[0]);
    return true;
  } catch (error) {
    console.error('Database connection failed:', error);
    return false;
  }
}

// Handle process termination gracefully
process.on('SIGINT', async () => {
  await closePool();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await closePool();
  process.exit(0);
});
