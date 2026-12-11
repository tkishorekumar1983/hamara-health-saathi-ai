import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HealthSaathiAuthPanel, type HealthSaathiAuthCopy } from "@/components/HealthSaathiAuthPanel";

const { signUp } = vi.hoisted(() => ({
  signUp: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
}));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signUp } } }));
vi.mock("@/integrations/lovable", () => ({ lovable: { auth: { signInWithOAuth: vi.fn() } } }));

const copy: HealthSaathiAuthCopy = {
  accountTitle: "Account", accountDescription: "Sign in", loadingAccount: "Loading",
  signedInAs: "Signed in as", signOut: "Sign out", email: "Email", password: "Password",
  patientName: "Patient name", age: "Age (years)", signIn: "Sign in", signUp: "Create an account",
  gender: "Gender", selectGender: "Select gender", female: "Female", male: "Male",
  otherGender: "Other", preferNotToSay: "Prefer not to say", mobile: "Mobile number",
  confirmPassword: "Confirm password", invalidField: "Invalid value", passwordMismatch: "Passwords do not match",
  passwordHint: "At least 6 characters",
  createAccount: "Create account", haveAccount: "Already have an account? Sign in",
  forgotPassword: "Forgot password?", sendResetLink: "Send reset link", backToSignIn: "Back to sign in",
  google: "Continue with Google", checkEmail: "Check email", resetSent: "Reset sent", authError: "Error",
};

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function openSignup() {
  render(<HealthSaathiAuthPanel user={null} loading={false} copy={copy} />);
  fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "patient@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "test-password-123" } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "test-password-123" } });
  fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "+91 98765 43210" } });
  fireEvent.keyDown(screen.getByRole("combobox", { name: "Gender" }), { key: "ArrowDown" });
  fireEvent.click(screen.getByRole("option", { name: "Female" }));
}

describe("Patient account signup", () => {
  it("sends the patient name with the account request", async () => {
    openSignup();
    fireEvent.change(screen.getByLabelText("Patient name"), { target: { value: "  Test Patient  " } });
    fireEvent.change(screen.getByLabelText("Age (years)"), { target: { value: "43" } });
    fireEvent.click(screen.getByRole("button", { name: /^Create account$/ }));
    await waitFor(() => expect(signUp).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.objectContaining({ data: expect.objectContaining({ patient_name: "Test Patient" }) }),
    })));
  });

  it("sends the patient's age as a number with the account request", async () => {
    openSignup();
    fireEvent.change(screen.getByLabelText("Patient name"), { target: { value: "Test Patient" } });
    fireEvent.change(screen.getByLabelText("Age (years)"), { target: { value: "43" } });
    fireEvent.click(screen.getByRole("button", { name: /^Create account$/ }));
    await waitFor(() => expect(signUp).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.objectContaining({ data: expect.objectContaining({ age: 43 }) }),
    })));
  });

  it("sends the selected gender with the account request", async () => {
    openSignup();
    fireEvent.change(screen.getByLabelText("Patient name"), { target: { value: "Test Patient" } });
    fireEvent.change(screen.getByLabelText("Age (years)"), { target: { value: "43" } });
    fireEvent.click(screen.getByRole("button", { name: /^Create account$/ }));
    await waitFor(() => expect(signUp).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.objectContaining({ data: expect.objectContaining({ gender: "female" }) }),
    })));
  });

  it("sends a normalized mobile number with the account request", async () => {
    openSignup();
    fireEvent.change(screen.getByLabelText("Patient name"), { target: { value: "Test Patient" } });
    fireEvent.change(screen.getByLabelText("Age (years)"), { target: { value: "43" } });
    fireEvent.click(screen.getByRole("button", { name: /^Create account$/ }));
    await waitFor(() => expect(signUp).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.objectContaining({ data: expect.objectContaining({ mobile_number: "+919876543210" }) }),
    })));
    const request = signUp.mock.calls[0]?.[0];
    expect(request?.password).toBe("test-password-123");
    expect(request?.options.data).not.toHaveProperty("password");
    expect(request?.options.data).not.toHaveProperty("confirmPassword");
  });

  it("blocks signup when password confirmation does not match", async () => {
    openSignup();
    fireEvent.change(screen.getByLabelText("Patient name"), { target: { value: "Test Patient" } });
    fireEvent.change(screen.getByLabelText("Age (years)"), { target: { value: "43" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "different-password" } });
    fireEvent.click(screen.getByRole("button", { name: /^Create account$/ }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Passwords do not match"));
    expect(signUp).not.toHaveBeenCalled();
  });

  it("blocks signup when the mobile number is invalid", () => {
    openSignup();
    fireEvent.change(screen.getByLabelText("Patient name"), { target: { value: "Test Patient" } });
    fireEvent.change(screen.getByLabelText("Age (years)"), { target: { value: "43" } });
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "123" } });
    fireEvent.click(screen.getByRole("button", { name: /^Create account$/ }));
    expect(signUp).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Mobile number")).toHaveAttribute("aria-invalid", "true");
  });
});