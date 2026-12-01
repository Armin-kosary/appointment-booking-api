import { config } from 'dotenv';

// Load the test environment before any application module is imported, so
// `process.env.NODE_ENV` and `DATABASE_URL` are already correct when
// ConfigModule is evaluated.
config({ path: '.env.test', override: true });
