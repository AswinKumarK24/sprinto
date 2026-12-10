import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { canManageSprints } from "@/lib/permissions";
import { getProjectContext } from "@/lib/queries/projects";
import { getProjectSprints } from "@/lib/queries/sprints";
import { SprintManager } from "@/components/features/sprints/sprint-manager";

interface SprintsPageProps {
  params: Promise<{ projectId: string }>;
}

export default async function SprintsPage({ params }: SprintsPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { projectId } = await params;
  const context = await getProjectContext(projectId, user.id);
  if (!context) {
    notFound();
  }

  const sprints = await getProjectSprints(projectId, user.id);

  return (
    <SprintManager
      projectId={projectId}
      sprints={sprints}
      canManage={canManageSprints(context.project.role)}
    />
  );
}
