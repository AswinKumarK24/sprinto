"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CircleDot,
  Copy,
  ExternalLink,
  FolderPlus,
  Layers,
  Link2,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { deleteProject } from "@/actions/project";
import { Button } from "@/components/ui/button";
import { ProjectMonogram, RoleBadge } from "@/components/ui/custom-icons";
import { Dialog } from "@/components/ui/dialog";
import { UserAvatar } from "@/components/ui/user-avatar";
import { CreateProjectDialog } from "@/components/features/projects/create-project-dialog";
import { EditProjectDialog } from "@/components/features/projects/edit-project-dialog";
import { JoinProjectDialog } from "@/components/features/projects/join-project-dialog";
import { ProjectMembersDialog } from "@/components/features/projects/project-members-dialog";
import { ROLE_META } from "@/lib/utils";
import type { ProjectCardSummary, ProjectSummary } from "@/types";

interface ProjectDirectoryProps {
  projects: ProjectCardSummary[];
  currentUserId: string;
}

export function ProjectDirectory({
  projects,
  currentUserId,
}: ProjectDirectoryProps) {
  const router = useRouter();
  const [editingProject, setEditingProject] =
    React.useState<ProjectSummary | null>(null);
  const [membersProject, setMembersProject] =
    React.useState<ProjectCardSummary | null>(null);
  const [deletingProject, setDeletingProject] =
    React.useState<ProjectSummary | null>(null);
  const [isDeleting, startDeleteTransition] = React.useTransition();
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!openMenuId) return;
    const handleClick = () => setOpenMenuId(null);
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [openMenuId]);

  const handleCopyInviteCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Copied invite code!");
    } catch {
      toast.error("Could not copy invite code");
    }
  };

  const handleCopyJoinLink = async (code: string) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/join/${code}`);
      toast.success("Join link copied!");
    } catch {
      toast.error("Could not copy join link");
    }
  };

  const handleConfirmDelete = () => {
    if (!deletingProject) return;
    startDeleteTransition(async () => {
      const result = await deleteProject(deletingProject.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(`Deleted ${deletingProject.name}`);
      setDeletingProject(null);
      router.refresh();
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-stone-900 dark:text-[#FAFAF9]">
            Projects
          </h1>
          {projects.length > 0 && (
            <p className="text-sm text-stone-500 dark:text-[#A8A29E]">
              {projects.length} {projects.length === 1 ? "project" : "projects"}
            </p>
          )}
        </div>

        {projects.length > 0 && (
          <div className="flex items-center gap-2.5">
            <JoinProjectDialog />
            <CreateProjectDialog />
          </div>
        )}
      </div>

      {/* Empty State */}
      {projects.length === 0 ? (
        <div className="mx-auto mt-12 max-w-md rounded-2xl border border-stone-200/80 bg-white/80 p-8 text-center shadow-[0_0_50px_-15px_rgba(245,158,11,0.2)] backdrop-blur-xl dark:border-stone-800/80 dark:bg-[#141210]/75">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <FolderPlus className="h-5 w-5" />
          </div>
          <h2 className="text-base font-semibold text-stone-900 dark:text-[#FAFAF9]">
            No projects yet
          </h2>
          <p className="mt-1.5 text-sm text-stone-500 dark:text-[#A8A29E]">
            Create a project or enter an invite code to collaborate with your
            team.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <JoinProjectDialog />
            <CreateProjectDialog />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => {
            const visibleMembers = project.members.slice(0, 4);
            const extraCount = project.members.length - visibleMembers.length;
            const totalIssues =
              project.openIssueCount + project.completedIssueCount;
            const completionPct =
              totalIssues > 0
                ? Math.round((project.completedIssueCount / totalIssues) * 100)
                : 0;

            return (
              <div
                key={project.id}
                role="link"
                tabIndex={0}
                onClick={() => router.push(`/projects/${project.id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(`/projects/${project.id}`);
                  }
                }}
                className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-xl border border-stone-200/80 bg-white/80 p-5 backdrop-blur-xl transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-amber-500/40 hover:bg-stone-50/90 hover:shadow-[0_12px_32px_-12px_rgba(245,158,11,0.18)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:border-stone-800/80 dark:bg-[#141210]/80 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] dark:hover:border-amber-500/40 dark:hover:bg-[#181512]/90"
              >
                {/* Subtle top-edge light sheen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/30 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                />

                <div>
                  {/* Top Row: Code + Role + Action Menu */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ProjectMonogram projectKey={project.key} />
                      <RoleBadge role={project.role} viewOnlyLabel />
                    </div>

                    <div
                      className="relative"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuId((prev) =>
                            prev === project.id ? null : project.id
                          );
                        }}
                        aria-label={`Actions for ${project.name}`}
                        className="rounded-md p-1 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:hover:bg-stone-900 dark:hover:text-stone-200"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>

                      {openMenuId === project.id && (
                        <div className="absolute right-0 z-20 mt-1 w-44 rounded-lg border border-stone-200 bg-white/95 p-1 shadow-xl backdrop-blur-2xl dark:border-stone-800 dark:bg-[#161311]/95">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              router.push(`/projects/${project.id}`);
                            }}
                            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-900"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Open Workspace
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              handleCopyInviteCode(project.inviteCode);
                            }}
                            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-900"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            Copy Invite Code
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              handleCopyJoinLink(project.inviteCode);
                            }}
                            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-900"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                            Copy Join Link
                          </button>

                          {project.role === "ADMIN" && (
                            <>
                              <div className="my-1 border-t border-stone-100 dark:border-stone-800" />
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setEditingProject(project);
                                }}
                                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-900"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit Project
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setDeletingProject(project);
                                }}
                                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete Project
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Project Title & Description */}
                  <div className="mt-3">
                    <h2 className="truncate text-base font-semibold text-stone-900 transition-colors group-hover:text-amber-600 dark:text-[#FAFAF9] dark:group-hover:text-amber-400">
                      {project.name}
                    </h2>
                    {project.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-stone-500 dark:text-[#A8A29E]">
                        {project.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Footer Metrics, Progress Bar & Interactive Member Stack / Invite Code */}
                <div className="mt-5 space-y-3 border-t border-stone-200/70 pt-3.5 dark:border-stone-800/80">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-[#A8A29E]">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Layers className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                      <span className="truncate">
                        {project.activeSprintName ?? "No active phase"}
                      </span>
                    </span>
                    <div className="flex items-center gap-2.5 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <CircleDot className="h-3 w-3 text-amber-500" />
                        {project.openIssueCount} open
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                        {project.completedIssueCount} done
                      </span>
                    </div>
                  </div>

                  {/* Completion Progress Bar */}
                  <div className="h-1 w-full overflow-hidden rounded-full bg-stone-200/80 dark:bg-stone-800/90">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-300"
                      style={{ width: `${completionPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMembersProject(project);
                      }}
                      title="Manage team members"
                      aria-label={`Team members for ${project.name}`}
                      className="flex -space-x-1.5 rounded-full p-0.5 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50"
                    >
                      {visibleMembers.map((member) => (
                        <UserAvatar
                          key={member.id}
                          name={member.name}
                          email={member.email}
                          size="xs"
                          className="border border-white dark:border-[#141210]"
                        />
                      ))}
                      {extraCount > 0 && (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white bg-stone-200 text-[10px] font-medium text-stone-700 dark:border-[#141210] dark:bg-stone-800 dark:text-stone-300">
                          +{extraCount}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyInviteCode(project.inviteCode);
                      }}
                      title="Copy invite code"
                      aria-label={`Copy invite code ${project.inviteCode}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-stone-200/70 bg-stone-100/70 px-2 py-0.5 font-mono text-[11px] text-stone-600 transition-colors hover:border-amber-500/40 hover:text-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:border-stone-800 dark:bg-stone-900/70 dark:text-stone-400 dark:hover:text-amber-300"
                    >
                      <span>{project.inviteCode}</span>
                      <Copy className="h-3 w-3 opacity-70" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editingProject && (
        <EditProjectDialog
          project={editingProject}
          open={Boolean(editingProject)}
          onOpenChange={(open) => {
            if (!open) setEditingProject(null);
          }}
          showTrigger={false}
        />
      )}

      {membersProject && (
        <ProjectMembersDialog
          project={membersProject}
          members={membersProject.members}
          currentUserId={currentUserId}
          open={Boolean(membersProject)}
          onOpenChange={(open) => {
            if (!open) setMembersProject(null);
          }}
          showTrigger={false}
        />
      )}

      {deletingProject && (
        <Dialog
          open={Boolean(deletingProject)}
          onOpenChange={(open) => {
            if (!open) setDeletingProject(null);
          }}
          title="Delete Project"
          description={`Are you sure you want to delete "${deletingProject.name}"? All tasks, phases, and activity will be permanently removed.`}
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingProject(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete Project"}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
