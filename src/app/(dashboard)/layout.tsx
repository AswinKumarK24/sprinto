import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getUserNotifications } from "@/lib/queries/notifications";
import { getUserProjects } from "@/lib/queries/projects";
import { AppSidebar } from "@/components/features/layout/app-sidebar";
import { TopHeader } from "@/components/features/layout/top-header";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [projects, notificationData] = await Promise.all([
    getUserProjects(user.id),
    getUserNotifications(user.id),
  ]);

  return (
    <div className="relative flex min-h-screen overflow-x-hidden bg-transparent">
      <AppSidebar user={user} projects={projects} />

      <div className="flex min-w-0 flex-1 flex-col bg-transparent">
        <TopHeader
          user={user}
          projects={projects}
          notifications={notificationData.items}
        />

        <main className="flex-1 bg-transparent p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
