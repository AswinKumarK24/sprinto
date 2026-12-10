import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { canDeleteIssue, canEditIssue } from "@/lib/permissions";
import { getIssueDetail } from "@/lib/queries/issues";
import { getProjectContext } from "@/lib/queries/projects";
import { getProjectSprints } from "@/lib/queries/sprints";
import { IssueDetailEditor } from "@/components/features/issues/issue-detail-editor";

interface IssueDetailPageProps {
  params: Promise<{ projectId: string; issueId: string }>;
}

export default async function IssueDetailPage({
  params,
}: IssueDetailPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { projectId, issueId } = await params;

  const [context, issue, sprints] = await Promise.all([
    getProjectContext(projectId, user.id),
    getIssueDetail(issueId, user.id),
    getProjectSprints(projectId, user.id),
  ]);

  if (!context || !issue || issue.projectId !== projectId) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <Link
        href={`/projects/${projectId}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {context.project.name}
      </Link>

      <IssueDetailEditor
        issue={issue}
        columns={context.columns}
        itemTypes={context.itemTypes}
        sprints={sprints}
        members={context.members}
        canEdit={canEditIssue(context.project.role)}
        canDelete={canDeleteIssue(
          context.project.role,
          issue.reporter.id,
          user.id
        )}
      />
    </div>
  );
}
