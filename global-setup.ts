import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

async function globalSetup() {
  const envPath = path.resolve(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
  }

  if (!process.env.API_BASE_URL) {
    process.env.API_BASE_URL = 'http://localhost:4000';
  }
  if (!process.env.FRONTEND_URL) {
    process.env.FRONTEND_URL = 'http://localhost:5173';
  }
  if (!process.env.TEST_USER_EMAIL) {
    process.env.TEST_USER_EMAIL = 'testapi@gmail.com';
  }
  if (!process.env.TEST_USER_PASSWORD) {
    process.env.TEST_USER_PASSWORD = '123456';
  }
}

export default globalSetup;
