"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { registerUser, signInWithCredentials } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SprintoLogo } from "@/components/ui/sprinto-logo";

type AuthMode = "signin" | "signup";

interface LoginFormProps {
  resetSuccess?: boolean;
  callbackUrl?: string;
  initialMode?: AuthMode;
}

export function LoginForm({
  resetSuccess = false,
  callbackUrl = "/",
  initialMode = "signin",
}: LoginFormProps) {
  const [mode, setMode] = React.useState<AuthMode>(initialMode);
  const [isPending, startTransition] = React.useTransition();
  const [showPassword, setShowPassword] = React.useState(false);
  const [rememberMe, setRememberMe] = React.useState(true);

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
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

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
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
              autoComplete="name"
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
            autoComplete="email"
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
              autoComplete={
                mode === "signin" ? "current-password" : "new-password"
              }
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
          disabled={isPending}
        >
          {isPending ? (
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
