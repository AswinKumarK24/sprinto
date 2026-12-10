import { z } from "zod";

export const SPRINT_STATUSES = ["PLANNED", "ACTIVE", "COMPLETED"] as const;

export const createSprintSchema = z.object({
  projectId: z.string().cuid("Invalid project ID"),
  name: z
    .string()
    .trim()
    .min(2, "Sprint name must be at least 2 characters")
    .max(80, "Sprint name must be at most 80 characters"),
  goal: z
    .string()
    .trim()
    .max(500, "Sprint goal must be at most 500 characters")
    .optional()
    .nullable(),
  startDate: z.coerce.date().optional().nullable(),
  endDate: z.coerce.date().optional().nullable(),
});

export const startSprintSchema = z.object({
  sprintId: z.string().cuid("Invalid sprint ID"),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

export const completeSprintSchema = z.object({
  sprintId: z.string().cuid("Invalid sprint ID"),
  moveUnfinishedToBacklog: z.boolean().default(true),
});

export type CreateSprintInput = z.infer<typeof createSprintSchema>;
export type StartSprintInput = z.infer<typeof startSprintSchema>;
export type CompleteSprintInput = z.infer<typeof completeSprintSchema>;
