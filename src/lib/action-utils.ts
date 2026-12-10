import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
} from "@/lib/permissions";
import type { ActionResult } from "@/types";

export function formatZodErrors(error: ZodError): Record<string, string[]> {
  const flattened = error.flatten().fieldErrors;
  const fieldErrors: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(flattened)) {
    if (messages && messages.length > 0) {
      fieldErrors[key] = messages;
    }
  }
  return fieldErrors;
}

export function handleActionError<T = never>(error: unknown): ActionResult<T> {
  if (error instanceof ZodError) {
    return {
      success: false,
      error: "Validation failed. Please check your input.",
      fieldErrors: formatZodErrors(error),
    };
  }

  if (
    error instanceof AuthorizationError ||
    error instanceof NotFoundError ||
    error instanceof ConflictError
  ) {
    return {
      success: false,
      error: error.message,
    };
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2002":
        return {
          success: false,
          error: "A record with this unique value already exists.",
        };
      case "P2025":
        return {
          success: false,
          error: "The requested record could not be found.",
        };
      case "P2003":
        return {
          success: false,
          error: "Referenced record does not exist.",
        };
      default:
        console.error("Prisma error:", error.code, error.message);
        return {
          success: false,
          error: "Database operation failed. Please try again.",
        };
    }
  }

  console.error("Unexpected action error:", error);
  return {
    success: false,
    error: "An unexpected error occurred. Please try again.",
  };
}
