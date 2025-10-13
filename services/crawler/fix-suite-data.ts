/**
 * Fix suite data - set workspace_type to 'office' for all suites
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

async function fixSuiteData() {
  const client = await pool.connect();

  try {
    console.log('Updating suites to set workspace_type = office...');

    const result = await client.query(`
      UPDATE suites
      SET workspace_type = 'office',
          layout_type = 'open'
      WHERE workspace_type IS NULL
    `);

    console.log(`✅ Updated ${result.rowCount} suites`);

    // Verify
    const check = await client.query(`
      SELECT COUNT(*) as total,
             COUNT(workspace_type) as with_type
      FROM suites
    `);

    console.log(`Total suites: ${check.rows[0].total}`);
    console.log(`Suites with workspace_type: ${check.rows[0].with_type}`);

  } finally {
    client.release();
    await pool.end();
  }
}

fixSuiteData();
