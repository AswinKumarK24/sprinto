import { z } from "zod";

export const ISSUE_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export const ISSUE_SORT_FIELDS = [
  "position",
  "createdAt",
  "updatedAt",
  "priority",
  "number",
  "dueDate",
] as const;

export const SORT_ORDERS = ["asc", "desc"] as const;

export const VIEW_MODES = ["kanban", "list", "calendar"] as const;

export const RECURRENCE_OPTIONS = [
  "NONE",
  "DAILY",
  "WEEKLY",
  "PER_PHASE",
] as const;

export const recurrenceSchema = z.enum(RECURRENCE_OPTIONS);

export const issuePrioritySchema = z.enum(ISSUE_PRIORITIES);

export const createIssueSchema = z.object({
  projectId: z.string().cuid("Invalid project ID"),
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(160, "Title must be at most 160 characters"),
  description: z
    .string()
    .trim()
    .max(5000, "Description must be at most 5000 characters")
    .optional()
    .nullable(),
  columnId: z.string().cuid("Invalid stage ID").optional(),
  priority: issuePrioritySchema.default("MEDIUM"),
  typeId: z.string().cuid("Invalid type ID").optional().nullable(),
  sprintId: z.string().cuid("Invalid cycle ID").optional().nullable(),
  assigneeId: z.string().cuid("Invalid assignee ID").optional().nullable(),
  dueDate: z.string().optional().nullable(),
  recurrence: recurrenceSchema.optional().nullable(),
});

export const updateIssueSchema = z.object({
  issueId: z.string().cuid("Invalid task ID"),
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(160, "Title must be at most 160 characters")
    .optional(),
  description: z
    .string()
    .trim()
    .max(5000, "Description must be at most 5000 characters")
    .optional()
    .nullable(),
  columnId: z.string().cuid("Invalid stage ID").optional(),
  priority: issuePrioritySchema.optional(),
  typeId: z.string().cuid("Invalid type ID").optional().nullable(),
  sprintId: z.string().cuid("Invalid cycle ID").optional().nullable(),
  assigneeId: z.string().cuid("Invalid assignee ID").optional().nullable(),
  dueDate: z.string().optional().nullable(),
  recurrence: recurrenceSchema.optional().nullable(),
});

export const moveIssueStatusSchema = z.object({
  issueId: z.string().cuid("Invalid task ID"),
  columnId: z.string().cuid("Invalid stage ID"),
  position: z.number().int().min(0).max(100000).optional(),
});

export const deleteIssueSchema = z.object({
  issueId: z.string().cuid("Invalid task ID"),
});

export const issueFilterSchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  columnId: z.string().optional(),
  priority: issuePrioritySchema.optional(),
  typeId: z.string().optional(),
  sprintId: z.string().optional(),
  assigneeId: z.string().optional(),
  view: z.enum(VIEW_MODES).optional().default("kanban"),
  sort: z.enum(ISSUE_SORT_FIELDS).optional().default("position"),
  order: z.enum(SORT_ORDERS).optional().default("asc"),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  pageSize: z.coerce.number().int().min(5).max(100).optional().default(25),
});

export type CreateIssueInput = z.infer<typeof createIssueSchema>;
export type UpdateIssueInput = z.infer<typeof updateIssueSchema>;
export type MoveIssueStatusInput = z.infer<typeof moveIssueStatusSchema>;
export type DeleteIssueInput = z.infer<typeof deleteIssueSchema>;
export type IssueFilterInput = z.infer<typeof issueFilterSchema>;
