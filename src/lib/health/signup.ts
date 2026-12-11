import { z } from "zod";

export const accountEmailSchema = z.string().trim().email().max(255);

export const patientSignupSchema = z.object({
  patientName: z.string().trim().min(1).max(100),
  age: z.string().trim().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(0).max(150)),
  gender: z.enum(["female", "male", "other", "prefer-not-to-say"]),
  mobile: z.string().trim().max(25).regex(/^\+?[\d\s()-]+$/)
    .transform((value) => value.replace(/[\s()-]/g, ""))
    .pipe(z.string().regex(/^\+?\d{7,15}$/)),
  email: accountEmailSchema,
  password: z.string().min(6).max(128),
  confirmPassword: z.string().min(1).max(128),
}).refine((data) => data.password === data.confirmPassword, {
  path: ["confirmPassword"],
  message: "password-mismatch",
});