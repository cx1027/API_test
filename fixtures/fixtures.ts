import { test as base, APIRequestContext, Page, TestInfo } from '@playwright/test';
import { ApiClient } from '../api/clients/apiClient';
import { RequestLogBuffer } from '../utils/requestLogger';

function detectExecutionContext(testInfo: TestInfo): 'setup' | 'test' {
  if (!testInfo.title || testInfo.title === '') return 'setup';
  return 'test';
}

export interface TestFixtures {
  apiClient: ApiClient;
}

const test = base.extend<TestFixtures>({
  apiClient: async ({ request }, use, testInfo): Promise<void> => {
    const context = detectExecutionContext(testInfo);
    const testName = testInfo.title || testInfo.file || 'unknown';

    RequestLogBuffer.getInstance().clear();

    const apiClient = new ApiClient(request as APIRequestContext, { context, testName }, testName);
    await use(apiClient);
  },
});

export { test };
export const expect = base.expect;
