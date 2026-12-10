"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CheckCircle2, ExternalLink, Loader2 } from "lucide-react";
import { requestPasswordReset } from "@/actions/auth-reset";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SprintoLogo } from "@/components/ui/sprinto-logo";

export function ForgotPasswordForm() {
  const [email, setEmail] = React.useState("");
  const [isPending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = React.useState<string | null>(
    null
  );
  const [devResetUrl, setDevResetUrl] = React.useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await requestPasswordReset({ email });
      if (!result.success) {
        setError(result.error);
        return;
      }

      setSubmittedMessage(result.data.message);
      setDevResetUrl(result.data.devResetUrl ?? null);
    });
  };

  return (
    <div className="rounded-2xl border border-stone-200/80 bg-white/90 p-8 shadow-2xl shadow-black/10 backdrop-blur-xl dark:border-stone-800/80 dark:bg-[#141210]/85 dark:shadow-black/60">
      <div className="mb-6 space-y-2 text-center">
        <div className="flex justify-center">
          <Link
            href="/login"
            aria-label="Back to sign in"
            className="rounded-xl transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <SprintoLogo className="h-10 w-10 rounded-xl" />
          </Link>
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-stone-900 dark:text-[#FAFAF9]">
          Reset your password
        </h1>
        <p className="text-xs text-stone-500 dark:text-[#A8A29E]">
          Enter your account email to receive a password reset link.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {submittedMessage ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/90 px-3.5 py-3 text-sm text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{submittedMessage}</span>
          </div>

          {devResetUrl && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs">
              <p className="font-medium text-amber-800 dark:text-amber-300">
                Local Development Mode
              </p>
              <p className="mt-1 text-stone-600 dark:text-[#A8A29E]">
                No email provider is configured. Use the direct link below:
              </p>
              <Link
                href={devResetUrl}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-md bg-amber-600 px-3 py-1.5 font-medium text-white transition-colors hover:bg-amber-700"
              >
                Open Reset Link (Local Dev)
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="reset-email"
              className="block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Email
            </label>
            <Input
              id="reset-email"
              type="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isPending}
              required
              autoFocus
              autoComplete="email"
              className="h-10"
            />
          </div>

          <Button
            type="submit"
            className="h-10 w-full font-medium"
            disabled={isPending}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending link...
              </>
            ) : (
              "Send Reset Link"
            )}
          </Button>
        </form>
      )}

      <div className="mt-6 border-t border-stone-200/80 pt-5 text-center text-xs dark:border-stone-800/80">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 font-medium text-amber-500 hover:text-amber-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to sign in
        </Link>
      </div>
    </div>
  );
}
