import type { AuthError } from '@supabase/supabase-js';
import { CONNECTION_ERROR } from './boardsApi';
import { isOutageStatus } from './serviceStatus';

// During an outage Supabase's own wording is "Failed to fetch" or "{}".
export function authErrorMessage(error: AuthError): string {
  const unreachable =
    error.name === 'AuthRetryableFetchError' ||
    error.name === 'AuthUnknownError' ||
    isOutageStatus(error.status ?? 0);
  return unreachable ? CONNECTION_ERROR : error.message;
}
