/**
 * @kt/serverless — core serverless handler
 *
 * Adapts a Kt `Server` to serverless platforms. It builds minimal Node-style
 * `IncomingMessage` / `ServerResponse` shims from a platform request, runs
 * `server.buildListener()`, and converts the captured response back into a
 * platform response object.
 *
 * Usage (generic):
 *   import { createServerlessHandler } from '@kt/serverless';
 *   export const handler = createServerlessHandler(server);
 */

import { Server } from '@kt/core';
import { KtRequest } from '@kt/core';
import { KtResponse } from '@kt/core';

/** A minimal request description understood by all platform adapters. */
export interface ServerlessRequest {
  method: string;
  url: string;
  headers: Record<string, string | string[] | undefined>;
  /** Remote client IP (used when there is no trusted proxy chain). */
  clientIp?: string;
  /** Raw body bytes. */
  body?: Uint8Array;
}

/** A minimal response produced before platform conversion. */
export interface ServerlessResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: Uint8Array;
}

/** A platform handler: (request) => response (may be async). */
export type ServerlessHandler = (req: ServerlessRequest) => Promise<ServerlessResponse>;

/**
 * Create a generic serverless handler from a Kt Server.
 *
 * @example
 *   import { Server } from '@kt/core';
 *   import { createServerlessHandler } from '@kt/serverless';
 *   const server = new Server();
 *   // ... register routes ...
 *   export const handler = createServerlessHandler(server);
 */
export function createServerlessHandler(server: Server): ServerlessHandler {
  const listener = server.buildListener();
  return async (request: ServerlessRequest): Promise<ServerlessResponse> => {
    const reqShim = new IncomingMessageShim(request);
    const resShim = new ServerResponseShim();

    await new Promise<void>((resolve, reject) => {
      const finish = () => {
        resolve();
      };
      resShim.on('finish', finish);
      resShim.on('close', finish);
      resShim.on('error', reject);
      try {
        listener(reqShim as any, resShim as any);
      } catch (err) {
        reject(err);
      }
    });

    return {
      statusCode: resShim.statusCode,
      headers: resShim.headers,
      body: resShim.body,
    };
  };
}

/*───────────────────────── IncomingMessage shim ─────────────────────────*/

/** Minimal readable request shim. Only the fields KtRequest + parseBody use. */
class IncomingMessageShim {
  public readonly url: string;
  public readonly method: string;
  public readonly headers: Record<string, string | string[] | undefined>;
  public readonly socket: { remoteAddress?: string | null };
  public destroyed = false;

  private _body: Buffer | null = null;
  private _aborted = false;

  constructor(request: ServerlessRequest) {
    this.url = request.url;
    this.method = request.method;
    this.socket = { remoteAddress: request.clientIp ?? '127.0.0.1' };

    // Node lower-cases header names; mirror that for `req.headers` lookups.
    const headers: Record<string, string | string[] | undefined> = {};
    for (const [key, value] of Object.entries(request.headers)) {
      if (value === undefined) continue;
      headers[key.toLowerCase()] = Array.isArray(value) ? value : [value];
    }
    this.headers = headers;

    if (request.body) {
      this._body = Buffer.from(request.body);
      process.nextTick(() => {
        if (this._aborted) return;
        if (this._body) this.emitData(this._body);
        this.emitEnd();
      });
    } else {
      process.nextTick(() => this.emitEnd());
    }
  }

  /** Node emits 'aborted'/'close' on the request when the client disconnects. */
  private emitData(chunk: Buffer): void {
    for (const h of this._dataHandlers) h(chunk);
  }
  private emitEnd(): void {
    for (const h of this._endHandlers) h();
  }
  private emitAborted(): void {
    this._aborted = true;
    for (const h of this._abortHandlers) h();
  }
  private emitClose(): void {
    for (const h of this._closeHandlers) h();
  }
  private emitError(err: Error): void {
    for (const h of this._errorHandlers) h(err);
  }

  private _dataHandlers = new Array<(chunk: Buffer) => void>();
  private _endHandlers = new Array<() => void>();
  private _abortHandlers = new Array<() => void>();
  private _closeHandlers = new Array<() => void>();
  private _errorHandlers = new Array<(err: Error) => void>();

  public on(event: string, handler: (...args: any[]) => void): this {
    switch (event) {
      case 'data': this._dataHandlers.push(handler as any); break;
      case 'end': this._endHandlers.push(handler as any); break;
      case 'aborted': this._abortHandlers.push(handler as any); break;
      case 'close': this._closeHandlers.push(handler as any); break;
      case 'error': this._errorHandlers.push(handler as any); break;
    }
    return this;
  }

  public addListener = this.on.bind(this);
  public removeListener = (): this => this;
  public removeAllListeners = (): this => this;
  public once = this.on.bind(this);

  public setEncoding(): void {}
  public pause(): this { return this; }
  public resume(): this { return this; }
  public destroy(): void { this.destroyed = true; this.emitAborted(); }
  public pipe(): any { return null; }
  public unpipe(): void {}
  public unshift(): void {}
  public [Symbol.asyncIterator]() {
    return { next: () => ({ done: true, value: null }) };
  }
}

/*───────────────────────── ServerResponse shim ─────────────────────────*/

/** Minimal writable response shim. Captures headers, statusCode and body. */
class ServerResponseShim {
  public statusCode = 200;
  public statusMessage = '';
  public headersSent = false;
  public finished = false;
  public readonly headers: Record<string, string> = {};
  private _chunks: Buffer[] = [];
  private _ended = false;

  private _finishHandlers = new Array<() => void>();
  private _closeHandlers = new Array<() => void>();
  private _errorHandlers = new Array<(err: Error) => void>();

  public on(event: string, handler: (...args: any[]) => void): this {
    switch (event) {
      case 'finish': this._finishHandlers.push(handler as any); break;
      case 'close': this._closeHandlers.push(handler as any); break;
      case 'error': this._errorHandlers.push(handler as any); break;
    }
    return this;
  }
  public addListener = this.on.bind(this);
  public removeListener = (name: string, handler: any): this => this;
  public removeAllListeners = (): this => {
    this._finishHandlers.length = 0;
    this._closeHandlers.length = 0;
    this._errorHandlers.length = 0;
    return this;
  };
  public once = this.on.bind(this);

  public setHeader(name: string, value: string | string[]): this {
    if (this.headersSent) return this;
    const vals = Array.isArray(value) ? value.map(String) : [String(value)];
    this.headers[name.toLowerCase()] = vals.join(', ');
    return this;
  }

  public getHeader(name: string): string | string[] | number | undefined {
    const v = this.headers[name.toLowerCase()];
    return v === undefined ? undefined : v;
  }

  public getHeaders(): Record<string, string | string[] | number> {
    return { ...this.headers };
  }

  public removeHeader(name: string): void {
    if (this.headersSent) return;
    delete this.headers[name.toLowerCase()];
  }

  public writeHead(statusCode: number, headers?: Record<string, string>): this {
    this.statusCode = statusCode;
    if (headers) {
      for (const [k, v] of Object.entries(headers)) this.setHeader(k, v);
    }
    return this;
  }

  public write(chunk: any): boolean {
    this._chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    return true;
  }

  public end(chunk?: any): void {
    if (this._ended) return;
    this._ended = true;
    this.headersSent = true;
    this.finished = true;
    if (chunk !== undefined) {
      this._chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const body = Buffer.concat(this._chunks);
    // store body for the handler to read
    ; (this as any)._body = body;
    process.nextTick(() => {
      for (const h of this._finishHandlers) h();
    });
  }

  /** Read the captured body after the listener finishes. */
  public get body(): Uint8Array {
    return (this as any)._body ?? Buffer.alloc(0);
  }

  /** Return a writable stream shim for static-file streaming. */
  public stream(): any {
    return {
      write: (chunk: any) => { this.write(chunk); return true; },
      end: (chunk?: any) => { if (chunk) this.write(chunk); this.end(); },
      on: () => this,
    };
  }

  public destroy(): void {
    this._ended = true;
    this.headersSent = true;
    this.finished = true;
    for (const h of this._closeHandlers) h();
  }

  public writeContinue(): void {}
  public writeProcessing(): void {}
}
