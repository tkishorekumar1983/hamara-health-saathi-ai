import { useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { accountEmailSchema, patientSignupSchema } from "@/lib/health/signup";

export interface HealthSaathiAuthCopy {
  accountTitle: string;
  accountDescription: string;
  loadingAccount: string;
  signedInAs: string;
  signOut: string;
  email: string;
  password: string;
  patientName: string;
  age: string;
  gender: string;
  selectGender: string;
  female: string;
  male: string;
  otherGender: string;
  preferNotToSay: string;
  mobile: string;
  confirmPassword: string;
  invalidField: string;
  passwordMismatch: string;
  passwordHint: string;
  signIn: string;
  signUp: string;
  createAccount: string;
  haveAccount: string;
  forgotPassword: string;
  sendResetLink: string;
  backToSignIn: string;
  google: string;
  checkEmail: string;
  resetSent: string;
  authError: string;
}

interface HealthSaathiAuthPanelProps {
  user: User | null;
  loading: boolean;
  copy: HealthSaathiAuthCopy;
}

type AuthMode = "sign-in" | "sign-up" | "reset";

export function HealthSaathiAuthPanel({
  user,
  loading,
  copy,
}: HealthSaathiAuthPanelProps) {
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [patientName, setPatientName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [mobile, setMobile] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [working, setWorking] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  async function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    setFieldErrors({});
    setErrorMessage("");
    setStatusMessage("");
    const signup = mode === "sign-up"
      ? patientSignupSchema.safeParse({ patientName, age, gender, mobile, email, password, confirmPassword })
      : null;
    if (signup && !signup.success) {
      const errors: Record<string, string> = {};
      for (const issue of signup.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string") errors[key] = issue.message === "password-mismatch" ? copy.passwordMismatch : copy.invalidField;
      }
      setFieldErrors(errors);
      const firstField = signup.error.issues[0]?.path[0];
      if (typeof firstField === "string") document.getElementById(`auth-${firstField === "patientName" ? "patient-name" : firstField}`)?.focus();
      return;
    }
    const validEmail = accountEmailSchema.safeParse(email);
    if (!validEmail.success) {
      setFieldErrors({ email: copy.invalidField });
      return;
    }
    setWorking(true);
    setErrorMessage("");
    setStatusMessage("");

    try {
      if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(validEmail.data, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setStatusMessage(copy.resetSent);
      } else if (mode === "sign-up") {
        if (!signup?.success) return;
        const values = signup.data;
        const { data, error } = await supabase.auth.signUp({
          email: values.email,
          password: values.password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { patient_name: values.patientName, age: values.age, gender: values.gender, mobile_number: values.mobile },
          },
        });
        if (error) throw error;
        setPassword("");
        setConfirmPassword("");
        if (!data.session) setStatusMessage(copy.checkEmail);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: validEmail.data, password });
        if (error) throw error;
      }
    } catch {
      setErrorMessage(copy.authError);
    } finally {
      setWorking(false);
    }
  }

  async function signInWithProvider(provider: "google") {
    setWorking(true);
    setErrorMessage("");
    setStatusMessage("");
    setFieldErrors({});
    setPassword("");
    setConfirmPassword("");
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) setErrorMessage(copy.authError);
    } catch {
      setErrorMessage(copy.authError);
    } finally {
      setWorking(false);
    }
  }

  async function signOut() {
    setWorking(true);
    setErrorMessage("");
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch {
      setErrorMessage(copy.authError);
    } finally {
      setWorking(false);
    }
  }

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrorMessage("");
    setStatusMessage("");
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground" role="status">{copy.loadingAccount}</p>;
  }

  if (user) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 text-sm text-muted-foreground">
          {copy.signedInAs} <span className="break-all font-medium text-foreground">{user.email}</span>
        </p>
        <Button type="button" variant="outline" size="sm" disabled={working} onClick={signOut}>
          {copy.signOut}
        </Button>
      </div>
    );
  }

  const submitLabel = mode === "sign-up" ? copy.createAccount : mode === "reset" ? copy.sendResetLink : copy.signIn;
  const fieldError = (field: string) => fieldErrors[field]
    ? <p id={`auth-${field}-error`} role="alert" className="text-sm text-destructive">{fieldErrors[field]}</p>
    : null;
  const fieldAccessibility = (field: string) => ({
    "aria-invalid": Boolean(fieldErrors[field]),
    "aria-describedby": fieldErrors[field] ? `auth-${field}-error` : undefined,
  });

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold">{mode === "sign-up" ? copy.signUp : copy.accountTitle}</h3>
        {mode !== "sign-up" ? <p className="mt-1 text-sm leading-5 text-muted-foreground">{copy.accountDescription}</p> : null}
      </div>

      {mode === "sign-in" ? (
        <div>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full justify-center border-input bg-card text-foreground hover:bg-accent"
            disabled={working}
            onClick={() => void signInWithProvider("google")}
          >
            <GoogleMark />
            {copy.google}
          </Button>
        </div>
      ) : null}

      <form noValidate={mode === "sign-up"} onSubmit={(event) => void submitEmail(event)}>
        <fieldset disabled={working} className="min-w-0 space-y-4">
        {mode === "sign-up" ? (
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-1.5">
              <label htmlFor="auth-patient-name" className="text-sm font-medium">{copy.patientName}</label>
              <Input
                id="auth-patient-name"
                autoComplete="name"
                maxLength={100}
                {...fieldAccessibility("patientName")}
                value={patientName}
                onChange={(event) => setPatientName(event.target.value)}
                pattern={".*\\S.*"}
                required
              />
              {fieldError("patientName")}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="auth-age" className="text-sm font-medium">{copy.age}</label>
              <Input
                id="auth-age"
                type="number"
                inputMode="numeric"
                min="0"
                max="150"
                {...fieldAccessibility("age")}
                step="1"
                value={age}
                onChange={(event) => setAge(event.target.value)}
                required
              />
              {fieldError("age")}
            </div>
            <div className="min-w-0 space-y-1.5">
              <label htmlFor="auth-gender" className="text-sm font-medium">{copy.gender}</label>
              <Select value={gender} onValueChange={setGender} required disabled={working}>
                <SelectTrigger id="auth-gender" {...fieldAccessibility("gender")}><SelectValue placeholder={copy.selectGender} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="female">{copy.female}</SelectItem>
                  <SelectItem value="male">{copy.male}</SelectItem>
                  <SelectItem value="other">{copy.otherGender}</SelectItem>
                  <SelectItem value="prefer-not-to-say">{copy.preferNotToSay}</SelectItem>
                </SelectContent>
              </Select>
              {fieldError("gender")}
            </div>
            <div className="col-span-2 space-y-1.5">
              <label htmlFor="auth-mobile" className="text-sm font-medium">{copy.mobile}</label>
              <Input id="auth-mobile" type="tel" autoComplete="tel" maxLength={25} value={mobile} onChange={(event) => setMobile(event.target.value)} {...fieldAccessibility("mobile")} required />
              {fieldError("mobile")}
            </div>
          </div>
        ) : null}
        <div className="space-y-1.5">
          <label htmlFor="auth-email" className="text-sm font-medium">{copy.email}</label>
          <Input
            id="auth-email"
            type="email"
            autoComplete="email"
            maxLength={255}
            {...fieldAccessibility("email")}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          {fieldError("email")}
        </div>
        {mode !== "reset" ? (
          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="text-sm font-medium">{copy.password}</label>
            <Input
              id="auth-password"
              type="password"
              autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
              maxLength={128}
              {...fieldAccessibility("password")}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            {mode === "sign-up" ? <p className="text-xs text-muted-foreground">{copy.passwordHint}</p> : null}
            {fieldError("password")}
          </div>
        ) : null}
        {mode === "sign-up" ? (
          <div className="space-y-1.5">
            <label htmlFor="auth-confirmPassword" className="text-sm font-medium">{copy.confirmPassword}</label>
            <Input id="auth-confirmPassword" type="password" autoComplete="new-password" maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} {...fieldAccessibility("confirmPassword")} required />
            {fieldError("confirmPassword")}
          </div>
        ) : null}
        <Button type="submit" className="w-full" disabled={working}>
          {submitLabel}
        </Button>
        </fieldset>
      </form>

      {errorMessage ? <p role="alert" className="text-sm text-destructive">{errorMessage}</p> : null}
      {statusMessage ? <p role="status" className="text-sm text-muted-foreground">{statusMessage}</p> : null}

      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {mode === "sign-in" ? (
          <>
            <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => changeMode("sign-up")}>
              {copy.signUp}
            </Button>
            <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => changeMode("reset")}>
              {copy.forgotPassword}
            </Button>
          </>
        ) : (
          <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => changeMode("sign-in")}>
            {copy.backToSignIn}
          </Button>
        )}
      </div>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}