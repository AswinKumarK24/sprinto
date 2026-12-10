import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "@/components/features/auth/login-form";

export const metadata: Metadata = {
  description: "Create your Sprinto account.",
};

function sanitizeCallbackUrl(raw?: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/";
  }
  return raw;
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  const safeCallbackUrl = sanitizeCallbackUrl(callbackUrl);

  const user = await getCurrentUser();
  if (user) {
    redirect(safeCallbackUrl);
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-transparent px-4 py-12">
      <div className="relative z-10 w-full max-w-[420px]">
        <LoginForm initialMode="signup" callbackUrl={safeCallbackUrl} />
      </div>
    </main>
  );
}
