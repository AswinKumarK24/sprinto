import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getUserProjectsDirectory } from "@/lib/queries/projects";
import { ProjectDirectory } from "@/components/features/projects/project-directory";

export default async function DashboardHomePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const projects = await getUserProjectsDirectory(user.id);

  return <ProjectDirectory projects={projects} currentUserId={user.id} />;
}
