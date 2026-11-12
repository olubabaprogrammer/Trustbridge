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
      router.push("/orders");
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
    <PageContainer width="narrow" className="space-y-6">
      <div className="space-y-2">
        <p className="text-sm font-medium text-brand-600">Real account</p>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">
          Log in
        </h1>
        <p className="text-sm leading-6 text-ink-700">
          Log in with your real TrustBridge account. Payments stay simulated.
        </p>
      </div>

      <Card className="space-y-4">
        {error ? (
          <p
            className="rounded-lg border border-danger-600/30 bg-danger-50 px-3 py-2 text-sm text-danger-700"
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
          <Button type="submit" disabled={submitting}>
            {submitting ? "Logging in…" : "Log in"}
          </Button>
        </form>

        <div className="flex flex-wrap gap-3 border-t border-line pt-4 text-sm">
          <Link
            href="/demo-login"
            className="font-medium text-brand-600 hover:text-brand-700"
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
