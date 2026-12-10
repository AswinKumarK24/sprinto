import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { JoinLinkCard } from "@/components/features/projects/join-link-card";
import { SprintoLogo } from "@/components/ui/sprinto-logo";

interface JoinPageProps {
  params: Promise<{ inviteCode: string }>;
}

export default async function JoinByLinkPage({ params }: JoinPageProps) {
  const { inviteCode } = await params;
  const normalizedCode = decodeURIComponent(inviteCode).trim().toUpperCase();

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/join/${normalizedCode}`)}`);
  }

  const project = await db.project.findUnique({
    where: { inviteCode: normalizedCode },
    select: {
      id: true,
      name: true,
      key: true,
      description: true,
      inviteCode: true,
      _count: { select: { members: true } },
      members: {
        where: { userId: user.id },
        select: { id: true },
        take: 1,
      },
    },
  });

  if (!project) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-transparent px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-stone-200/80 bg-white/85 p-8 text-center shadow-2xl shadow-black/20 backdrop-blur-2xl dark:border-stone-800/80 dark:bg-[#141210]/85">
          <div className="flex justify-center">
            <SprintoLogo size="lg" />
          </div>
          <div className="mx-auto mt-5 flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-500">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-stone-900 dark:text-[#FAFAF9]">
            Invalid or Expired Invite Link
          </h1>
          <p className="mt-1.5 text-sm text-stone-500 dark:text-[#A8A29E]">
            This invite link is no longer valid. Ask your project Admin for a
            new invite link or code.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex h-9 items-center justify-center rounded-md bg-amber-600 px-4 text-sm font-medium text-white transition-colors hover:bg-amber-700"
          >
            Back to Projects
          </Link>
        </div>
      </main>
    );
  }

  if (project.members.length > 0) {
    redirect(`/projects/${project.id}`);
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-transparent px-4 py-12">
      <JoinLinkCard
        project={{
          id: project.id,
          name: project.name,
          key: project.key,
          description: project.description,
          inviteCode: project.inviteCode,
          memberCount: project._count.members,
        }}
      />
    </main>
  );
}
