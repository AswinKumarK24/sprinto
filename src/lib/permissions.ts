import { cache } from "react";
import { Role } from "@prisma/client";
import { db } from "@/lib/db";

const ROLE_WEIGHT: Record<Role, number> = {
  VIEWER: 1,
  MEMBER: 2,
  ADMIN: 3,
};

export function hasMinimumRole(userRole: Role, requiredRole: Role): boolean {
  return ROLE_WEIGHT[userRole] >= ROLE_WEIGHT[requiredRole];
}

export function canCreateIssue(role: Role): boolean {
  return hasMinimumRole(role, Role.MEMBER);
}

export function canEditIssue(role: Role): boolean {
  return hasMinimumRole(role, Role.MEMBER);
}

export function canDeleteIssue(
  role: Role,
  reporterId: string,
  userId: string
): boolean {
  if (role === Role.ADMIN) return true;
  if (role === Role.MEMBER && reporterId === userId) return true;
  return false;
}

export function canManageSprints(role: Role): boolean {
  return hasMinimumRole(role, Role.ADMIN);
}

export function canComment(role: Role): boolean {
  return hasMinimumRole(role, Role.MEMBER);
}

export function canDeleteComment(
  role: Role,
  authorId: string,
  userId: string
): boolean {
  if (role === Role.ADMIN) return true;
  if (role === Role.MEMBER && authorId === userId) return true;
  return false;
}

export class AuthorizationError extends Error {
  constructor(message = "You do not have permission to perform this action.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

export class NotFoundError extends Error {
  constructor(message = "Requested resource was not found.") {
    super(message);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends Error {
  constructor(message = "Operation conflicts with current state.") {
    super(message);
    this.name = "ConflictError";
  }
}

export const getProjectMembership = cache(
  async (projectId: string, userId: string): Promise<Role | null> => {
    const membership = await db.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId,
        },
      },
      select: { role: true },
    });
    return membership?.role ?? null;
  }
);

export async function requireProjectMembership(
  projectId: string,
  userId: string,
  minimumRole: Role = Role.VIEWER
): Promise<Role> {
  const role = await getProjectMembership(projectId, userId);

  if (!role) {
    throw new AuthorizationError("You are not a member of this project.");
  }

  if (!hasMinimumRole(role, minimumRole)) {
    throw new AuthorizationError(
      `This action requires ${minimumRole} permissions (your role: ${role}).`
    );
  }

  return role;
}
