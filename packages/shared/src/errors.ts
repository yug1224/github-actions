/**
 * アプリケーション共通のエラークラス
 */

export type ErrorCode =
  | 'ENV_MISSING'
  | 'FILE_NOT_FOUND'
  | 'NETWORK_ERROR'
  | 'PARSE_ERROR'
  | 'VALIDATION_ERROR'
  | 'IMAGE_PROCESS_ERROR'
  | 'UPLOAD_ERROR'
  | 'AUTH_ERROR'
  | 'UNKNOWN_ERROR';

export class AppError extends Error {
  constructor(
    message: string,
    public code: ErrorCode,
    public context?: Record<string, unknown>,
    cause?: Error,
  ) {
    super(message);
    this.name = 'AppError';
    if (cause) {
      this.cause = cause;
    }
  }

  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      context: this.context,
      stack: this.stack,
      cause: this.cause instanceof Error ? this.cause.message : this.cause,
    };
  }
}

export class FileNotFoundError extends AppError {
  constructor(filePath: string, cause?: Error) {
    super(`ファイルが見つかりません: ${filePath}`, 'FILE_NOT_FOUND', { filePath }, cause);
    this.name = 'FileNotFoundError';
  }
}

export class NetworkError extends AppError {
  constructor(url: string, statusCode?: number, cause?: Error) {
    super(`ネットワークリクエストに失敗しました: ${url}`, 'NETWORK_ERROR', { url, statusCode }, cause);
    this.name = 'NetworkError';
  }
}

export class ImageProcessError extends AppError {
  constructor(message: string, context?: Record<string, unknown>, cause?: Error) {
    super(message, 'IMAGE_PROCESS_ERROR', context, cause);
    this.name = 'ImageProcessError';
  }
}

export class UploadError extends AppError {
  constructor(message: string, context?: Record<string, unknown>, cause?: Error) {
    super(message, 'UPLOAD_ERROR', context, cause);
    this.name = 'UploadError';
  }
}

export class AuthError extends AppError {
  constructor(service: string, cause?: Error) {
    super(`${service}の認証に失敗しました`, 'AUTH_ERROR', { service }, cause);
    this.name = 'AuthError';
  }
}
