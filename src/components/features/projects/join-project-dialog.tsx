"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { joinProject } from "@/actions/project";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface JoinProjectDialogProps {
  triggerLabel?: string;
  triggerVariant?: "default" | "outline" | "ghost";
  triggerSize?: "default" | "sm" | "icon";
  triggerClassName?: string;
  onSuccess?: () => void;
}

export function JoinProjectDialog({
  triggerLabel = "Join Project",
  triggerVariant = "outline",
  triggerSize = "default",
  triggerClassName,
  onSuccess,
}: JoinProjectDialogProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await joinProject({ code });
      if (!result.success) {
        setError(result.error);
        return;
      }

      toast.success(`Joined ${result.data.projectName}`);
      setOpen(false);
      setCode("");
      onSuccess?.();
      router.push(`/projects/${result.data.projectId}`);
      router.refresh();
    });
  };

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        size={triggerSize}
        onClick={() => setOpen(true)}
        className={cn(triggerClassName)}
      >
        <UserPlus className="h-4 w-4" />
        {triggerSize !== "icon" && <span>{triggerLabel}</span>}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setCode("");
            setError(null);
          }
        }}
        title="Join Project"
        description="Enter a project invite code or project ID to join as a team member."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="join-invite-code"
              className="block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Invite Code or Project ID
            </label>
            <Input
              id="join-invite-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. SPR-7X92"
              required
              autoFocus
              className="font-mono"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Join Project
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
