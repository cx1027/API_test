import * as path from 'path';

export interface LogEntry {
  timestamp: string;
  context: string;
  testName: string;
  method?: string;
  url?: string;
  status?: number;
  requestHeaders?: Record<string, string>;
  requestBody?: unknown;
  responseHeaders?: Record<string, string>;
  responseBody?: unknown;
}

export class RequestLogBuffer {
  private static instance: RequestLogBuffer;
  private entries: LogEntry[] = [];
  private readonly maxSize = 50;

  static getInstance(): RequestLogBuffer {
    if (!RequestLogBuffer.instance) {
      RequestLogBuffer.instance = new RequestLogBuffer();
    }
    return RequestLogBuffer.instance;
  }

  push(entry: LogEntry): void {
    this.entries.push(entry);
    if (this.entries.length > this.maxSize) {
      this.entries.shift();
    }
  }

  getRecent(count = 10): LogEntry[] {
    return this.entries.slice(-count);
  }

  clear(): void {
    this.entries = [];
  }
}

export interface LogContext {
  context: string;
  testName: string;
}

export class TestLogger {
  private readonly testName: string;
  private readonly context: string;

  constructor(config: { testName?: string; context?: string }) {
    this.testName = config.testName || 'UnknownTest';
    this.context = config.context || 'unknown';
  }

  logRequest(
    method: string,
    url: string,
    headers?: Record<string, string>,
    body?: unknown,
  ): void {
    this.log({ method, url, requestHeaders: headers, requestBody: body });
  }

  logResponse(
    method: string,
    url: string,
    status: number,
    headers?: Record<string, string>,
    body?: unknown,
  ): void {
    this.log({ method, url, status, responseHeaders: headers, responseBody: body });
  }

  private log(data: Partial<LogEntry>): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      context: this.context,
      testName: this.testName,
      ...data,
    };
    RequestLogBuffer.getInstance().push(entry);
  }
}
