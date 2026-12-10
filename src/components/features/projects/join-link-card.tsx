"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { joinProject } from "@/actions/project";
import { Button } from "@/components/ui/button";
import { ProjectMonogram } from "@/components/ui/custom-icons";
import { SprintoLogo } from "@/components/ui/sprinto-logo";

interface JoinLinkCardProps {
  project: {
    id: string;
    name: string;
    key: string;
    description: string | null;
    inviteCode: string;
    memberCount: number;
  };
}

export function JoinLinkCard({ project }: JoinLinkCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  const handleJoin = () => {
    setError(null);
    startTransition(async () => {
      const result = await joinProject({ code: project.inviteCode });
      if (!result.success) {
        setError(result.error);
        return;
      }

      toast.success(`Joined ${result.data.projectName}`);
      router.push(`/projects/${result.data.projectId}`);
      router.refresh();
    });
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-stone-200/80 bg-white/85 p-8 text-center shadow-2xl shadow-black/20 backdrop-blur-2xl dark:border-stone-800/80 dark:bg-[#141210]/85 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
      <div className="flex justify-center">
        <SprintoLogo size="lg" />
      </div>

      <p className="mt-4 text-xs font-medium uppercase tracking-wider text-amber-600 dark:text-amber-400">
        Project Invitation
      </p>
      <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-stone-900 dark:text-[#FAFAF9]">
        {project.name}
      </h1>

      <div className="mt-3 flex items-center justify-center gap-2.5">
        <ProjectMonogram projectKey={project.key} />
        <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-100/80 px-2.5 py-0.5 text-xs tabular-nums text-stone-600 dark:border-stone-800 dark:bg-stone-900/80 dark:text-[#A8A29E]">
          <Users className="h-3 w-3" />
          {project.memberCount}{" "}
          {project.memberCount === 1 ? "member" : "members"}
        </span>
      </div>

      {project.description && (
        <p className="mt-3 text-sm text-stone-500 dark:text-[#A8A29E]">
          {project.description}
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
        >
          {error}
        </div>
      )}

      <div className="mt-6 flex flex-col gap-2.5">
        <Button
          type="button"
          onClick={handleJoin}
          disabled={isPending}
          className="h-10 w-full font-medium"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Joining...
            </>
          ) : (
            <>
              <UserPlus className="h-4 w-4" />
              Join Project
            </>
          )}
        </Button>

        <Link
          href="/"
          className="text-xs font-medium text-stone-500 transition-colors hover:text-stone-900 dark:text-[#A8A29E] dark:hover:text-[#FAFAF9]"
        >
          Back to Projects
        </Link>
      </div>
    </div>
  );
}
