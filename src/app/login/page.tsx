"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { login } from "@/api/auth";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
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
    <PageContainer width="narrow" className="space-y-8 py-10 sm:py-14">
      <header className="space-y-2.5 border-b border-line pb-8">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-500">
          Real account
        </p>
        <h1 className="text-3xl font-normal leading-tight tracking-[-0.03em] text-ink-900 sm:text-4xl">
          Log in
        </h1>
        <p className="text-sm leading-relaxed text-ink-600">
          Log in with your real TrustBridge account. Payments stay simulated.
        </p>
      </header>

      <Card padding="lg" className="space-y-6">
        {error ? (
          <Alert variant="error">{error}</Alert>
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
            size="lg"
            className="w-full"
          >
            {submitting ? "Logging in…" : "Log in"}
          </Button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-sm">
          <Link
            href="/demo-login"
            className="font-medium text-brand-700 hover:underline"
          >
            Try the demo instead
          </Link>
          <Link
            href="/signup"
            className="font-medium text-brand-700 hover:underline"
          >
            Create an account
          </Link>
        </div>
      </Card>
    </PageContainer>
  );
}
