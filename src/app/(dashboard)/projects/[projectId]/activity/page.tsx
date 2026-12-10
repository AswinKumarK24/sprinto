import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { canEditIssue } from "@/lib/permissions";
import { getProjectActivity } from "@/lib/queries/activity";
import { getProjectContext } from "@/lib/queries/projects";
import { getProjectSprints } from "@/lib/queries/sprints";
import { ActivityFeed } from "@/components/features/activity/activity-feed";

interface ActivityPageProps {
  params: Promise<{ projectId: string }>;
}

export default async function ActivityPage({ params }: ActivityPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { projectId } = await params;
  const context = await getProjectContext(projectId, user.id);
  if (!context) {
    notFound();
  }

  const [logs, sprints] = await Promise.all([
    getProjectActivity(projectId, user.id, 50),
    getProjectSprints(projectId, user.id),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-stone-900 dark:text-[#FAFAF9]">
          Team Activity
        </h1>
        <p className="text-sm text-stone-500 dark:text-[#A8A29E]">
          {context.project.name}
        </p>
      </div>

      <ActivityFeed
        logs={logs}
        columns={context.columns}
        itemTypes={context.itemTypes}
        sprints={sprints}
        members={context.members}
        canEdit={canEditIssue(context.project.role)}
        userRole={context.project.role}
      />
    </div>
  );
}
