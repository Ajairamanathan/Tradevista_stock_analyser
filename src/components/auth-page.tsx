"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Activity, ArrowLeft, Eye, EyeOff, LoaderCircle, LockKeyhole, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/auth-provider";

type AuthMode = "login" | "signup" | "forgot-password" | "reset-password";

const countries = [
  ["US", "United States (+1)"],
  ["IN", "India (+91)"],
  ["GB", "United Kingdom (+44)"],
  ["JP", "Japan (+81)"],
  ["DE", "Germany (+49)"],
  ["FR", "France (+33)"],
  ["CA", "Canada (+1)"],
  ["AU", "Australia (+61)"],
  ["SG", "Singapore (+65)"],
  ["AE", "United Arab Emirates (+971)"],
  ["BR", "Brazil (+55)"],
  ["CH", "Switzerland (+41)"],
  ["NL", "Netherlands (+31)"],
  ["NZ", "New Zealand (+64)"],
  ["ZA", "South Africa (+27)"],
] as const;
const countryDialCodes: Record<string, string> = {
  US: "+1", IN: "+91", GB: "+44", JP: "+81", DE: "+49", FR: "+33", CA: "+1",
  AU: "+61", SG: "+65", AE: "+971", BR: "+55", CH: "+41", NL: "+31", NZ: "+64", ZA: "+27",
};

const inputClass = "h-10 w-full rounded-md border border-border bg-[#0B111B] px-3 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-accent/60";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-300">{label}</span>{children}</label>;
}

function SupabaseSetup() {
  return (
    <div className="rounded-md border border-amber-500/25 bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-100/80">
      <div className="mb-1 font-semibold text-amber-200">Authentication isn’t configured yet</div>
      Add <code className="text-amber-100">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="text-amber-100">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to <code className="text-amber-100">.env.local</code>, apply the SQL migration in <code className="text-amber-100">supabase/migrations</code>, then restart the app. Never put a Supabase service-role key in the browser or this project’s public environment.
    </div>
  );
}

export function AuthPage({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { configured } = useAuth();
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [country, setCountry] = useState("US");
  const [remember, setRemember] = useState(true);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (mode === "signup" && password !== String(form.get("confirmPassword") ?? "")) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const action = mode;
      const body: Record<string, unknown> = { email: String(form.get("email") ?? "") };
      if (mode === "login") {
        body.password = password;
        body.rememberMe = remember;
        body.next = searchParams.get("next") ?? "/";
      } else if (mode === "signup") {
        body.password = password;
        body.fullName = String(form.get("fullName") ?? "");
        const enteredPhone = String(form.get("phone") ?? "").trim();
        body.phone = enteredPhone.startsWith("+")
          ? enteredPhone
          : `${countryDialCodes[country]}${enteredPhone.replace(/\D/g, "")}`;
        body.country = country;
      } else if (mode === "reset-password") {
        body.password = password;
      }

      const response = await fetch(`/api/auth/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json() as { error?: string; message?: string; redirectTo?: string; requiresEmailVerification?: boolean };
      if (!response.ok) throw new Error(result.error || "Authentication failed. Try again.");

      if (mode === "login") {
        window.location.assign(result.redirectTo || "/");
        return;
      }
      if (mode === "signup" && result.requiresEmailVerification) {
        router.replace("/login?message=verify-email");
        return;
      }
      if (mode === "signup") {
        window.location.assign("/");
        return;
      }
      if (mode === "reset-password") {
        router.replace("/login?message=password-updated");
        return;
      }
      setMessage(result.message || "Check your email for next steps.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Authentication failed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "login" ? "Welcome back" : mode === "signup" ? "Create your account" : mode === "forgot-password" ? "Reset your password" : "Choose a new password";
  const subtitle = mode === "login"
    ? "Sign in to restore your private market workspace."
    : mode === "signup"
      ? "Create a secure account for your personal dashboard."
      : mode === "forgot-password"
        ? "We’ll email you a secure password recovery link."
        : "Use a strong password you haven’t used before.";
  const callbackMessage = searchParams.get("message");
  const callbackError = searchParams.get("error");

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-canvas px-4 py-8">
      <div className="pointer-events-none absolute inset-0 terminal-grid opacity-40" />
      <section className="relative w-full max-w-[440px] rounded-xl border border-border bg-card p-6 shadow-2xl sm:p-8">
        <Link href="/" className="mb-8 inline-flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-accent text-[#06130f]"><Activity size={19} strokeWidth={2.6} /></span>
          <span><span className="block text-sm font-bold tracking-[0.14em]">NEXUS</span><span className="block text-[9px] tracking-[0.2em] text-muted">MARKET INTELLIGENCE</span></span>
        </Link>

        <h1 className="text-xl font-semibold tracking-tight text-slate-100">{title}</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">{subtitle}</p>

        {callbackMessage === "verify-email" && <div role="status" className="mt-4 rounded-md border border-accent/20 bg-accent/5 p-3 text-xs text-accent">Account created. Verify your email before signing in.</div>}
        {callbackMessage === "password-updated" && <div role="status" className="mt-4 rounded-md border border-accent/20 bg-accent/5 p-3 text-xs text-accent">Password updated. You can now sign in.</div>}
        {callbackError && <div role="alert" className="mt-4 rounded-md border border-negative/20 bg-negative/5 p-3 text-xs text-negative">{callbackError === "supabase-config" ? "Authentication is not configured. See the setup instructions below." : "We couldn’t complete that authentication link. Try again or request a new email."}</div>}
        {error && <div role="alert" className="mt-4 rounded-md border border-negative/20 bg-negative/5 p-3 text-xs text-negative">{error}</div>}
        {message && <div role="status" className="mt-4 rounded-md border border-accent/20 bg-accent/5 p-3 text-xs text-accent">{message}</div>}
        {!configured && <div className="mt-4"><SupabaseSetup /></div>}

        {mode === "login" && configured && (
          <a href={`/api/auth/google?next=${encodeURIComponent(searchParams.get("next") ?? "/")}`} className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-md border border-border bg-surface text-xs font-medium text-slate-200 hover:bg-[#172131]">
            <GoogleMark /> Continue with Google
          </a>
        )}

        <form onSubmit={submit} className="mt-5 space-y-4">
          {mode === "signup" && <>
            <Field label="Full name"><input className={inputClass} name="fullName" autoComplete="name" required minLength={2} placeholder="Your name" /></Field>
            <Field label="Phone number"><span className="flex h-10 items-center rounded-md border border-border bg-[#0B111B] focus-within:border-accent/60"><span className="border-r border-border px-3 text-xs text-muted">{countryDialCodes[country]}</span><input className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-slate-100 outline-none placeholder:text-slate-600" name="phone" type="tel" autoComplete="tel" required minLength={5} placeholder="98765 43210" /></span></Field>
            <Field label="Country"><select className={inputClass} value={country} onChange={(event) => setCountry(event.target.value)}>{countries.map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></Field>
          </>}
          {mode !== "reset-password" && <Field label="Email address"><input className={inputClass} name="email" type="email" autoComplete="email" required placeholder="you@company.com" /></Field>}
          {mode !== "forgot-password" && <Field label={mode === "reset-password" ? "New password" : "Password"}>
            <span className="relative block"><input className={`${inputClass} pr-10`} name="password" type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "login" ? undefined : 8} placeholder={mode === "login" ? "Enter your password" : "At least 8 characters"} /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)} className="absolute right-2 top-2.5 rounded p-1 text-muted hover:text-slate-200">{showPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button></span>
          </Field>}
          {mode === "signup" && <Field label="Confirm password"><input className={inputClass} name="confirmPassword" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={8} placeholder="Confirm your password" /></Field>}
          {mode === "login" && <div className="flex items-center justify-between">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="accent-accent" /> Remember me</label>
            <Link href="/forgot-password" className="text-xs text-accent hover:underline">Forgot password?</Link>
          </div>}
          <button type="submit" disabled={!configured || busy} className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-accent text-xs font-semibold text-[#06130f] transition-colors hover:bg-[#22e0b7] disabled:cursor-not-allowed disabled:opacity-40">
            {busy ? <LoaderCircle size={15} className="animate-spin" /> : mode === "login" ? <LockKeyhole size={14} /> : null}
            {mode === "login" ? "Sign in" : mode === "signup" ? "Create account" : mode === "forgot-password" ? "Send recovery link" : "Update password"}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[10px] text-muted"><ShieldCheck size={12} className="text-accent" /> Secured by Supabase Auth · passwords are never stored by NEXUS</div>
        <div className="mt-6 border-t border-border pt-5 text-center text-xs text-muted">
          {mode === "login" && <>New to NEXUS? <Link href="/signup" className="font-medium text-accent hover:underline">Create an account</Link></>}
          {mode === "signup" && <>Already registered? <Link href="/login" className="font-medium text-accent hover:underline">Sign in</Link></>}
          {mode === "forgot-password" && <Link href="/login" className="inline-flex items-center gap-1 text-accent hover:underline"><ArrowLeft size={12} /> Back to sign in</Link>}
          {mode === "reset-password" && <>Need a new link? <Link href="/forgot-password" className="font-medium text-accent hover:underline">Request password recovery</Link></>}
        </div>
      </section>
    </main>
  );
}

function GoogleMark() {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94a11.07 11.07 0 0 1-4.8 7.25l7.73 5.99c4.51-4.17 7.11-10.31 7.11-17.71Z" /><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-5.99c-2.14 1.44-4.88 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" /></svg>;
}
