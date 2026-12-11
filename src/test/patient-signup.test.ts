import { describe, expect, it } from "vitest";
import { patientSignupSchema } from "@/lib/health/signup";

const validSignup = {
  patientName: "Test Patient", age: "43", gender: "female", mobile: "+919876543210",
  email: "patient@example.com", password: "example-password", confirmPassword: "example-password",
};

describe("Patient signup validation", () => {
  it.each(["patientName", "age", "gender", "mobile", "email", "password", "confirmPassword"])("requires %s before signup", (field) => {
    expect(patientSignupSchema.safeParse({ ...validSignup, [field]: "" }).success).toBe(false);
  });

  it("rejects mismatched passwords", () => {
    expect(patientSignupSchema.safeParse({ ...validSignup, confirmPassword: "another-password" }).success).toBe(false);
  });

  it("accepts matching passwords and preserves the patient's details", () => {
    const result = patientSignupSchema.parse(validSignup);
    expect(result).toEqual({ ...validSignup, age: 43 });
  });

  it("rejects negative or fractional ages", () => {
    expect(patientSignupSchema.safeParse({ ...validSignup, age: "-1" }).success).toBe(false);
    expect(patientSignupSchema.safeParse({ ...validSignup, age: "43.5" }).success).toBe(false);
  });
});