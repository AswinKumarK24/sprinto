import { cache } from "react";
import { handlers, auth, signIn, signOut } from "@/auth";
import { db } from "@/lib/db";
import { AuthorizationError } from "@/lib/permissions";

export { handlers, auth, signIn, signOut };

export const getCurrentUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
      image: true,
    },
  });

  if (!user) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl ?? user.image,
  };
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthorizationError("Please sign in to continue.");
  }
  return user;
}
