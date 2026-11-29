import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset your HealthSaathi password" },
      { name: "description", content: "Choose a new password for your HealthSaathi account." },
      { property: "og:title", content: "Reset your HealthSaathi password" },
      { property: "og:description", content: "Choose a new password for your HealthSaathi account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (hash.get("type") === "recovery") setRecoveryReady(true);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecoveryReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setStatus("");
    if (!recoveryReady) {
      setError("This password reset link is invalid or has expired. Request a new link from HealthSaathi.");
      return;
    }

    setWorking(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setWorking(false);
    if (updateError) {
      setError("Your password could not be updated. Please try again.");
      return;
    }
    setStatus("Your password has been updated.");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <section className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-panel sm:p-8">
        <p className="text-sm font-semibold text-teal">HealthSaathi</p>
        <h1 className="mt-2 text-2xl font-bold">Reset your password</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Choose a new password for your account.</p>
        <form className="mt-6 space-y-4" onSubmit={(event) => void updatePassword(event)}>
          <div className="space-y-1.5">
            <label htmlFor="new-password" className="text-sm font-medium">New password</label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              disabled={!recoveryReady || working || Boolean(status)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={!recoveryReady || working || Boolean(status)}>
            Update password
          </Button>
        </form>
        {error ? <p role="alert" className="mt-4 text-sm text-destructive">{error}</p> : null}
        {status ? (
          <div className="mt-4 space-y-3">
            <p role="status" className="text-sm text-muted-foreground">{status}</p>
            <Button type="button" variant="outline" onClick={() => void navigate({ to: "/" })}>
              Return to HealthSaathi
            </Button>
          </div>
        ) : null}
        {!recoveryReady ? <p className="mt-4 text-sm text-muted-foreground">Open the password reset link from your email to continue.</p> : null}
      </section>
    </main>
  );
}