import { createClient, type User } from "@supabase/supabase-js";
import type { UserProfile } from "@/types/unmask";

const APP_URL = import.meta.env.VITE_APP_URL || "https://unmaskers.live";
const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || "https://aqdptcuwpneuyzjavjak.supabase.co";
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhcWRwdGN1d3BueXV5emphdmphayIsInJvbGUiOiJhbm9uIiwiaWF0IjoxNzg5NDY0MzY2LCJleHAiOjIxMDUwNDAzNjZ9.jbIzvkqQ7qnYH45uvIwDI97-tjdHsPY4S-0yv9XBXg";

export const supabase =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

function mapProfile(
  user: User,
  profileRow?: Record<string, unknown> | null,
  publicRow?: Record<string, unknown> | null,
  creatorRow?: Record<string, unknown> | null,
): UserProfile {
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const displayName = String(
    profileRow?.display_name ??
      publicRow?.display_name ??
      metadata.full_name ??
      user.email?.split("@")[0] ??
      "",
  );
  const handle = String(
    publicRow?.handle ?? metadata.handle ?? "",
  ).replace(/^@/, "");

  return {
    id: user.id,
    displayName,
    handle,
    bio: String(publicRow?.bio ?? ""),
    skinType: String(profileRow?.skin_type ?? "unknown"),
    location: [profileRow?.region, profileRow?.country]
      .filter((value) => typeof value === "string" && value.trim())
      .join(", "),
    avatarUrl: String(profileRow?.avatar_url ?? publicRow?.avatar_url ?? ""),
    isCreator: Boolean(creatorRow?.published && creatorRow?.status === "active"),
  };
}

export async function getOnboardingCompleted(userId: string): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.from("profiles").select("onboarding_completed").eq("id", userId).maybeSingle();
  if (error && error.code !== "PGRST116") throw error;
  return Boolean(data?.onboarding_completed);
}

export async function loadUserProfile(user: User): Promise<UserProfile> {
  if (!supabase) {
    throw new Error("Supabase client is not initialized.");
  }

  const [profileResult, publicResult, creatorResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name,skin_type,concerns,country,region,avatar_url")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("unmask_public_profiles")
      .select("display_name,handle,bio,avatar_url")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("unmask_creators")
      .select("published,status")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (profileResult.error && profileResult.error.code !== "PGRST116") {
    throw profileResult.error;
  }
  if (publicResult.error && publicResult.error.code !== "PGRST116") {
    throw publicResult.error;
  }
  if (creatorResult.error && creatorResult.error.code !== "PGRST116") {
    throw creatorResult.error;
  }

  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  if (!profileResult.data) {
    const { error } = await supabase.from("profiles").upsert(
      {
        id: user.id,
        display_name: String(metadata.full_name ?? user.email?.split("@")[0] ?? ""),
        country: typeof metadata.country === "string" ? metadata.country : null,
        region: typeof metadata.state === "string" ? metadata.state : null,
        skin_type: typeof metadata.skin_type === "string" ? metadata.skin_type : "unknown",
        concerns: Array.isArray(metadata.skin_concerns) ? metadata.skin_concerns : [],
        onboarding_completed: false,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    );
    if (error) throw error;
  }

  if (!publicResult.data) {
    const { error } = await supabase.from("unmask_public_profiles").upsert(
      {
        user_id: user.id,
        display_name: String(metadata.full_name ?? user.email?.split("@")[0] ?? ""),
        handle: String(metadata.handle ?? "").replace(/^@/, "").trim().toLowerCase(),
        bio: "",
        avatar_url: null,
      },
      { onConflict: "user_id" },
    );
    if (error) throw error;
  }

  return mapProfile(
    user,
    profileResult.data,
    publicResult.data,
    creatorResult.data,
  );
}

export async function checkUsernameAvailable(handle: string): Promise<boolean> {
  const clean = handle.replace(/^@/, "").trim().toLowerCase();
  if (!clean || clean.length < 2) return false;
  if (!supabase) return true;

  const { data, error } = await supabase
    .from("unmask_public_profiles")
    .select("handle")
    .ilike("handle", clean)
    .limit(1);

  if (error) return false;
  return !data || data.length === 0;
}

export async function registerUnmaskUser(input: {
  email: string;
  password: string;
  fullName: string;
  handle: string;
}) {
  if (!supabase) throw new Error("Supabase client is not initialized.");

  const cleanEmail = input.email.trim();
  const cleanHandle = input.handle.replace(/^@/, "").trim().toLowerCase();

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password: input.password,
    options: {
      emailRedirectTo: `${APP_URL}/`,
      data: {
        full_name: input.fullName.trim(),
        handle: cleanHandle,
      },
    },
  });

  if (error) throw error;

  // A 200 response can mean an existing account was submitted again.
  // Do not treat a repeated signup as proof that a new verification email was sent.
  if (data.user && data.user.email_confirmed_at) {
    throw new Error("An account already exists with this email. Please log in instead.");
  }

  return data;
}

export async function resendVerificationEmail(email: string) {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: email.trim(),
    options: { emailRedirectTo: `${APP_URL}/` },
  });
  if (error) throw error;
}

/**
 * Verify the 6-digit signup code sent by Supabase Auth.
 * The Supabase "Confirm signup" email template must contain {{ .Token }}
 * so Auth sends a code rather than a confirmation link.
 */
export async function verifySignupEmailCode(email: string, token: string) {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  const cleanEmail = email.trim();
  const cleanToken = token.replace(/\D/g, "").trim();

  if (!cleanEmail) throw new Error("Enter your email address.");
  if (!/^\d{6}$/.test(cleanToken)) {
    throw new Error("Enter the 6-digit verification code from your email.");
  }

  const { data, error } = await supabase.auth.verifyOtp({
    email: cleanEmail,
    token: cleanToken,
    type: "signup",
  });

  if (error) throw error;
  if (!data.user) throw new Error("We couldn't complete email verification. Please request a new code.");
  return data;
}

export async function completeOnboarding(input: {
  userId: string; fullName: string; handle: string; country: string; state: string; skinType: string; skinConcerns: string[];
}) {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  const cleanHandle = input.handle.replace(/^@/, "").trim().toLowerCase();
  const cleanSkinType = input.skinType.trim().toLowerCase();
  const allowedSkinTypes = new Set(["dry", "oily", "combination", "sensitive", "normal", "unknown"]);
  if (!allowedSkinTypes.has(cleanSkinType)) {
    throw new Error("Please select a valid skin type.");
  }
  const [profileResult, publicResult] = await Promise.all([
    supabase.from("profiles").upsert({ id: input.userId, display_name: input.fullName.trim(), country: input.country, region: input.state, skin_type: cleanSkinType, concerns: input.skinConcerns, onboarding_completed: true, updated_at: new Date().toISOString() }, { onConflict: "id" }),
    supabase.from("unmask_public_profiles").upsert({ user_id: input.userId, display_name: input.fullName.trim(), handle: cleanHandle, bio: "", avatar_url: null }, { onConflict: "user_id" }),
  ]);
  if (profileResult.error) throw profileResult.error; if (publicResult.error) throw publicResult.error;
}

export async function loginUnmaskUser(email: string, password: string) {
  if (!supabase) {
    throw new Error("Supabase client is not initialized.");
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw error;
  return data;
}

export async function getCurrentSession() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export function subscribeToAuthChanges(
  callback: (user: User | null) => void,
) {
  if (!supabase) return () => undefined;
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null);
  });
  return () => subscription.unsubscribe();
}

export async function saveUserProfile(userId: string, patch: Partial<UserProfile>) {
  if (!supabase) throw new Error("Supabase client is not initialized.");

  const publicPatch: Record<string, unknown> = {};
  const profilePatch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.displayName !== undefined) {
    profilePatch.display_name = patch.displayName;
    publicPatch.display_name = patch.displayName;
  }
  if (patch.skinType !== undefined) profilePatch.skin_type = patch.skinType;
  if (patch.avatarUrl !== undefined) {
    profilePatch.avatar_url = patch.avatarUrl;
    publicPatch.avatar_url = patch.avatarUrl || null;
  }
  if (patch.location !== undefined) {
    const [region, ...countryParts] = patch.location.split(",").map((v) => v.trim());
    profilePatch.region = region || null;
    if (countryParts.length) profilePatch.country = countryParts.join(", ");
  }
  if (patch.bio !== undefined) publicPatch.bio = patch.bio;
  if (patch.handle !== undefined) publicPatch.handle = patch.handle.replace(/^@/, "").trim().toLowerCase();

  const { error: profileError } = await supabase
    .from("profiles")
    .update(profilePatch)
    .eq("id", userId);
  if (profileError) throw profileError;

  if (Object.keys(publicPatch).length > 0) {
    const { error: publicError } = await supabase
      .from("unmask_public_profiles")
      .upsert(
        {
          user_id: userId,
          display_name: String(publicPatch.display_name ?? ""),
          handle: String(publicPatch.handle ?? ""),
          bio: String(publicPatch.bio ?? ""),
          avatar_url: publicPatch.avatar_url ?? null,
        },
        { onConflict: "user_id" },
      );
    if (publicError) throw publicError;
  }
}

export async function resetPassword(email: string) {
  if (!supabase) {
    throw new Error("Supabase client is not initialized.");
  }
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${APP_URL}/`,
  });
  if (error) throw error;
}

export async function logoutUnmaskUser() {
  if (!supabase) return;
  await supabase.auth.signOut();
}
