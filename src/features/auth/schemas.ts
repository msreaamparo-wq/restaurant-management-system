import { z } from "zod";

export const phoneSchema = z.string().trim().regex(/^[0-9+()\- ]{7,20}$/, "Enter a valid phone number");

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your name").max(120),
  phone: phoneSchema,
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters").max(72),
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

export const forgotSchema = z.object({ email: z.string().trim().email("Enter a valid email") });

export const resetSchema = z.object({
  password: z.string().min(8, "Use at least 8 characters").max(72),
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });
