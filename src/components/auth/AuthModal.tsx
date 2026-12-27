import { useState, useEffect } from "react";
import {
  X,
  ArrowLeft,
  Mail,
  Lock,
  User,
  MapPin,
  Check,
  Eye,
  EyeOff,
} from "lucide-react";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import {
  checkUsernameAvailable,
  registerUnmaskUser,
  loginUnmaskUser,
  resetPassword,
  resendVerificationEmail,
  verifySignupEmailCode,
  completeOnboarding,
  getCurrentSession,
} from "@/services/authClient";
import { loadCountriesAndStates, type GeographyCountry } from "@/services/geographyService";
import { SafeImage } from "@/components/ui/Primitives";

const SKIN_TYPES = [
  { id: "Normal", label: "Normal", icon: "✨" },
  { id: "Dry", label: "Dry", icon: "💧" },
  { id: "Oily", label: "Oily", icon: "💧" },
  { id: "Combination", label: "Combination", icon: "☯️" },
  { id: "Sensitive", label: "Sensitive", icon: "🍃" },
  { id: "Not sure yet", label: "Not sure yet", icon: "❓" },
];

const SKIN_CONCERNS = [
  "Acne",
  "Dark spots",
  "Texture",
  "Uneven tone",
  "Oil control",
  "Dryness",
  "Sensitivity",
  "Barrier health",
  "Just exploring",
];

export function AuthModal() {
  const authModalOpen = useUnmaskStore((s) => s.authModalOpen);
  const authModalStep = useUnmaskStore((s) => s.authModalStep);
  const setAuthModalOpen = useUnmaskStore((s) => s.setAuthModalOpen);
  const setAuthModalStep = useUnmaskStore((s) => s.setAuthModalStep);
  const pendingAction = useUnmaskStore((s) => s.pendingAction);
  const profile = useUnmaskStore((s) => s.profile);
  const currentUser = useUnmaskStore((s) => s.currentUser);
  const updateProfile = useUnmaskStore((s) => s.updateProfile);

  // Local form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [handle, setHandle] = useState("");
  const [country, setCountry] = useState("");
  const [countrySearch, setCountrySearch] = useState("");
  const [stateRegion, setStateRegion] = useState("");
  const [geography, setGeography] = useState<GeographyCountry[]>([]);
  const [skinType, setSkinType] = useState("Combination");
  const [skinConcerns, setSkinConcerns] = useState<string[]>([]);

  const [usernameStatus, setUsernameStatus] = useState<
    "idle" | "checking" | "available" | "taken"
  >("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [verificationCode, setVerificationCode] = useState("");

  useEffect(() => {
    if (!authModalOpen || authModalStep !== "signup_location") return;
    setErrorMessage("");
    void loadCountriesAndStates().then((items) => {
      setGeography(items);
    });
  }, [authModalOpen, authModalStep]);

  useEffect(() => {
    if (!authModalOpen) return;
    try {
      const raw = sessionStorage.getItem("unmask_pending_signup");
      if (!raw) return;
      const draft = JSON.parse(raw) as { email?: string; fullName?: string; handle?: string };
      if (draft.email) { setEmail(draft.email); setVerificationEmail(draft.email); }
      if (draft.fullName) setFullName(draft.fullName);
      if (draft.handle) setHandle(draft.handle);
    } catch { /* ignore malformed draft */ }
  }, [authModalOpen]);

  useEffect(() => {
    if (!authModalOpen || !currentUser) return;
    const metadata = (currentUser.user_metadata ?? {}) as Record<string, unknown>;
    if (!fullName) setFullName(String(metadata.full_name ?? metadata.name ?? currentUser.email?.split("@")[0] ?? ""));
    if (!handle) setHandle(String(metadata.handle ?? currentUser.email?.split("@")[0] ?? "").replace(/[^a-zA-Z0-9_]/g, "").toLowerCase());
    if (!email && currentUser.email) setEmail(currentUser.email);
  }, [authModalOpen, currentUser]);

  // Live username availability check
  useEffect(() => {
    const clean = handle.replace(/^@/, "").trim();
    if (!clean || clean.length < 2) {
      setUsernameStatus("idle");
      return;
    }
    setUsernameStatus("checking");
    const timer = setTimeout(async () => {
      const available = await checkUsernameAvailable(clean);
      setUsernameStatus(available ? "available" : "taken");
    }, 400);
    return () => clearTimeout(timer);
  }, [handle]);

  if (!authModalOpen) return null;

  const handleClose = () => {
    setAuthModalOpen(false, "gateway", null);
  };

  const executePendingAndClose = () => {
    setAuthModalOpen(false, "gateway", null);
    if (pendingAction) {
      try {
        pendingAction();
      } catch {
        // execute
      }
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    if (!email || !password) {
      setErrorMessage("Please enter both email and password.");
      return;
    }
    setIsLoading(true);
    try {
      const res = await loginUnmaskUser(email, password);
      useUnmaskStore.setState({
        isAuthenticated: true,
        currentUser: res.user,
      });
      try {
        await useUnmaskStore.getState().hydrateFromDatabase();
      } catch (hydrateError) {
        console.error("Login succeeded but profile hydration failed.", hydrateError);
      }
      setIsLoading(false);
      executePendingAndClose();
    } catch (err: any) {
      setIsLoading(false);
      setErrorMessage(
        err?.message?.includes("Invalid login")
          ? "Email or password is incorrect."
          : err?.message || "We couldn't find an account with those details.",
      );
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      setErrorMessage("Please enter your email address above first.");
      return;
    }
    try {
      await resetPassword(email);
      setErrorMessage("Password reset link sent to your email.");
    } catch (err: any) {
      setErrorMessage(err?.message || "Could not send password reset email.");
    }
  };

  const handleCreateAccount = async () => {
    if (!email.trim() || password.length < 8) return;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const res = await registerUnmaskUser({ email, password, fullName, handle: handle.replace(/^@/, "").trim() });
      sessionStorage.setItem("unmask_pending_signup", JSON.stringify({ userId: res.user?.id, email, fullName, handle: handle.replace(/^@/, "").trim() }));
      setVerificationEmail(email.trim());
      setIsLoading(false);
      setAuthModalStep("signup_verify_email");
    } catch (err: any) {
      setIsLoading(false);
      const msg = err?.message || "Something went wrong while creating your account.";
      setErrorMessage(msg);
      if (msg.toLowerCase().includes("account already exists")) {
        setAuthModalStep("login");
      }
    }
  };

  const handleVerifyEmailCode = async () => {
    const code = verificationCode.replace(/\D/g, "");
    if (code.length !== 6) {
      setErrorMessage("Enter the 6-digit verification code from your email.");
      return;
    }

    setIsLoading(true);
    setErrorMessage("");
    try {
      const data = await verifySignupEmailCode(verificationEmail || email, code);
      if (!data.user?.email_confirmed_at) {
        throw new Error("The code was accepted, but your email is not marked as verified yet. Please request a new code.");
      }

      useUnmaskStore.setState({
        isAuthenticated: true,
        currentUser: data.user,
      });
      setVerificationCode("");
      setIsLoading(false);
      setAuthModalStep("signup_success");
    } catch (err: any) {
      setIsLoading(false);
      setErrorMessage(
        err?.message?.toLowerCase().includes("expired")
          ? "That code has expired. Request a new code and try again."
          : err?.message || "We couldn't verify that code. Please check it and try again.",
      );
    }
  };

  const handleFinishOnboarding = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const session = await getCurrentSession();
      if (!session?.user) throw new Error("Your session has expired. Please log in again.");
      await completeOnboarding({ userId: session.user.id, fullName, handle, country, state: stateRegion, skinType, skinConcerns });
      sessionStorage.removeItem("unmask_pending_signup");
      await useUnmaskStore.getState().hydrateFromDatabase();
      setIsLoading(false);
      setAuthModalStep("completion");
    } catch (err: any) {
      setIsLoading(false);
      setErrorMessage(err?.message || "We couldn't finish setting up your profile.");
    }
  };


  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-[#FDFCFB] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] rounded-[28px] shadow-2xl flex flex-col max-h-[92vh] overflow-visible">
        
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E8E7E5] dark:border-[#261C1F]">
          {authModalStep !== "gateway" && authModalStep !== "completion" && authModalStep !== "signup_success" ? (
            <button
              type="button"
              onClick={() => {
                if (authModalStep === "login") setAuthModalStep("gateway");
                else if (authModalStep === "signup_identity") setAuthModalStep("gateway");
                else if (authModalStep === "signup_credentials") setAuthModalStep("signup_identity");
                else if (authModalStep === "signup_verify_email") setAuthModalStep("signup_credentials");
                else if (authModalStep === "signup_location") setAuthModalStep("signup_verify_email");
                else if (authModalStep === "signup_skin") setAuthModalStep("signup_location");
                else if (authModalStep === "signup_concerns") setAuthModalStep("signup_skin");
              }}
              className="p-2 -ml-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#111111] dark:text-[#F5F3F2] cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-[#690719] text-white flex items-center justify-center font-bold text-xs">
                u
              </div>
              <span className="font-editorial text-lg font-bold text-[#111111] dark:text-[#F5F3F2]">
                Unmask
              </span>
            </div>
          )}

          {/* Progress dots for signup steps */}
          {["signup_identity", "signup_credentials", "signup_location", "signup_skin", "signup_concerns"].includes(authModalStep) && (
            <div className="flex items-center gap-1.5">
              <span className="text-[12px] font-semibold text-[#6B6B6B] dark:text-[#A8A1A2]">
                {authModalStep === "signup_identity" && "1 of 4"}
                {authModalStep === "signup_credentials" && "2 of 4"}
                {authModalStep === "signup_verify_email" && "Verify email"}
                {authModalStep === "signup_location" && "3 of 4"}
                {authModalStep === "signup_skin" && "4 of 4"}
                {authModalStep === "signup_concerns" && "Optional"}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleClose}
            className="p-2 -mr-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#6B6B6B] dark:text-[#A8A1A2] cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body Content */}
        <div className="p-6 sm:p-8 overflow-y-auto overflow-x-visible flex-1 space-y-6">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
              {errorMessage}
            </div>
          )}

          {/* SCREEN 1: GATEWAY */}
          {authModalStep === "gateway" && (
            <div className="space-y-6 text-center py-2">
              <div className="space-y-2">
                <p className="text-[13px] font-bold tracking-[0.2em] text-[#690719] dark:text-[#D1687A]">UNMASK</p>
                <h2 className="font-editorial text-[26px] font-bold text-[#111111] dark:text-[#F5F3F2] leading-tight">
                  Make better purchasing decisions
                </h2>
                <p className="text-[15px] text-[#6B6B6B] dark:text-[#A8A1A2] max-w-sm mx-auto leading-relaxed">
                  Learn from real product experiences shared by people like you in The Unmaskers.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => setErrorMessage("Sign in with Apple is coming soon.")}
                  className="w-full min-h-[50px] rounded-[16px] bg-[#111111] hover:bg-black text-white font-semibold text-[15px] transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>Continue with Apple</span>
                </button>
                <button
                  type="button"
                  onClick={() => setErrorMessage("Sign in with Google is coming soon.")}
                  className="w-full min-h-[50px] rounded-[16px] bg-white dark:bg-[#161012] hover:bg-[#FAF8F8] text-[#111111] dark:text-[#F5F3F2] font-semibold text-[15px] transition-all cursor-pointer flex items-center justify-center gap-2 border border-[#E8E7E5] dark:border-[#261C1F]"
                >
                  <span>Continue with Google</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModalStep("signup_identity")}
                  className="w-full min-h-[50px] rounded-[16px] bg-[#690719] hover:bg-[#801126] text-white font-semibold text-[15px] shadow-lg shadow-[#690719]/25 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Mail size={18} />
                  <span>Continue with Email</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAuthModalStep("login")}
                  className="w-full min-h-[44px] text-[14px] font-semibold text-[#690719] dark:text-[#D1687A] hover:underline cursor-pointer"
                >
                  Log in
                </button>
              </div>

              <div className="p-4 rounded-[16px] bg-[#F9F8F7] dark:bg-[#1B1316]/60 border border-[#E8E7E5] dark:border-[#261C1F] text-left text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2] flex items-start gap-3">
                <span className="text-[#690719] dark:text-[#D1687A] font-bold text-base leading-none">i</span>
                <p className="leading-normal">
                  Browsing Unmask doesn’t require an account. You only need one when you want to participate, comment, reply, or join a Circle.
                </p>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#690719] dark:text-[#D1687A] hover:underline cursor-pointer pt-2"
              >
                <span>Continue exploring</span>
                <span>→</span>
              </button>
            </div>
          )}

          {/* SCREEN 2: LOGIN */}
          {authModalStep === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <h2 className="font-editorial text-2xl font-bold text-[#111111] dark:text-[#F5F3F2]">
                  Log in to Unmask
                </h2>
                <p className="text-[14px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                  Welcome back.
                </p>
              </div>

              <div className="space-y-4 pt-2">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2]">
                    Email
                  </label>
                  <div className="relative flex items-center">
                    <Mail size={18} className="absolute left-3.5 text-[#6B6B6B]" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-[48px] pl-11 pr-4 rounded-[14px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[#111111] dark:text-[#F5F3F2] text-[15px] focus:outline-none focus:border-[#690719]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="text-[12px] font-medium text-[#690719] dark:text-[#D1687A] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative flex items-center">
                    <Lock size={18} className="absolute left-3.5 text-[#6B6B6B]" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[48px] pl-11 pr-12 rounded-[14px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[#111111] dark:text-[#F5F3F2] text-[15px] focus:outline-none focus:border-[#690719]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 text-[#6B6B6B] hover:text-[#111111] dark:hover:text-[#F5F3F2]"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full min-h-[50px] rounded-[16px] bg-[#690719] hover:bg-[#801126] text-white font-semibold text-[15px] shadow-lg shadow-[#690719]/25 transition-all cursor-pointer flex items-center justify-center disabled:opacity-50 mt-2"
                >
                  {isLoading ? "Logging in..." : "Log in"}
                </button>
              </div>

              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-[#E8E7E5] dark:border-[#261C1F]"></div>
                <span className="flex-shrink mx-4 text-xs uppercase tracking-wider text-[#6B6B6B]">
                  or
                </span>
                <div className="flex-grow border-t border-[#E8E7E5] dark:border-[#261C1F]"></div>
              </div>

              <button
                type="button"
                onClick={() => setAuthModalStep("signup_identity")}
                className="w-full min-h-[48px] rounded-[14px] bg-[#F3F0EE] dark:bg-[#1B1316] hover:bg-[#EAE5E2] dark:hover:bg-[#261C1F] text-[#111111] dark:text-[#F5F3F2] font-semibold text-[14px] transition-all cursor-pointer border border-[#E8E7E5] dark:border-[#261C1F]"
              >
                Create account
              </button>
            </form>
          )}

          {/* SCREEN 3: BASIC IDENTITY */}
          {authModalStep === "signup_identity" && (
            <div className="space-y-5">
              <div className="space-y-1.5">
                <h2 className="font-editorial text-2xl font-bold text-[#111111] dark:text-[#F5F3F2]">
                  Let’s make Unmask yours.
                </h2>
                <p className="text-[14px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                  A few quick details to set up your account.
                </p>
              </div>

              <div className="space-y-4 pt-2">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2]">
                    Full name
                  </label>
                  <div className="relative flex items-center">
                    <User size={18} className="absolute left-3.5 text-[#6B6B6B]" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Sarah Coleman"
                      className="w-full min-h-[48px] pl-11 pr-4 rounded-[14px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[#111111] dark:text-[#F5F3F2] text-[15px] focus:outline-none focus:border-[#690719]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2]">
                      Username
                    </label>
                    {usernameStatus === "available" && (
                      <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                        <Check size={14} /> @{handle.replace(/^@/, "").trim()} is available
                      </span>
                    )}
                    {usernameStatus === "taken" && (
                      <span className="text-xs text-red-600 font-medium">
                        That username is already taken.
                      </span>
                    )}
                  </div>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 text-[#6B6B6B] font-medium">@</span>
                    <input
                      type="text"
                      required
                      value={handle}
                      onChange={(e) => setHandle(e.target.value.replace(/\s+/g, ""))}
                      placeholder="sarahcoleman"
                      className="w-full min-h-[48px] pl-9 pr-4 rounded-[14px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[#111111] dark:text-[#F5F3F2] text-[15px] focus:outline-none focus:border-[#690719]"
                    />
                  </div>
                  <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                    This will be your Unmask handle (e.g. @yourname).
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!fullName.trim() || !handle.trim() || usernameStatus === "taken"}
                  onClick={() => setAuthModalStep("signup_credentials")}
                  className="w-full min-h-[50px] rounded-[16px] bg-[#690719] hover:bg-[#801126] text-white font-semibold text-[15px] shadow-lg shadow-[#690719]/25 transition-all cursor-pointer flex items-center justify-center disabled:opacity-50 mt-4"
                >
                  Continue →
                </button>
              </div>
            </div>
          )}

          {/* EMAIL VERIFICATION */}
          {authModalStep === "signup_verify_email" && (
            <div className="space-y-6 py-6">
              <div className="space-y-2 text-center">
                <h2 className="font-editorial text-3xl font-bold text-[#111111] dark:text-[#F5F3F2]">Verify your email</h2>
                <p className="text-[15px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                  We sent a 6-digit verification code to <strong>{verificationEmail || email}</strong>.
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2]">
                  Verification code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={verificationCode}
                  onChange={(e) => {
                    setErrorMessage("");
                    setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleVerifyEmailCode();
                    }
                  }}
                  placeholder="000000"
                  aria-label="6-digit email verification code"
                  className="w-full min-h-[58px] rounded-[16px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[#111111] dark:text-[#F5F3F2] text-[28px] tracking-[0.35em] text-center font-semibold focus:outline-none focus:border-[#690719]"
                />
              </div>

              <button
                type="button"
                onClick={() => void handleVerifyEmailCode()}
                disabled={isLoading || verificationCode.length !== 6}
                className="w-full min-h-[50px] rounded-[16px] bg-[#690719] text-white font-semibold disabled:opacity-50"
              >
                {isLoading ? "Verifying..." : "Verify email"}
              </button>

              <div className="text-center space-y-2">
                <button
                  type="button"
                  onClick={async () => {
                    setIsLoading(true);
                    setErrorMessage("");
                    try {
                      await resendVerificationEmail(verificationEmail || email);
                      setVerificationCode("");
                      setErrorMessage("A new verification code has been sent.");
                    } catch (err: any) {
                      setErrorMessage(err?.message || "Could not send a new verification code.");
                    } finally {
                      setIsLoading(false);
                    }
                  }}
                  disabled={isLoading}
                  className="text-[14px] font-semibold text-[#690719] dark:text-[#D1687A] hover:underline disabled:opacity-50"
                >
                  Resend verification code
                </button>
                <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                  Didn't receive it? Check spam or junk, then request a new code.
                </p>
              </div>
            </div>
          )}

          {authModalStep === "signup_credentials" && (
            <div className="space-y-5">
              <div className="space-y-1.5">
                <h2 className="font-editorial text-2xl font-bold text-[#111111] dark:text-[#F5F3F2]">
                  Your login details.
                </h2>
                <p className="text-[14px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                  Secure your account with an email and password.
                </p>
              </div>

              <div className="space-y-4 pt-2">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2]">
                    Email
                  </label>
                  <div className="relative flex items-center">
                    <Mail size={18} className="absolute left-3.5 text-[#6B6B6B]" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="sarah@example.com"
                      className="w-full min-h-[48px] pl-11 pr-4 rounded-[14px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[#111111] dark:text-[#F5F3F2] text-[15px] focus:outline-none focus:border-[#690719]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2]">
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <Lock size={18} className="absolute left-3.5 text-[#6B6B6B]" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[48px] pl-11 pr-12 rounded-[14px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[#111111] dark:text-[#F5F3F2] text-[15px] focus:outline-none focus:border-[#690719]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 text-[#6B6B6B] hover:text-[#111111] dark:hover:text-[#F5F3F2]"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                    Use at least 8 characters.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!email || password.length < 8}
                  onClick={handleCreateAccount}
                  className="w-full min-h-[50px] rounded-[16px] bg-[#690719] hover:bg-[#801126] text-white font-semibold text-[15px] shadow-lg shadow-[#690719]/25 transition-all cursor-pointer flex items-center justify-center disabled:opacity-50 mt-4"
                >
                  Continue →
                </button>
              </div>
            </div>
          )}

          {/* SCREEN 5: SIGNUP SUCCESS */}
          {authModalStep === "signup_success" && (
            <div className="space-y-6 text-center py-6">
              <div className="w-20 h-20 rounded-full bg-[#690719]/15 dark:bg-[#7A0B20]/30 text-[#690719] dark:text-[#D1687A] flex items-center justify-center mx-auto text-3xl">
                ✓
              </div>
              <div className="space-y-2">
                <h2 className="font-editorial text-3xl font-bold text-[#111111] dark:text-[#F5F3F2]">
                  Your email is verified!
                </h2>
                <p className="text-[15px] text-[#6B6B6B] dark:text-[#A8A1A2] max-w-sm mx-auto leading-relaxed">
                  Your Unmask account has been created successfully. Now let’s personalize your experience so we can make the content and recommendations more relevant to you.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalStep("signup_location")}
                className="w-full min-h-[50px] rounded-[16px] bg-[#690719] hover:bg-[#801126] text-white font-semibold text-[15px] shadow-lg shadow-[#690719]/25 transition-all cursor-pointer flex items-center justify-center gap-2 mt-4"
              >
                Continue to personalize →
              </button>
            </div>
          )}

          {/* SCREEN 6: LOCATION */}
          {authModalStep === "signup_location" && (
            <div className="space-y-5">
              <div className="space-y-1.5">
                <h2 className="font-editorial text-2xl font-bold text-[#111111] dark:text-[#F5F3F2]">
                  Where are you?
                </h2>
                <p className="text-[14px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                  This helps make recommendations and content more relevant to you. You can add or change this later in your profile.
                </p>
              </div>

              <div className="space-y-4 pt-2">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2]">
                    Country
                  </label>
                  <div className="relative">
                    <MapPin size={18} className="absolute left-3.5 top-4 text-[#6B6B6B] z-10" />
                    <input
                      type="text"
                      value={countrySearch}
                      onChange={(e) => {
                        setCountrySearch(e.target.value);
                        setCountry("");
                        setStateRegion("");
                      }}
                      placeholder="Search for any country..."
                      autoComplete="off"
                      className="w-full min-h-[48px] pl-11 pr-4 rounded-[14px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[#111111] dark:text-[#F5F3F2] text-[15px] focus:outline-none focus:border-[#690719]"
                    />
                    {countrySearch.trim() &&
                    countrySearch.trim().toLowerCase() !== country.trim().toLowerCase() ? (
                      <div className="absolute z-[120] mt-2 w-full max-h-52 overflow-y-auto rounded-[14px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] shadow-xl">
                        {geography
                          .filter((item) => item.name.toLowerCase().includes(countrySearch.trim().toLowerCase()))
                          .slice(0, 30)
                          .map((item) => (
                            <button
                              key={item.name}
                              type="button"
                              onClick={() => {
                                setCountry(item.name);
                                setCountrySearch(item.name);
                                setStateRegion(item.states[0] || "");
                              }}
                              className="w-full px-4 py-3 text-left text-[14px] text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F3F0EE] dark:hover:bg-[#261C1F] touch-manipulation"
                            >
                              {item.name}
                            </button>
                          ))}
                        {geography.filter((item) => item.name.toLowerCase().includes(countrySearch.trim().toLowerCase())).length === 0 && (
                          <p className="px-4 py-3 text-[14px] text-[#6B6B6B]">No country found.</p>
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2]">
                    State / Region
                  </label>
                  {(geography.find((item) => item.name === country)?.states || []).length > 0 ? (
                    <div className="relative flex items-center">
                      <MapPin size={18} className="absolute left-3.5 text-[#6B6B6B]" />
                      <select
                        value={stateRegion}
                        onChange={(e) => setStateRegion(e.target.value)}
                        disabled={!country}
                        className="w-full min-h-[48px] pl-11 pr-4 rounded-[14px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[#111111] dark:text-[#F5F3F2] text-[15px] focus:outline-none focus:border-[#690719] cursor-pointer disabled:opacity-50"
                      >
                        <option value="">Select a state / region</option>
                        {(geography.find((item) => item.name === country)?.states || []).map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={stateRegion}
                      onChange={(e) => setStateRegion(e.target.value)}
                      disabled={!country}
                      placeholder="Enter your state / region (optional)"
                      className="w-full min-h-[48px] px-4 rounded-[14px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[#111111] dark:text-[#F5F3F2] text-[15px] focus:outline-none focus:border-[#690719] disabled:opacity-50"
                    />
                  )}
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCountry("");
                      setCountrySearch("");
                      setStateRegion("");
                      setAuthModalStep("signup_skin");
                    }}
                    className="flex-1 min-h-[50px] rounded-[16px] bg-[#F3F0EE] dark:bg-[#1B1316] text-[#690719] dark:text-[#F5F3F2] font-semibold text-[15px] border border-[#E8E7E5] dark:border-[#261C1F]"
                  >
                    Skip for now
                  </button>
                  <button
                    type="button"
                    disabled={!country}
                    onClick={() => setAuthModalStep("signup_skin")}
                    className="flex-1 min-h-[50px] rounded-[16px] bg-[#690719] hover:bg-[#801126] text-white font-semibold text-[15px] shadow-lg shadow-[#690719]/25 transition-all cursor-pointer disabled:opacity-50"
                  >
                    Continue →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SCREEN 6: SKIN TYPE */}
          {authModalStep === "signup_skin" && (
            <div className="space-y-5">
              <div className="space-y-1.5">
                <h2 className="font-editorial text-2xl font-bold text-[#111111] dark:text-[#F5F3F2]">
                  Tell us about your skin.
                </h2>
                <p className="text-[14px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                  Choose the option that best describes your skin type.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                {SKIN_TYPES.map((st) => {
                  const selected = skinType === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSkinType(st.id)}
                      className={`p-4 rounded-[18px] border text-left flex flex-col justify-between gap-3 transition-all cursor-pointer relative ${
                        selected
                          ? "bg-[#690719]/15 dark:bg-[#7A0B20]/30 border-[#690719] dark:border-[#D1687A]"
                          : "bg-white dark:bg-[#1B1316] border-[#E8E7E5] dark:border-[#261C1F] hover:border-[#690719]/40"
                      }`}
                    >
                      <span className="text-2xl">{st.icon}</span>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[15px] text-[#111111] dark:text-[#F5F3F2]">
                          {st.label}
                        </span>
                        {selected && (
                          <span className="w-5 h-5 rounded-full bg-[#690719] text-white flex items-center justify-center text-xs">
                            ✓
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setAuthModalStep("signup_concerns")}
                className="w-full min-h-[50px] rounded-[16px] bg-[#690719] hover:bg-[#801126] text-white font-semibold text-[15px] shadow-lg shadow-[#690719]/25 transition-all cursor-pointer flex items-center justify-center mt-4"
              >
                Continue →
              </button>
            </div>
          )}

          {/* SCREEN 7: SKIN CONCERNS / GOALS */}
          {authModalStep === "signup_concerns" && (
            <div className="space-y-5">
              <div className="flex items-start justify-between">
                <div className="space-y-1.5">
                  <h2 className="font-editorial text-2xl font-bold text-[#111111] dark:text-[#F5F3F2]">
                    What are you looking out for?
                  </h2>
                  <p className="text-[14px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                    Select the skin concerns or goals you’re currently focused on. (You can choose more than one.)
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-[#6B6B6B] dark:text-[#A8A1A2] px-2.5 py-1 rounded-full bg-[#F3F0EE] dark:bg-[#1B1316]">
                  Optional
                </span>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                {SKIN_CONCERNS.map((concern) => {
                  const selected = skinConcerns.includes(concern);
                  return (
                    <button
                      key={concern}
                      type="button"
                      onClick={() => {
                        setSkinConcerns((prev) =>
                          selected
                            ? prev.filter((c) => c !== concern)
                            : [...prev, concern],
                        );
                      }}
                      className={`px-4 py-2.5 rounded-full text-[14px] font-medium transition-all cursor-pointer flex items-center gap-2 border ${
                        selected
                          ? "bg-[#690719] text-white border-[#690719] shadow-sm"
                          : "bg-white dark:bg-[#1B1316] text-[#111111] dark:text-[#F5F3F2] border-[#E8E7E5] dark:border-[#261C1F] hover:border-[#690719]/40"
                      }`}
                    >
                      {selected && <Check size={14} />}
                      <span>{concern}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={isLoading}
                onClick={handleFinishOnboarding}
                className="w-full min-h-[50px] rounded-[16px] bg-[#690719] hover:bg-[#801126] text-white font-semibold text-[15px] shadow-lg shadow-[#690719]/25 transition-all cursor-pointer flex items-center justify-center mt-6 disabled:opacity-50"
              >
                {isLoading ? "Setting up..." : "Finish setup →"}
              </button>
            </div>
          )}

          {/* SCREEN 8: COMPLETION */}
          {authModalStep === "completion" && (
            <div className="space-y-6 text-center py-6">
              <div className="w-20 h-20 rounded-full bg-[#690719]/15 dark:bg-[#7A0B20]/30 text-[#690719] dark:text-[#D1687A] flex items-center justify-center mx-auto text-3xl">
                ✓
              </div>

              <div className="space-y-2">
                <h2 className="font-editorial text-3xl font-bold text-[#111111] dark:text-[#F5F3F2]">
                  You’re in.
                </h2>
                <p className="text-[15px] text-[#6B6B6B] dark:text-[#A8A1A2] max-w-sm mx-auto leading-relaxed">
                  Your Unmask profile is ready. You can update your skin type, concerns, and other details anytime in Profile / Settings.
                </p>
              </div>

              <button
                type="button"
                onClick={executePendingAndClose}
                className="w-full min-h-[50px] rounded-[16px] bg-[#690719] hover:bg-[#801126] text-white font-semibold text-[15px] shadow-lg shadow-[#690719]/25 transition-all cursor-pointer flex items-center justify-center gap-2 mt-4"
              >
                <span>Start exploring</span>
                <span>→</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
