import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "@/components/features/auth/login-form";

export const metadata: Metadata = {
  description: "Sign in or create your Sprinto account.",
};

function sanitizeCallbackUrl(raw?: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/";
  }
  return raw;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    reset?: string;
    callbackUrl?: string;
    error?: string;
  }>;
}) {
  const { reset, callbackUrl, error } = await searchParams;
  const safeCallbackUrl = sanitizeCallbackUrl(callbackUrl);

  const user = await getCurrentUser();
  if (user) {
    redirect(safeCallbackUrl);
  }

  const hasGoogle = Boolean(
    process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
  );
  const hasGithub = Boolean(
    process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET
  );

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-transparent px-4 py-12">
      <div className="relative z-10 w-full max-w-[420px]">
        <LoginForm
          resetSuccess={reset === "success"}
          callbackUrl={safeCallbackUrl}
          authError={error}
          hasGoogle={hasGoogle}
          hasGithub={hasGithub}
        />
      </div>
    </main>
  );
}
