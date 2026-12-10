import Link from "next/link";
import { FileQuestion } from "lucide-react";

export default function ProjectResourceNotFound() {
  return (
    <div className="mx-auto my-12 flex max-w-md flex-col items-center rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <FileQuestion className="h-5 w-5" />
      </div>
      <h2 className="mt-4 text-lg font-semibold text-stone-900 dark:text-[#FAFAF9]">
        Project or Task Not Found
      </h2>
      <p className="mt-1.5 text-sm text-stone-500 dark:text-[#A8A29E]">
        This project, phase, or task could not be found—or you may not have permission to view it.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex h-9 items-center justify-center rounded-md bg-amber-600 px-4 text-sm font-medium text-white hover:bg-amber-700"
      >
        Back to Projects
      </Link>
    </div>
  );
}
