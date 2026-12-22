import type { AuthError, User } from "@supabase/supabase-js";

/** Shown when signup/resend targets an email that already has an account. */
export const DUPLICATE_ACCOUNT_MESSAGE =
  "An account already exists with this email. Log in or use a different email.";

const DUPLICATE_ERROR_PATTERNS = [
  "user already registered",
  "already been registered",
  "email address is already registered",
  "user already exists",
] as const;

function messageLooksLikeDuplicate(message: string): boolean {
  const lower = message.toLowerCase();
  return DUPLICATE_ERROR_PATTERNS.some((fragment) => lower.includes(fragment));
}

export function isAuthDuplicateError(error: Pick<AuthError, "message"> | null | undefined): boolean {
  if (!error?.message) return false;
  return messageLooksLikeDuplicate(error.message);
}

/**
 * Detects Supabase signUp responses that mean the email is already registered
 * (including the case where Auth returns 200 with a user that has no identities).
 */
export function isDuplicateSignupUser(user: User | null | undefined): boolean {
  if (!user) return true;
  if (user.email_confirmed_at) return true;
  const identities = user.identities;
  if (Array.isArray(identities) && identities.length === 0) return true;
  return false;
}

export function assertSignupNotDuplicate(data: { user?: User | null }, error: AuthError | null): void {
  if (error) {
    if (isAuthDuplicateError(error)) {
      throw new Error(DUPLICATE_ACCOUNT_MESSAGE);
    }
    throw error;
  }
  if (isDuplicateSignupUser(data.user)) {
    throw new Error(DUPLICATE_ACCOUNT_MESSAGE);
  }
}

export function mapResendVerificationError(error: AuthError | null): void {
  if (!error) return;
  if (isAuthDuplicateError(error)) {
    throw new Error(DUPLICATE_ACCOUNT_MESSAGE);
  }
  if (error.message.toLowerCase().includes("already confirmed")) {
    throw new Error(DUPLICATE_ACCOUNT_MESSAGE);
  }
  throw error;
}