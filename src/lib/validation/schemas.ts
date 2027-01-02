import { z } from "zod";
import { TICKET_PRIORITIES, TICKET_STATUSES, ROLES } from "@/lib/constants";

export const uuidSchema = z.string().uuid("Invalid ID format.");

const trimmed = (min: number, max: number, field: string) =>
  z.string().trim().min(min, `${field} must be at least ${min} characters.`).max(max, `${field} must be at most ${max} characters.`);

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(255),
  password: z.string().min(1, "Password is required.").max(200),
});

export const signupSchema = z.object({
  full_name: trimmed(2, 80, "Full name"),
  email: z.string().trim().email("Enter a valid email address.").max(255),
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(255),
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
});

export const createTicketSchema = z.object({
  subject: trimmed(5, 100, "Subject"),
  description: trimmed(10, 1000, "Description"),
  category_id: uuidSchema,
  priority: z.enum(TICKET_PRIORITIES, { message: "Priority must be Low, Medium, High, or Critical." }),
});

export const updateTicketSchema = z
  .object({
    subject: trimmed(5, 100, "Subject").optional(),
    description: trimmed(10, 1000, "Description").optional(),
    category_id: uuidSchema.optional(),
    priority: z.enum(TICKET_PRIORITIES).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "At least one field must be provided." });

export const statusChangeSchema = z.object({
  status: z.enum(TICKET_STATUSES, { message: "Invalid status." }),
});

export const assignSchema = z.object({
  assigned_to: z.string().uuid("Invalid user ID.").nullable(),
});

export const commentSchema = z.object({
  body: z
    .string()
    .transform((v) => v.trim())
    .pipe(z.string().min(1, "Comment cannot be empty.").max(1000, "Comment must be at most 1000 characters.")),
});

export const createUserSchema = z.object({
  full_name: trimmed(2, 80, "Full name"),
  email: z.string().trim().email("Enter a valid email address.").max(255),
  role: z.enum(["Support Agent", "Employee"], { message: "Role must be Support Agent or Employee." }),
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
});

export const updateUserSchema = z
  .object({
    full_name: trimmed(2, 80, "Full name").optional(),
    role: z.enum(ROLES).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "At least one field must be provided." });

export const userStatusSchema = z.object({
  is_active: z.boolean({ message: "is_active must be true or false." }),
});

export const createCategorySchema = z.object({
  name: trimmed(2, 40, "Category name"),
  description: z
    .string()
    .trim()
    .max(200, "Description must be at most 200 characters.")
    .optional()
    .or(z.literal("")),
});

export const updateCategorySchema = z
  .object({
    name: trimmed(2, 40, "Category name").optional(),
    description: z.string().trim().max(200, "Description must be at most 200 characters.").optional().or(z.literal("")),
    is_active: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "At least one field must be provided." });

const boolish = z
  .string()
  .optional()
  .transform((v) => {
    if (v === undefined) return undefined;
    if (v === "true") return true;
    if (v === "false") return false;
    return v;
  });

export const ticketListQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(""),
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  categoryId: z.string().uuid().optional(),
  assignedTo: z.string().uuid().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  sortBy: z.enum(["created_at", "updated_at", "priority", "status"]).optional().default("created_at"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(10),
}).refine((d) => !(d.dateFrom && d.dateTo) || new Date(d.dateFrom) <= new Date(d.dateTo), {
  message: "dateFrom must be before or equal to dateTo.",
  path: ["dateFrom"],
});

export const userListQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(""),
  role: z.enum(ROLES).optional(),
  isActive: boolish,
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(10),
});

export const categoryListQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(""),
  activeOnly: boolish,
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
});

export const reportQuerySchema = z.object({
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  categoryId: z.string().uuid().optional(),
  assignedTo: z.string().uuid().optional(),
}).refine((d) => !(d.dateFrom && d.dateTo) || new Date(d.dateFrom) <= new Date(d.dateTo), {
  message: "dateFrom must be before or equal to dateTo.",
  path: ["dateFrom"],
});
