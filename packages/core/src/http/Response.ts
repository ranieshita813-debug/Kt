import { ServerResponse } from 'node:http';

export type JsonBody = Record<string, unknown> | Array<unknown> | string | number | boolean | null;

export class KtResponse {
  public readonly res: ServerResponse;
  private _ended = false;

  constructor(res: ServerResponse) {
    this.res = res;
  }

  removeHeader(name: string): void {
    this.res.removeHeader(name);
  }

  getHeader(name: string): string | string[] | number | undefined {
    return this.res.getHeader(name);
  }

  /**
   * Set a response header.
   */
  setHeader(name: string, value: string | string[]): this {
    this.res.setHeader(name, value);
    return this;
  }

  /**
   * Set multiple headers at once.
   */
  setHeaders(headers: Record<string, string>): this {
    for (const [name, value] of Object.entries(headers)) {
      this.res.setHeader(name, value);
    }
    return this;
  }

  /**
   * Set the HTTP status code.
   */
  status(code: number): this {
    this.res.statusCode = code;
    return this;
  }

  /**
   * Send JSON response.
   */
  json(body: JsonBody, status?: number): this {
    if (this._ended) return this;
    const payload = typeof body === 'string' ? body : JSON.stringify(body);
    this.res.setHeader('Content-Type', 'application/json; charset=utf-8');
    this.res.setHeader('Content-Length', Buffer.byteLength(payload).toString());
    this.res.statusCode = status ?? this.res.statusCode ?? 200;
    this.res.end(payload);
    this._ended = true;
    return this;
  }

  /**
   * Send HTML response.
   */
  html(body: string, status?: number): this {
    if (this._ended) return this;
    this.res.setHeader('Content-Type', 'text/html; charset=utf-8');
    this.res.setHeader('Content-Length', Buffer.byteLength(body).toString());
    this.res.statusCode = status ?? this.res.statusCode ?? 200;
    this.res.end(body);
    this._ended = true;
    return this;
  }

  /**
   * Send plain text response.
   */
  text(body: string, status?: number): this {
    if (this._ended) return this;
    this.res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    this.res.setHeader('Content-Length', Buffer.byteLength(body).toString());
    this.res.statusCode = status ?? this.res.statusCode ?? 200;
    this.res.end(body);
    this._ended = true;
    return this;
  }

  /**
   * Send raw buffer/stream.
   */
  send(body: string | Buffer, status?: number, contentType?: string): this {
    if (this._ended) return this;
    if (contentType) this.res.setHeader('Content-Type', contentType);
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body);
    this.res.setHeader('Content-Length', buf.length.toString());
    this.res.statusCode = status ?? this.res.statusCode ?? 200;
    this.res.end(buf);
    this._ended = true;
    return this;
  }

  /**
   * Redirect to a URL.
   */
  redirect(url: string, status = 302): this {
    if (this._ended) return this;
    this.res.setHeader('Location', url);
    this.res.statusCode = status;
    this.res.setHeader('Content-Length', '0');
    this.res.end();
    this._ended = true;
    return this;
  }

  /**
   * Stream a response (for SSR streaming). Returns the raw ServerResponse.
   */
  stream(): ServerResponse {
    return this.res;
  }

  /**
   * End the response with optional body.
   */
  end(body?: string | Buffer): void {
    if (this._ended) return;
    if (body) {
      this.res.end(body);
    } else {
      this.res.end();
    }
    this._ended = true;
  }

  get ended(): boolean {
    return this._ended;
  }
}
