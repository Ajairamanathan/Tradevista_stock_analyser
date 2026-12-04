import { Suspense } from "react";
import { AuthPage } from "@/components/auth-page";

export default function ForgotPasswordPage() {
  return <Suspense fallback={<div className="min-h-screen bg-canvas" />}><AuthPage mode="forgot-password" /></Suspense>;
}
