export type UserRole =
  | "Super Administrator"
  | "Administrator"
  | "Developer"
  | "Content Approver"
  | "Content Creator"
  | "student";

/* In DDL schema, status is handled via deleted_at timestamp (soft delete) */
export type UserStatus = "Active" | "Inactive" | "Pending";

export type AdminPermission = 
  | "accounts_management"
  | "admin_account_creation"
  | "approve_contents"
  | "curriculum_levels_creation";

export interface User {
  id: string | number;
  email: string;
  name: string;
  fullName?: string | null;
  role: UserRole;
  avatar?: string | null;
  permissions?: AdminPermission[];
  status: "Active" | "Inactive" | "Pending";
  approvalStatus?: "approved" | "pending" | "rejected";
  simulationCompleted?: boolean;
  department?: string | null;
  contentCount?: number;
  lastActive: string;
  createdAt?: string;
  deletedAt?: string | null;
}

export type ContentStatus =
  | "Draft"
  | "Pending Review"
  | "Approved"
  | "Published"
  | "Needs Revision"
  | "Archived";

export type ContentType =
  | "Interactive Course"
  | "Technical Guide"
  | "Video Lesson"
  | "Coding Lab"
  | "Assessment Quiz"
  | "Narrative Chapter";

export type ContentCategory =
  | "Bio Science"
  | "Biological Science"
  | "Combined Mathematics"
  | "Information Technology"
  | "Artificial Intelligence & ML"
  | "Full-Stack Web Development";

export type TargetDifficulty = "Beginner" | "Intermediate" | "Advanced";

export interface HeaderMedia {
  type: "image" | "video" | "link";
  url: string;
  caption?: string;
}

export interface EducationalContent {
  id: number;
  resourceType?: "lesson" | "quiz";
  quizId?: number;
  legacyId?: number | null;
  title: string;
  category: ContentCategory | string;
  type: ContentType | string;
  status: ContentStatus;
  unpublishRequested?: boolean;
  unpublishRequestedBy?: string | null;
  unpublishReason?: string | null;
  isHidden?: boolean;
  author: string;
  authorEmail: string;
  reviewer: string;
  reviewerEmail?: string;
  targetLevel: TargetDifficulty;
  version: string;
  targetMinutes: number;
  summary: string;
  bodyPreview?: string;
  bodyHtml?: string;
  headerMedia?: HeaderMedia;
  reviewNotes?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  viewsCount?: number;
}

export type EmailEventType =
  | "New Account Created"
  | "Password Reset Request"
  | "Content Submitted for Review"
  | "Content Approved"
  | "Content Revision Requested"
  | "Content Published"
  | "Role Update";

export interface EmailLog {
  id: string;
  recipient: string;
  recipientRole: UserRole | string;
  subject: string;
  eventType: EmailEventType;
  status: "Delivered" | "Queued" | "Failed";
  error?: string;
  timestamp: string;
  metadata?: Record<string, string>;
}

export * from "./curriculum";
