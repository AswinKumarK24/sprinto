import type {
  ActivityAction,
  IssuePriority,
  Role,
  SprintStatus,
} from "@prisma/client";

export type ActionResult<T = void> =
  | { success: true; data: T }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[]>;
    };

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
}

export interface WorkflowColumnSummary {
  id: string;
  projectId: string;
  name: string;
  color: string;
  position: number;
  isCompleted: boolean;
  taskCount?: number;
}

export interface WorkItemTypeSummary {
  id: string;
  projectId: string;
  name: string;
  color: string;
}

export interface ProjectSummary {
  id: string;
  key: string;
  name: string;
  description: string | null;
  template: string;
  inviteCode: string;
  role: Role;
}

export interface ProjectMemberSummary extends UserSummary {
  role: Role;
  joinedAt: string;
}

export interface ProjectCardSummary extends ProjectSummary {
  activeSprintName: string | null;
  openIssueCount: number;
  completedIssueCount: number;
  members: ProjectMemberSummary[];
}

export interface SprintSummary {
  id: string;
  name: string;
  goal: string | null;
  status: SprintStatus;
  startDate: string | null;
  endDate: string | null;
  issueCount: number;
  doneCount: number;
}

export interface IssueListItem {
  id: string;
  key: string;
  number: number;
  title: string;
  description: string | null;
  columnId: string;
  column: {
    id: string;
    name: string;
    color: string;
    isCompleted: boolean;
  };
  priority: IssuePriority;
  typeId: string | null;
  type: {
    id: string;
    name: string;
    color: string;
  } | null;
  position: number;
  projectId: string;
  sprintId: string | null;
  sprintName: string | null;
  dueDate: string | null;
  recurrence: string | null;
  reporter: UserSummary;
  assignee: UserSummary | null;
  commentCount: number;
  subtaskTotal: number;
  subtaskCompleted: number;
  blockedByCount: number;
  incompleteBlockerCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubtaskItem {
  id: string;
  taskId: string;
  title: string;
  isCompleted: boolean;
  position: number;
  createdAt: string;
}

export interface TaskDependencyItem {
  id: string;
  taskId: string;
  key: string;
  title: string;
  isCompleted: boolean;
  columnName: string;
}

export interface TaskAttachmentItem {
  id: string;
  taskId: string;
  type: "LINK" | "FILE";
  title: string;
  url: string;
  fileSize: number | null;
  createdAt: string;
  uploadedBy: UserSummary;
}

export interface CommentItem {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: UserSummary;
}

export interface NotificationItem {
  id: string;
  userId: string;
  actorId: string | null;
  projectId: string | null;
  type: string;
  message: string;
  link: string;
  isRead: boolean;
  createdAt: string;
  actor: UserSummary | null;
}

export interface ActivityLogItem {
  id: string;
  action: ActivityAction;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: UserSummary;
  issue: {
    id: string;
    key: string;
    title: string;
  } | null;
}

export interface IssueDetail extends IssueListItem {
  comments: CommentItem[];
  activityLogs: ActivityLogItem[];
  subtasks: SubtaskItem[];
  blockedBy: TaskDependencyItem[];
  attachments: TaskAttachmentItem[];
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
