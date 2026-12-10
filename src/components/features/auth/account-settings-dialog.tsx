"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { signOutUser, updateProfile } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import type { UserSummary } from "@/types";

interface AccountSettingsDialogProps {
  user: UserSummary;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AccountSettingsDialog({
  user,
  open,
  onOpenChange,
}: AccountSettingsDialogProps) {
  const router = useRouter();
  const [name, setName] = React.useState(user.name);
  const [isPending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setName(user.name);
      setError(null);
    }
  }, [open, user.name]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await updateProfile({ name });
      if (!result.success) {
        setError(result.error);
        return;
      }
      toast.success("Display name updated");
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Account Settings"
      description="Manage your profile display name and session."
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3 rounded-lg border border-stone-200 bg-stone-50/80 p-3 dark:border-stone-800/80 dark:bg-stone-900/50">
          <UserAvatar name={name || user.name} email={user.email} size="md" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-stone-900 dark:text-[#FAFAF9]">
              {name || user.name}
            </p>
            <p className="truncate text-xs text-stone-500 dark:text-[#A8A29E]">
              {user.email}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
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
              htmlFor="account-display-name"
              className="block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Display Name
            </label>
            <Input
              id="account-display-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isPending}
              required
              minLength={2}
              maxLength={80}
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => signOutUser()}
              className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-500/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save
              </Button>
            </div>
          </div>
        </form>
      </div>
    </Dialog>
  );
}
