export type WorkflowTemplateId =
  | "ENGINEERING"
  | "PRODUCT_DESIGN"
  | "MARKETING"
  | "OPERATIONS";

export interface WorkflowColumnSeed {
  name: string;
  color: string;
  position: number;
  isCompleted: boolean;
}

export interface WorkItemTypeSeed {
  name: string;
  color: string;
}

export interface WorkflowTemplateDefinition {
  id: WorkflowTemplateId;
  label: string;
  description: string;
  columns: WorkflowColumnSeed[];
  types: WorkItemTypeSeed[];
}

export const WORKFLOW_TEMPLATES: Record<
  WorkflowTemplateId,
  WorkflowTemplateDefinition
> = {
  ENGINEERING: {
    id: "ENGINEERING",
    label: "Software Engineering",
    description: "Upcoming, To Do, In Progress, In Review, Done",
    columns: [
      { name: "Upcoming", color: "#78716C", position: 0, isCompleted: false },
      { name: "To Do", color: "#A8A29E", position: 1, isCompleted: false },
      { name: "In Progress", color: "#F59E0B", position: 2, isCompleted: false },
      { name: "In Review", color: "#EA580C", position: 3, isCompleted: false },
      { name: "Done", color: "#10B981", position: 4, isCompleted: true },
    ],
    types: [
      { name: "Milestone", color: "#F59E0B" },
      { name: "Fix", color: "#EF4444" },
      { name: "Task", color: "#78716C" },
    ],
  },
  PRODUCT_DESIGN: {
    id: "PRODUCT_DESIGN",
    label: "Product & Design",
    description: "Ideas, Wireframing, Design Review, Ready for Handoff, Shipped",
    columns: [
      { name: "Ideas", color: "#78716C", position: 0, isCompleted: false },
      { name: "Wireframing", color: "#A8A29E", position: 1, isCompleted: false },
      { name: "Design Review", color: "#F59E0B", position: 2, isCompleted: false },
      { name: "Ready for Handoff", color: "#EA580C", position: 3, isCompleted: false },
      { name: "Shipped", color: "#10B981", position: 4, isCompleted: true },
    ],
    types: [
      { name: "UI/UX", color: "#F59E0B" },
      { name: "Prototype", color: "#EA580C" },
      { name: "Research", color: "#78716C" },
    ],
  },
  MARKETING: {
    id: "MARKETING",
    label: "Marketing & Content",
    description: "Ideation, Drafting, Review, Scheduled, Published",
    columns: [
      { name: "Ideation", color: "#78716C", position: 0, isCompleted: false },
      { name: "Drafting", color: "#A8A29E", position: 1, isCompleted: false },
      { name: "Review", color: "#F59E0B", position: 2, isCompleted: false },
      { name: "Scheduled", color: "#EA580C", position: 3, isCompleted: false },
      { name: "Published", color: "#10B981", position: 4, isCompleted: true },
    ],
    types: [
      { name: "Campaign", color: "#F59E0B" },
      { name: "Content", color: "#EA580C" },
      { name: "Design Asset", color: "#78716C" },
    ],
  },
  OPERATIONS: {
    id: "OPERATIONS",
    label: "General Operations",
    description: "To Do, In Progress, Blocked, Completed",
    columns: [
      { name: "To Do", color: "#78716C", position: 0, isCompleted: false },
      { name: "In Progress", color: "#F59E0B", position: 1, isCompleted: false },
      { name: "Blocked", color: "#EF4444", position: 2, isCompleted: false },
      { name: "Completed", color: "#10B981", position: 3, isCompleted: true },
    ],
    types: [
      { name: "Task", color: "#78716C" },
      { name: "Milestone", color: "#F59E0B" },
      { name: "Request", color: "#EA580C" },
    ],
  },
};

export const WORKFLOW_TEMPLATE_LIST = Object.values(WORKFLOW_TEMPLATES);
