import { z } from "zod";

export const UserRoleSchema = z.enum([
  "Super Administrator",
  "Content Approver",
  "Content Creator",
]);

export const UserStatusSchema = z.enum(["Active", "Inactive", "Pending"]);

export const LoginSchema = z.object({
  email: z.string().email("Please enter a valid administrative email address"),
  password: z.string().min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof LoginSchema>;

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
  confirmPassword: z.string().min(1, "Please confirm your new password"),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;

export const UserFormSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  role: UserRoleSchema,
  status: UserStatusSchema.default("Active"),
  department: z.string().min(2, "Department is required"),
  permissions: z.array(z.string()).optional(),
});

export type UserFormInput = z.infer<typeof UserFormSchema>;

export const ContentStatusSchema = z.enum([
  "Draft",
  "Pending Review",
  "Approved",
  "Published",
  "Needs Revision",
  "Archived",
]);

export const ContentCategorySchema = z.enum([
  "Physical Science",
  "Biological Science",
  "Combined Mathematics",
  "Information Technology",
  "Artificial Intelligence & ML",
  "Full-Stack Web Development",
  "Data Structures & Algorithms",
  "Cloud Architecture & DevOps",
  "Cybersecurity & Systems",
  "Mobile App Development",
]);

export const ContentTypeSchema = z.enum([
  "Interactive Course",
  "Technical Guide",
  "Video Lesson",
  "Coding Lab",
  "Assessment Quiz",
  "Narrative Chapter",
]);

export const TargetDifficultySchema = z.enum([
  "Beginner",
  "Intermediate",
  "Advanced",
]);

export const HeaderMediaSchema = z.object({
  type: z.enum(["image", "video", "link"]),
  url: z.string().url("Please enter a valid URL").or(z.string().min(1, "URL is required")),
  caption: z.string().optional(),
});

export type HeaderMediaInput = z.infer<typeof HeaderMediaSchema>;

export const CreateContentSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters"),
  category: ContentCategorySchema,
  type: ContentTypeSchema,
  targetLevel: TargetDifficultySchema,
  targetMinutes: z.coerce.number().min(1, "Must be at least 1 minute"),
  summary: z.string().min(10, "Summary must be at least 10 characters"),
  bodyPreview: z.string().optional(),
  bodyHtml: z.string().optional(),
  headerMedia: HeaderMediaSchema.optional(),
  reviewer: z.string().min(1, "Please assign a reviewer"),
  tags: z.array(z.string()).min(1, "Add at least one tag"),
  status: ContentStatusSchema.default("Draft"),
});

export type CreateContentInput = z.infer<typeof CreateContentSchema>;

export const ReviewFeedbackSchema = z.object({
  contentId: z.number(),
  decision: z.enum(["Approve", "Request Revision", "Publish Directly"]),
  reviewNotes: z.string().min(5, "Feedback notes must be at least 5 characters"),
});

export type ReviewFeedbackInput = z.infer<typeof ReviewFeedbackSchema>;
