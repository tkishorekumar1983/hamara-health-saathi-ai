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
});