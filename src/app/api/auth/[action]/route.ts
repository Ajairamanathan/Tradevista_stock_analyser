import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { safeInternalPath } from "@/lib/supabase/redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type AuthAction = "login" | "signup" | "forgot-password" | "reset-password" | "logout";

function isAuthAction(value: string): value is AuthAction {
  return ["login", "signup", "forgot-password", "reset-password", "logout"].includes(value);
}

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: NextRequest, context: { params: { action: string } }) {
  if (context.params.action === "google") {
    if (!isSupabaseConfigured()) {
      return NextResponse.redirect(new URL("/login?error=supabase-config", request.url));
    }
    const supabase = await createSupabaseServerClient();
    const nextPath = safeInternalPath(request.nextUrl.searchParams.get("next"));
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${request.nextUrl.origin}/auth/callback?next=${encodeURIComponent(nextPath)}` },
    });
    if (error || !data.url) {
      console.error("Supabase Google OAuth initialization failed.", error?.message);
      return NextResponse.redirect(new URL("/login?error=oauth", request.url));
    }
    return NextResponse.redirect(data.url);
  }
  return jsonError("Unsupported authentication action.", 404);
}

export async function POST(request: NextRequest, context: { params: { action: string } }) {
  if (!isSupabaseConfigured()) return jsonError("Supabase authentication is not configured.", 503);
  if (!isAuthAction(context.params.action)) return jsonError("Unsupported authentication action.", 404);

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return jsonError("Invalid request body.");
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonError("Invalid request body.");
  }

  const action = context.params.action;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (action !== "logout" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonError("Enter a valid email address.");
  const supabase = await createSupabaseServerClient(action === "login" ? body.rememberMe !== false : true);

  if (action === "login") {
    if (typeof body.password !== "string" || !body.password) return jsonError("Enter your password.");
    const { error } = await supabase.auth.signInWithPassword({ email, password: body.password });
    if (error) {
      console.error("Supabase sign-in failed.", error.message);
      return jsonError("Email or password is incorrect.", 401);
    }
    return NextResponse.json({ ok: true, redirectTo: safeInternalPath(typeof body.next === "string" ? body.next : null) });
  }

  if (action === "signup") {
    const { password, fullName, phone, country } = body;
    if (typeof password !== "string" || password.length < 8) return jsonError("Password must contain at least 8 characters.");
    if (typeof fullName !== "string" || fullName.trim().length < 2) return jsonError("Enter your full name.");
    if (typeof phone !== "string" || phone.trim().length < 5) return jsonError("Enter a phone number with country code.");
    if (typeof country !== "string" || country.length !== 2) return jsonError("Select your country.");
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${request.nextUrl.origin}/auth/callback`,
        data: { full_name: fullName.trim(), phone: phone.trim(), country: country.toUpperCase() },
      },
    });
    if (error) {
      console.error("Supabase sign-up failed.", error.message);
      return jsonError(error.message);
    }
    return NextResponse.json({
      ok: true,
      requiresEmailVerification: !data.session,
      message: data.session ? "Account created." : "Check your email to verify your account.",
    });
  }

  if (action === "forgot-password") {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${request.nextUrl.origin}/auth/callback?next=/reset-password`,
    });
    if (error) {
      console.error("Supabase password recovery request failed.", error.message);
      return jsonError("Unable to send a password recovery email. Check your Supabase email configuration.");
    }
    return NextResponse.json({ ok: true, message: "If the account exists, a password recovery email has been sent." });
  }

  if (action === "reset-password") {
    if (typeof body.password !== "string" || body.password.length < 8) return jsonError("Password must contain at least 8 characters.");
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) return jsonError("Your recovery link is invalid or has expired. Request a new one.", 401);
    const { error } = await supabase.auth.updateUser({ password: body.password });
    if (error) {
      console.error("Supabase password update failed.", error.message);
      return jsonError("Unable to update your password. Request a new recovery link.");
    }
    return NextResponse.json({ ok: true, message: "Password updated." });
  }

  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error("Supabase sign-out failed.", error.message);
    return jsonError("Unable to sign out. Try again.", 500);
  }
  return NextResponse.json({ ok: true });
}
