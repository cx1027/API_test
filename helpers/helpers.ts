import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const sharedAjv = new Ajv({ allErrors: true, verbose: true });
addFormats(sharedAjv);

export function validateSchema(data: unknown, schema: object): void {
  const valid = sharedAjv.validate(schema, data);
  if (!valid) {
    const formattedErrors = sharedAjv.errors?.map(
      (e) =>
        `  ${e.instancePath || '/'}: ${e.message} (received: ${JSON.stringify(e.data)})`,
    );
    throw new Error(`Schema validation failed:\n${formattedErrors?.join('\n')}`);
  }
}

export function expectSchema(data: unknown, schema: object): void {
  validateSchema(data, schema);
}

export const testUser = {
  email: process.env.TEST_USER_EMAIL || 'testapi@gmail.com',
  password: process.env.TEST_USER_PASSWORD || '123456',
  name: 'Test User',
};

export const validCustomer = {
  name: 'Test Customer',
  email: 'customer@test.com',
  address: '123 Test Street',
  city: 'Auckland',
  postcode: '1010',
};

let emailCounter = 0;

export function generateUniqueEmail(): string {
  emailCounter++;
  return `test_${Date.now()}_${emailCounter}@test.com`;
}

export function getToken(body: { token: string }): string {
  return body.token;
}
