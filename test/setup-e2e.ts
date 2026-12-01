import { config } from 'dotenv';

// Load the test environment before any application module is imported, so
// `process.env.NODE_ENV` and `DATABASE_URL` are already correct when
// ConfigModule is evaluated. Values already exported by the environment (CI,
// for example) win over the file.
config({ path: '.env.test' });
