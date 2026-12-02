/**
 * ロギングユーティリティ
 *
 * モノレポ全体で一貫した構造化ログ出力を提供する。
 */

export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

interface LogMessage {
  level: LogLevel;
  message: string;
  context?: Record<string, unknown>;
  timestamp: string;
}

function formatLog(msg: LogMessage): string {
  const contextStr = msg.context ? ` ${JSON.stringify(msg.context)}` : '';
  return `[${msg.timestamp}] ${msg.level}: ${msg.message}${contextStr}`;
}

export class Logger {
  debug(message: string, context?: Record<string, unknown>): void {
    const logMsg: LogMessage = {
      level: 'DEBUG',
      message,
      context,
      timestamp: new Date().toISOString(),
    };
    console.debug(formatLog(logMsg));
  }

  info(message: string, context?: Record<string, unknown>): void {
    const logMsg: LogMessage = {
      level: 'INFO',
      message,
      context,
      timestamp: new Date().toISOString(),
    };
    console.log(formatLog(logMsg));
  }

  warn(message: string, context?: Record<string, unknown>): void {
    const logMsg: LogMessage = {
      level: 'WARN',
      message,
      context,
      timestamp: new Date().toISOString(),
    };
    console.warn(formatLog(logMsg));
  }

  error(message: string, error?: unknown, context?: Record<string, unknown>): void {
    const errorContext =
      error instanceof Error
        ? { ...context, error: error.message, stack: error.stack }
        : { ...context, error: String(error) };

    const logMsg: LogMessage = {
      level: 'ERROR',
      message,
      context: errorContext,
      timestamp: new Date().toISOString(),
    };
    console.error(formatLog(logMsg));
  }
}

export const logger = new Logger();
