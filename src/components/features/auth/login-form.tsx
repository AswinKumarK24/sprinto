"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Sparkles } from "lucide-react";
import {
  loginAsDemoUser,
  registerUser,
  signInWithCredentials,
  signInWithOAuth,
} from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SprintoLogo } from "@/components/ui/sprinto-logo";

type AuthMode = "signin" | "signup";

interface LoginFormProps {
  resetSuccess?: boolean;
  callbackUrl?: string;
  initialMode?: AuthMode;
  authError?: string;
  hasGoogle?: boolean;
  hasGithub?: boolean;
}

function formatAuthError(code?: string): string | null {
  if (!code) return null;
  if (code === "CredentialsSignin") {
    return "Invalid email or password.";
  }
  if (code === "OAuthAccountNotLinked") {
    return "An account with this email already exists—sign in with your original method.";
  }
  return "Unable to sign in. Please try again.";
}

export function LoginForm({
  resetSuccess = false,
  callbackUrl = "/",
  initialMode = "signin",
  authError,
  hasGoogle = false,
  hasGithub = false,
}: LoginFormProps) {
  const [mode, setMode] = React.useState<AuthMode>(initialMode);
  const [isPending, startTransition] = React.useTransition();
  const [isDemoPending, startDemoTransition] = React.useTransition();
  const [oauthPending, setOauthPending] = React.useState<
    "google" | "github" | null
  >(null);
  const [showPassword, setShowPassword] = React.useState(false);
  const [rememberMe, setRememberMe] = React.useState(true);

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(() =>
    formatAuthError(authError)
  );
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[]>
  >({});

  const toggleMode = () => {
    setMode((prev) => (prev === "signin" ? "signup" : "signin"));
    setError(null);
    setFieldErrors({});
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const formData = new FormData(e.currentTarget);
    const submittedName = String(formData.get("name") ?? name).trim();
    const submittedEmail = String(formData.get("email") ?? email)
      .trim()
      .toLowerCase();
    const submittedPassword = String(formData.get("password") ?? password);

    startTransition(async () => {
      if (mode === "signin") {
        const result = await signInWithCredentials({
          email: submittedEmail,
          password: submittedPassword,
          callbackUrl,
        });
        if (result && !result.success) {
          setError(result.error);
          if (result.fieldErrors) setFieldErrors(result.fieldErrors);
        }
      } else {
        const result = await registerUser({
          name: submittedName,
          email: submittedEmail,
          password: submittedPassword,
          callbackUrl,
        });
        if (result && !result.success) {
          setError(result.error);
          if (result.fieldErrors) setFieldErrors(result.fieldErrors);
        }
      }
    });
  };

  return (
    <div className="rounded-2xl border border-stone-200/80 bg-white/90 p-8 shadow-2xl shadow-black/10 backdrop-blur-xl dark:border-stone-800/80 dark:bg-[#141210]/85 dark:shadow-black/60">
      {/* Header */}
      <div className="mb-7 space-y-2 text-center">
        <div className="flex justify-center">
          <Link
            href="/"
            aria-label="Sprinto home"
            className="rounded-xl transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <SprintoLogo className="h-10 w-10 rounded-xl" />
          </Link>
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
          {mode === "signin" ? "Sign in to Sprinto" : "Create your Sprinto account"}
        </h1>
      </div>

      {/* Reset Success Banner */}
      {resetSuccess && mode === "signin" && !error && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/90 px-3.5 py-2.5 text-sm text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Your password has been reset. Sign in with your new password.</span>
        </div>
      )}

      {/* Inline Error Banner */}
      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* OAuth Providers */}
      {(hasGoogle || hasGithub) && (
        <div className="mb-5 space-y-2.5">
          {hasGoogle && (
            <button
              type="button"
              disabled={isPending || isDemoPending || oauthPending !== null}
              onClick={() => {
                setError(null);
                setOauthPending("google");
                startTransition(async () => {
                  await signInWithOAuth("google", callbackUrl);
                });
              }}
              className="flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-stone-200 bg-white px-4 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-50 disabled:opacity-50 dark:border-stone-800 dark:bg-[#1A1715] dark:text-stone-100 dark:hover:bg-[#221E1B]"
            >
              {oauthPending === "google" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-2H12z"
                  />
                </svg>
              )}
              Continue with Google
            </button>
          )}
          {hasGithub && (
            <button
              type="button"
              disabled={isPending || isDemoPending || oauthPending !== null}
              onClick={() => {
                setError(null);
                setOauthPending("github");
                startTransition(async () => {
                  await signInWithOAuth("github", callbackUrl);
                });
              }}
              className="flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-stone-200 bg-white px-4 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-50 disabled:opacity-50 dark:border-stone-800 dark:bg-[#1A1715] dark:text-stone-100 dark:hover:bg-[#221E1B]"
            >
              {oauthPending === "github" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <svg
                  className="h-4 w-4 fill-current"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.05 1.53 1.05.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.36-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.38 9.38 0 0 1 12 6.84c.85 0 1.71.12 2.51.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.81-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.24 10.24 0 0 0 22 12.23C22 6.58 17.52 2 12 2z" />
                </svg>
              )}
              Continue with GitHub
            </button>
          )}
          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-stone-200 dark:border-stone-800/80" />
            <span className="mx-3 shrink-0 text-[11px] uppercase tracking-wider text-stone-400 dark:text-stone-500">
              or continue with email
            </span>
            <div className="flex-grow border-t border-stone-200 dark:border-stone-800/80" />
          </div>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
        {mode === "signup" && (
          <div className="space-y-1.5">
            <label
              htmlFor="name"
              className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
            >
              Full name
            </label>
            <Input
              id="name"
              name="name"
              type="text"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isPending}
              required
              autoComplete="off"
              className="h-10 dark:border-white/10 dark:bg-white/[0.03]"
            />
            {fieldErrors.name && (
              <p className="text-xs text-red-600 dark:text-red-400">
                {fieldErrors.name[0]}
              </p>
            )}
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
          >
            Work email
          </label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isPending}
            required
            autoComplete="off"
            className="h-10 dark:border-white/10 dark:bg-white/[0.03]"
          />
          {fieldErrors.email && (
            <p className="text-xs text-red-600 dark:text-red-400">
              {fieldErrors.email[0]}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="password"
              className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
            >
              Password
            </label>
            {mode === "signin" && (
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-amber-400 hover:text-amber-300"
              >
                Forgot password?
              </Link>
            )}
          </div>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isPending}
              required
              autoComplete="off"
              className="h-10 pr-10 dark:border-white/10 dark:bg-white/[0.03]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-2.5 rounded p-0.5 text-slate-400 transition-colors hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {fieldErrors.password && (
            <p className="text-xs text-red-600 dark:text-red-400">
              {fieldErrors.password[0]}
            </p>
          )}
        </div>

        {mode === "signin" && (
          <div className="flex items-center gap-2 pt-0.5">
            <input
              id="remember-me"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-stone-300 text-amber-600 focus:ring-amber-500 dark:border-stone-700 dark:bg-stone-900"
            />
            <label
              htmlFor="remember-me"
              className="text-xs text-slate-600 dark:text-zinc-400"
            >
              Remember me on this device
            </label>
          </div>
        )}

        <Button
          type="submit"
          className="mt-2 h-10 w-full font-medium"
          disabled={isPending || isDemoPending || oauthPending !== null}
        >
          {isPending && !oauthPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {mode === "signin" ? "Signing in..." : "Creating account..."}
            </>
          ) : mode === "signin" ? (
            "Sign in"
          ) : (
            "Create account"
          )}
        </Button>
      </form>

      {/* 1-Click Demo Workspace */}
      <div className="mt-3">
        <button
          type="button"
          disabled={isPending || isDemoPending || oauthPending !== null}
          onClick={() => {
            setError(null);
            startDemoTransition(async () => {
              const res = await loginAsDemoUser(callbackUrl);
              if (res && !res.success) {
                setError(res.error);
              }
            });
          }}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 text-sm font-medium text-amber-700 transition-colors hover:border-amber-500/50 hover:bg-amber-500/15 disabled:opacity-50 dark:text-amber-300"
        >
          {isDemoPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Preparing demo workspace...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Continue with Demo Account
            </>
          )}
        </button>
      </div>

      {/* Mode Switch Footer */}
      <div className="mt-6 border-t border-stone-200/80 pt-5 text-center text-xs text-stone-500 dark:border-stone-800/80 dark:text-[#A8A29E]">
        {mode === "signin" ? (
          <>
            Don&apos;t have an account?{" "}
            <button
              type="button"
              onClick={toggleMode}
              className="font-medium text-amber-600 underline-offset-4 hover:underline dark:text-amber-400"
            >
              Create an account
            </button>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <button
              type="button"
              onClick={toggleMode}
              className="font-medium text-amber-600 underline-offset-4 hover:underline dark:text-amber-400"
            >
              Sign in
            </button>
          </>
        )}
      </div>
    </div>
  );
}
