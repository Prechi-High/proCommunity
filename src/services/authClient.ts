import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || "https://aqdptcuwpneuyzjavjak.supabase.co";
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFxZHB0Y3V3cG5ldXl6amF2amFrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk0NjQzNjYsImV4cCI6MjEwNTA0MDM2Nn0.jbIzvkqQ7qnYhH45uvIwDI97-tjdHsPY4S-0yv9XBXg";

export const supabase =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

export async function checkUsernameAvailable(handle: string): Promise<boolean> {
  const clean = handle.replace(/^@/, "").trim().toLowerCase();
  if (!clean || clean.length < 2) return false;

  if (!supabase) {
    return true;
  }

  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("handle")
      .ilike("handle", clean)
      .limit(1);

    if (error) {
      return true;
    }

    return !data || data.length === 0;
  } catch {
    return true;
  }
}

export async function registerUnmaskUser(input: {
  email: string;
  password: string;
  fullName: string;
  handle: string;
  country: string;
  state: string;
  skinType: string;
  skinConcerns: string[];
}) {
  if (!supabase) {
    throw new Error("Supabase client is not initialized.");
  }

  const cleanHandle = input.handle.replace(/^@/, "").trim();

  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: {
        full_name: input.fullName.trim(),
        handle: cleanHandle,
        country: input.country,
        state: input.state,
        skin_type: input.skinType,
        skin_concerns: input.skinConcerns,
      },
    },
  });

  if (error) {
    throw error;
  }

  if (data.user) {
    try {
      await supabase.from("profiles").upsert({
        id: data.user.id,
        email: input.email.trim(),
        full_name: input.fullName.trim(),
        handle: cleanHandle,
        country: input.country,
        state: input.state,
        skin_type: input.skinType,
        skin_concerns: input.skinConcerns,
        updated_at: new Date().toISOString(),
      });
    } catch {
      // Non-blocking
    }
  }

  return data;
}

export async function loginUnmaskUser(email: string, password: string) {
  if (!supabase) {
    throw new Error("Supabase client is not initialized.");
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function logoutUnmaskUser() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function resetPassword(email: string) {
  if (!supabase) {
    throw new Error("Supabase client is not initialized.");
  }
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
  if (error) throw error;
}
