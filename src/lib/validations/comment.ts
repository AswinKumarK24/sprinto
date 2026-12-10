import { z } from "zod";

export const createCommentSchema = z.object({
  issueId: z.string().cuid("Invalid issue ID"),
  body: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty")
    .max(3000, "Comment must be at most 3000 characters"),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
