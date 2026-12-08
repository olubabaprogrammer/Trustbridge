"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { signup } from "@/api/auth";
import { ApiError } from "@/api/client";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageContainer } from "@/components/ui/PageContainer";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";

type Role = "buyer" | "seller";

export default function SignupPage() {
  const router = useRouter();
  const { refresh } = useCurrentUser();
  const [role, setRole] = useState<Role>("buyer");
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    businessName: "",
    category: "fashion",
    location: "",
    description: "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function update(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => {
      if (!(key in current)) {
        return current;
      }

      const next = { ...current };
      delete next[key];

      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    try {
      await signup({ ...form, role });
      await refresh();
      router.push("/dashboard");
    } catch (requestError: unknown) {
      if (requestError instanceof ApiError) {
        setError(requestError.message);

        if (requestError.fieldErrors) {
          setFieldErrors(
            Object.fromEntries(
              Object.entries(requestError.fieldErrors).map(([key, value]) => [
                key,
                value.message,
              ]),
            ),
          );
        }
      } else {
        setError(
          "The account could not be created. Check the details and try again.",
        );
      }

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
          Create an account
        </h1>
        <p className="text-xs sm:text-sm font-mono leading-relaxed text-ink-600">
          Real accounts are separate from the demo. All payments are simulated;
          no real money moves.
        </p>
      </div>

      <Card tone="dark" className="p-6 sm:p-8 space-y-5 bg-surface-card border border-white/10 rounded-2xl">
        <Alert variant="warning">
          Do not reuse a password from another site. Business name, category and
          location are public on your seller profile.
        </Alert>

        {error ? <Alert variant="error">{error}</Alert> : null}

        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <Input
            id="fullName"
            label="Your name"
            value={form.fullName}
            onChange={(event) => update("fullName", event.target.value)}
            error={fieldErrors.fullName}
            autoComplete="name"
          />
          <Input
            id="email"
            label="Email"
            type="email"
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
            error={fieldErrors.email}
            autoComplete="email"
          />
          <Input
            id="password"
            label="Password"
            type="password"
            value={form.password}
            onChange={(event) => update("password", event.target.value)}
            error={fieldErrors.password}
            hint="At least 10 characters. Do not reuse a password from another site."
            autoComplete="new-password"
          />
          <Select
            id="role"
            label="Role"
            value={role}
            onChange={(event) => setRole(event.target.value as Role)}
            error={fieldErrors.role}
          >
            <option value="buyer">Buyer</option>
            <option value="seller">Seller</option>
          </Select>

          {role === "seller" ? (
            <div className="space-y-4 border-t border-white/10 pt-4">
              <p className="text-xs font-mono font-semibold text-white uppercase tracking-wider">
                Public business details
              </p>
              <Input
                id="businessName"
                label="Business name"
                value={form.businessName}
                onChange={(event) => update("businessName", event.target.value)}
                error={fieldErrors.businessName}
              />
              <Select
                id="category"
                label="Category"
                value={form.category}
                onChange={(event) => update("category", event.target.value)}
                error={fieldErrors.category}
              >
                <option value="fashion">Fashion</option>
              </Select>
              <Input
                id="location"
                label="Location"
                value={form.location}
                onChange={(event) => update("location", event.target.value)}
                error={fieldErrors.location}
              />
              <Textarea
                id="description"
                label="Business description"
                value={form.description}
                onChange={(event) => update("description", event.target.value)}
                error={fieldErrors.description}
                hint="Shown publicly on your seller profile."
              />
            </div>
          ) : null}

          <Button
            type="submit"
            disabled={submitting}
            variant="white"
            size="md"
            className="w-full mt-2"
          >
            {submitting ? "Creating account…" : "Create account"}
          </Button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs font-mono">
          <Link href="/login" className="font-medium text-accent-orange hover:underline">
            Log in instead
          </Link>
          <Link href="/demo-login" className="font-medium text-accent-orange hover:underline">
            Try the demo
          </Link>
        </div>
      </Card>
    </PageContainer>
  );
}
