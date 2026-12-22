import test from "node:test";
import assert from "node:assert/strict";
import {
  DUPLICATE_ACCOUNT_MESSAGE,
  isAuthDuplicateError,
  isDuplicateSignupUser,
  assertSignupNotDuplicate,
} from "../src/services/authDuplicateSignup.ts";

test("isAuthDuplicateError matches known Supabase messages", () => {
  assert.equal(isAuthDuplicateError({ message: "User already registered" }), true);
  assert.equal(isAuthDuplicateError({ message: "Email address is already registered" }), true);
  assert.equal(isAuthDuplicateError({ message: "Invalid login credentials" }), false);
});

test("isDuplicateSignupUser detects empty identities and confirmed users", () => {
  assert.equal(isDuplicateSignupUser(null), true);
  assert.equal(
    isDuplicateSignupUser({
      id: "u1",
      app_metadata: {},
      user_metadata: {},
      aud: "authenticated",
      created_at: "",
      identities: [],
    } as any),
    true,
  );
  assert.equal(
    isDuplicateSignupUser({
      id: "u2",
      app_metadata: {},
      user_metadata: {},
      aud: "authenticated",
      created_at: "",
      email_confirmed_at: "2026-01-01T00:00:00Z",
      identities: [{ id: "i1" }],
    } as any),
    true,
  );
  assert.equal(
    isDuplicateSignupUser({
      id: "u3",
      app_metadata: {},
      user_metadata: {},
      aud: "authenticated",
      created_at: "",
      identities: [{ id: "i1" }],
    } as any),
    false,
  );
});

test("assertSignupNotDuplicate throws user-facing duplicate message", () => {
  assert.throws(
    () => assertSignupNotDuplicate({ user: null }, null),
    (err: Error) => err.message === DUPLICATE_ACCOUNT_MESSAGE,
  );
  assert.throws(
    () =>
      assertSignupNotDuplicate(
        { user: null },
        { message: "User already registered", name: "AuthApiError", status: 400 } as any,
      ),
    (err: Error) => err.message === DUPLICATE_ACCOUNT_MESSAGE,
  );
});