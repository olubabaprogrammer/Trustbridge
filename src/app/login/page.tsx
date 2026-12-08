"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { login } from "@/api/auth";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageContainer } from "@/components/ui/PageContainer";

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useCurrentUser();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await login(email, password);
      await refresh();
      router.push("/dashboard");
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not log in. Check your email and password, then try again.",
      );
      setSubmitting(false);
    }
  }

  return (
    <PageContainer width="narrow" className="space-y-6 pt-6">
      <div className="space-y-2">
        <p className="text-xs font-mono font-medium text-accent-orange uppercase tracking-wider">
          Real account
        </p>
        <h1 className="text-3xl font-mono font-bold tracking-tight text-white uppercase">
          Log in
        </h1>
        <p className="text-xs sm:text-sm font-mono leading-relaxed text-ink-600">
          Log in with your real TrustBridge account. Payments stay simulated.
        </p>
      </div>

      <Card tone="dark" className="p-6 sm:p-8 space-y-5 bg-surface-card border border-white/10 rounded-2xl">
        {error ? (
          <p
            className="rounded-xl border border-danger-600/30 bg-danger-50 px-3.5 py-2.5 text-xs font-mono text-danger-600"
            role="alert"
          >
            {error}
          </p>
        ) : null}

        <form className="space-y-4" onSubmit={handleSubmit}>
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <Button
            type="submit"
            disabled={submitting}
            variant="white"
            size="md"
            className="w-full mt-2"
          >
            {submitting ? "Logging in…" : "Log in"}
          </Button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs font-mono">
          <Link
            href="/demo-login"
            className="font-medium text-accent-orange hover:underline"
          >
            Try the demo instead
          </Link>
          <Link
            href="/"
            className={buttonStyles({ variant: "ghost", size: "sm" })}
          >
            Back to home
          </Link>
        </div>
      </Card>
    </PageContainer>
  );
}
