/**
 * Check suite data to see what fields are populated
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import { Pool } from 'pg';

dotenv.config({ path: path.join(__dirname, '../../.env.local') });

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_HOST?.includes('rds.amazonaws.com') ? {
    rejectUnauthorized: false
  } : false,
});

async function checkSuiteData() {
  const client = await pool.connect();

  try {
    const result = await client.query(`
      SELECT
        suite_number,
        square_footage,
        workspace_type,
        layout_type,
        is_available,
        floor_number
      FROM suites
      LIMIT 5
    `);

    console.log('Suite Data Sample:');
    console.log(JSON.stringify(result.rows, null, 2));
  } finally {
    client.release();
    await pool.end();
  }
}

checkSuiteData();
