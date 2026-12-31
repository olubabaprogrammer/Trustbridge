"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { UpRightArrow } from "@/components/landing/Icons";
import { ApiError } from "@/api/client";
import { login } from "@/api/auth";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { CutCard } from "@/components/ui/CutCard";
import { textLink } from "@/components/ui/DisplayTitle";
import { Input } from "@/components/ui/Input";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";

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
        requestError instanceof ApiError
          ? requestError.message
          : "Could not log in. Check your connection and try again.",
      );
      setSubmitting(false);
    }
  }

  return (
    <PageContainer className="space-y-10 lg:space-y-14">
      <PageHeader title="Log in">
        <p>
          Log in with your real TrustBridge account. Payments stay simulated.
        </p>
      </PageHeader>

      <div className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-12">
        <div className="min-w-0 max-w-xl space-y-6 lg:col-span-6">
        {error ? (
          <Alert variant="error">{error}</Alert>
        ) : null}

        <form className="space-y-5" onSubmit={handleSubmit}>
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

        <p className="text-base text-ink-600">
            New to TrustBridge?{" "}
            <Link href="/signup" className={`${textLink} inline-block`}>
              Create an account
            </Link>
          </p>
        </div>

        <Link
          href="/demo-login"
          className="group block rounded-[28px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600 lg:col-span-5 lg:col-start-8"
        >
          <CutCard tone="mint">
            <span className="block text-balance text-[26px] leading-[1.1] tracking-[-0.03em] text-ink-900 lg:text-[36px]">
              Try the demo instead
            </span>
            <span className="mt-3 block max-w-[17rem] text-base leading-6 text-ink-700">
              Pick a ready-made buyer, seller or reviewer. No account needed.
            </span>
            <span className="absolute bottom-5 right-5 flex h-12 w-12 items-center justify-center rounded-full bg-ink-700 text-white transition-transform duration-200 group-hover:scale-[1.08] motion-reduce:transition-none motion-reduce:group-hover:scale-100 lg:bottom-7 lg:right-7">
              <UpRightArrow className="h-3.5 w-3.5" />
            </span>
          </CutCard>
        </Link>
      </div>
    </PageContainer>
  );
}
