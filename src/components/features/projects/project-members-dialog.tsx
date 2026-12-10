"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Link2,
  Loader2,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { Role } from "@prisma/client";
import { toast } from "sonner";
import {
  inviteMemberByEmail,
  regenerateInviteCode,
  removeMember,
  updateMemberRole,
} from "@/actions/project";
import { Button } from "@/components/ui/button";
import { RoleBadge } from "@/components/ui/custom-icons";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ProjectMemberSummary, ProjectSummary } from "@/types";

interface ProjectMembersDialogProps {
  project: ProjectSummary;
  members: ProjectMemberSummary[];
  currentUserId: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  showTrigger?: boolean;
}

export function ProjectMembersDialog({
  project,
  members,
  currentUserId,
  open: controlledOpen,
  onOpenChange,
  showTrigger = true,
}: ProjectMembersDialogProps) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const [copied, setCopied] = React.useState(false);
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [inviteCode, setInviteCode] = React.useState(project.inviteCode);
  const [email, setEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<Role>(Role.MEMBER);
  const [isPending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setInviteCode(project.inviteCode);
  }, [project.inviteCode]);

  const isAdmin = project.role === Role.ADMIN;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopied(true);
      toast.success("Invite code copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy invite code");
    }
  };

  const handleCopyJoinLink = async () => {
    try {
      const url = `${window.location.origin}/join/${inviteCode}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      toast.success("Join link copied!");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error("Could not copy join link");
    }
  };

  const handleRegenerateCode = () => {
    setError(null);
    startTransition(async () => {
      const result = await regenerateInviteCode(project.id);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setInviteCode(result.data.inviteCode);
      toast.success("Invite code regenerated");
      router.refresh();
    });
  };

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await inviteMemberByEmail({
        projectId: project.id,
        email,
        role: inviteRole,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      toast.success("Member added to project");
      setEmail("");
      router.refresh();
    });
  };

  const handleRoleChange = (memberUserId: string, role: Role) => {
    setError(null);
    startTransition(async () => {
      const result = await updateMemberRole({
        projectId: project.id,
        memberUserId,
        role,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      toast.success("Role updated");
      router.refresh();
    });
  };

  const handleRemove = (memberUserId: string, name: string) => {
    setError(null);
    startTransition(async () => {
      const result = await removeMember({
        projectId: project.id,
        memberUserId,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      toast.success(`Removed ${name}`);
      router.refresh();
    });
  };

  return (
    <>
      {showTrigger && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          className="h-9 gap-1.5"
        >
          <Users className="h-3.5 w-3.5" />
          <span>Members</span>
          <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px] font-medium text-stone-700 dark:bg-stone-900 dark:text-stone-300">
            {members.length}
          </span>
        </Button>
      )}

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setError(null);
        }}
        title="Team Members"
        description={`Share the invite code or invite teammates to ${project.name}.`}
        className="max-w-lg"
      >
        <div className="space-y-5">
          {/* Shareable Invite Code & Join Link */}
          <div className="space-y-2.5 rounded-lg border border-stone-200 bg-stone-50 px-3.5 py-3 dark:border-stone-800/80 dark:bg-stone-900/60">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-stone-500 dark:text-[#A8A29E]">
                  Project Invite Code
                </p>
                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-stone-900 dark:text-[#FAFAF9]">
                  {inviteCode}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {isAdmin && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRegenerateCode}
                    disabled={isPending}
                    title="Reset invite link"
                    className="gap-1.5 text-stone-500 hover:text-stone-900 dark:text-[#A8A29E] dark:hover:text-[#FAFAF9]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Reset</span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyCode}
                  className="gap-1.5"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Code
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCopyJoinLink}
                  className="gap-1.5"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      Copy Link
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {/* Admin Invite by Email */}
          {isAdmin && (
            <form onSubmit={handleInvite} className="flex flex-wrap gap-2">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teammate@company.com"
                required
                disabled={isPending}
                className="min-w-[180px] flex-1"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as Role)}
                disabled={isPending}
                aria-label="Member role"
                className="h-9 rounded-md border border-stone-200 bg-white px-2.5 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500 dark:border-stone-800/80 dark:bg-[#141210] dark:text-[#FAFAF9]"
              >
                <option value={Role.MEMBER}>Member</option>
                <option value={Role.ADMIN}>Admin</option>
                <option value={Role.VIEWER}>Viewer</option>
              </select>
              <Button type="submit" size="sm" disabled={isPending} className="h-9">
                {isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UserPlus className="h-3.5 w-3.5" />
                )}
                Invite
              </Button>
            </form>
          )}

          {/* Member List */}
          <div className="max-h-64 divide-y divide-stone-100 overflow-y-auto rounded-lg border border-stone-200 dark:divide-stone-800/80 dark:border-stone-800/80">
            {members.map((member) => {
              const initials = member.name
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();
              const isSelf = member.id === currentUserId;

              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-stone-900 dark:text-[#FAFAF9]">
                        {member.name}
                        {isSelf && (
                          <span className="ml-1.5 text-xs font-normal text-stone-400">
                            (you)
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-stone-500 dark:text-[#A8A29E]">
                        {member.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {isAdmin ? (
                      <>
                        <select
                          value={member.role}
                          onChange={(e) =>
                            handleRoleChange(member.id, e.target.value as Role)
                          }
                          disabled={isPending}
                          aria-label={`Role for ${member.name}`}
                          className="h-7 rounded-md border border-stone-200 bg-white px-2 text-xs text-stone-800 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
                        >
                          <option value={Role.ADMIN}>Admin</option>
                          <option value={Role.MEMBER}>Member</option>
                          <option value={Role.VIEWER}>Viewer</option>
                        </select>
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => handleRemove(member.id, member.name)}
                            disabled={isPending}
                            title={`Remove ${member.name}`}
                            aria-label={`Remove ${member.name}`}
                            className="rounded p-1 text-stone-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </>
                    ) : (
                      <RoleBadge role={member.role} />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Dialog>
    </>
  );
}
