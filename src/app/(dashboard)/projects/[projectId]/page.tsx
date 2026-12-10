import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { canCreateIssue, canEditIssue } from "@/lib/permissions";
import { getProjectIssues, parseIssueFilters } from "@/lib/queries/issues";
import { getProjectContext } from "@/lib/queries/projects";
import { getProjectSprints } from "@/lib/queries/sprints";
import { RoleBadge } from "@/components/ui/custom-icons";
import { IssueWorkspace } from "@/components/features/board/issue-workspace";
import { FilterBar } from "@/components/features/filters/filter-bar";
import { CreateIssueDialog } from "@/components/features/issues/create-issue-dialog";
import { EditProjectDialog } from "@/components/features/projects/edit-project-dialog";
import { ProjectMembersDialog } from "@/components/features/projects/project-members-dialog";

interface ProjectPageProps {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ProjectIssuesPage({
  params,
  searchParams,
}: ProjectPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [{ projectId }, rawSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);

  const context = await getProjectContext(projectId, user.id);
  if (!context) {
    notFound();
  }

  const filters = parseIssueFilters(rawSearchParams);

  const [sprints, issuePage] = await Promise.all([
    getProjectSprints(projectId, user.id),
    getProjectIssues(projectId, user.id, filters),
  ]);

  const activeSprint = sprints.find((s) => s.status === "ACTIVE");
  const doneCount = issuePage.items.filter((i) => i.column.isCompleted).length;
  const completionPct =
    issuePage.items.length > 0
      ? Math.round((doneCount / issuePage.items.length) * 100)
      : 0;

  const hasActiveFilters = Boolean(
    filters.q ||
      filters.columnId ||
      filters.priority ||
      filters.typeId ||
      filters.sprintId ||
      filters.assigneeId
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-stone-900 dark:text-[#FAFAF9]">
              {context.project.name}
            </h1>
            <RoleBadge role={context.project.role} viewOnlyLabel />
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-stone-500 dark:text-[#A8A29E]">
            {context.project.description && (
              <span className="truncate">{context.project.description}</span>
            )}
            {context.project.description && (
              <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">
                ·
              </span>
            )}
            <span className="text-xs font-medium tabular-nums text-stone-600 dark:text-[#A8A29E]">
              {activeSprint ? activeSprint.name : "No active phase"} ·{" "}
              {completionPct}% done
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ProjectMembersDialog
            project={context.project}
            members={context.members}
            currentUserId={user.id}
          />
          <EditProjectDialog
            project={context.project}
            columns={context.columns}
            itemTypes={context.itemTypes}
          />
          <CreateIssueDialog
            projectId={projectId}
            columns={context.columns}
            itemTypes={context.itemTypes}
            sprints={sprints}
            members={context.members}
            canCreate={canCreateIssue(context.project.role)}
          />
        </div>
      </div>

      <FilterBar
        filters={filters}
        columns={context.columns}
        itemTypes={context.itemTypes}
        sprints={sprints}
        members={context.members}
      />

      <IssueWorkspace
        projectId={projectId}
        columns={context.columns}
        itemTypes={context.itemTypes}
        sprints={sprints}
        members={context.members}
        issues={issuePage.items}
        total={issuePage.total}
        page={issuePage.page}
        pageSize={issuePage.pageSize}
        totalPages={issuePage.totalPages}
        view={filters.view}
        hasActiveFilters={hasActiveFilters}
        canEdit={canEditIssue(context.project.role)}
        canCreate={canCreateIssue(context.project.role)}
        userRole={context.project.role}
        currentUserId={user.id}
      />
    </div>
  );
}
