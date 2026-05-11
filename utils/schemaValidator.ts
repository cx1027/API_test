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

export function extendExpect(expectFn: typeof import('@playwright/test').expect) {
  (expectFn as unknown as { extend: (obj: object) => void }).extend({
    async shouldMatchSchema(this: { value: unknown }, schema: object) {
      const data = this.value;
      const valid = sharedAjv.validate(schema, data);
      if (!valid) {
        const formattedErrors = sharedAjv.errors?.map(
          (e) =>
            `  ${e.instancePath || '/'}: ${e.message} (received: ${JSON.stringify(e.data)})`,
        );
        throw new Error(`Schema validation failed:\n${formattedErrors?.join('\n')}`);
      }
    },
  });
}
