/**
 * 汎用リトライヘルパー関数
 */

export interface RetryOptions {
  maxRetries: number;
  onRetry?: (error: unknown, attempt: number) => void;
  shouldRetry?: (error: unknown) => boolean;
}

export async function retry<T>(fn: () => Promise<T>, options: RetryOptions): Promise<T> {
  const { maxRetries, onRetry, shouldRetry } = options;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (shouldRetry && !shouldRetry(error)) {
        throw error;
      }

      if (attempt >= maxRetries) {
        break;
      }

      if (onRetry) {
        onRetry(error, attempt + 1);
      }
    }
  }

  throw lastError;
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions,
  initialDelayMs = 1000,
  maxDelayMs = 30000,
): Promise<T> {
  const { maxRetries, onRetry, shouldRetry } = options;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (shouldRetry && !shouldRetry(error)) {
        throw error;
      }

      if (attempt >= maxRetries) {
        break;
      }

      if (onRetry) {
        onRetry(error, attempt + 1);
      }

      const delay = Math.min(initialDelayMs * Math.pow(2, attempt), maxDelayMs);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}
