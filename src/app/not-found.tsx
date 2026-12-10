import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { SprintoLogo } from "@/components/ui/sprinto-logo";

export default function RootNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 dark:bg-[#09090b]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-white/10 dark:bg-zinc-950">
        <div className="mb-5 flex justify-center">
          <Link href="/" aria-label="Go to Sprinto home">
            <SprintoLogo className="h-10 w-10 rounded-xl" />
          </Link>
        </div>
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-zinc-900 dark:text-zinc-300">
          <FileQuestion className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-xl font-semibold text-slate-900 dark:text-zinc-100">
          404 — Page not found
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">
          The page you are looking for doesn&apos;t exist or has been moved.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-9 items-center justify-center rounded-md bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700"
        >
          Back to Sprinto
        </Link>
      </div>
    </main>
  );
}
