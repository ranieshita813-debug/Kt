export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogContext {
  requestId?: string;
  userId?: string;
  ip?: string;
  [key: string]: any;
}

export class Logger {
  private level: LogLevel = 'info';

  constructor(private context: LogContext = {}, level?: LogLevel) {
    if (level) this.level = level;
  }

  child(context: LogContext): Logger {
    return new Logger({ ...this.context, ...context }, this.level);
  }

  private shouldLog(level: LogLevel): boolean {
    const order: LogLevel[] = ['debug', 'info', 'warn', 'error'];
    return order.indexOf(level) >= order.indexOf(this.level);
  }

  private log(level: LogLevel, message: string, extra: Record<string, any> = {}): void {
    if (!this.shouldLog(level)) return;
    const entry = {
      level,
      message,
      timestamp: new Date().toISOString(),
      ...this.context,
      ...extra,
    };
    process.stdout.write(JSON.stringify(entry) + '\n');
  }

  debug(message: string, extra?: Record<string, any>): void { this.log('debug', message, extra); }
  info(message: string, extra?: Record<string, any>): void { this.log('info', message, extra); }
  warn(message: string, extra?: Record<string, any>): void { this.log('warn', message, extra); }
  error(message: string, extra?: Record<string, any>): void { this.log('error', message, extra); }
}

export const defaultLogger = new Logger();
