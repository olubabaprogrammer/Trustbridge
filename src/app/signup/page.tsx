"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { UpRightArrow } from "@/components/landing/Icons";
import { signup } from "@/api/auth";
import { ApiError } from "@/api/client";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { CutCard } from "@/components/ui/CutCard";
import { textLink } from "@/components/ui/DisplayTitle";
import { Input } from "@/components/ui/Input";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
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
    <PageContainer className="space-y-10 lg:space-y-14">
      <PageHeader title="Create an account">
        <p>
          Real accounts are separate from the demo. All payments are simulated;
          no real money moves.
        </p>
      </PageHeader>

      <div className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-12">
        <div className="min-w-0 max-w-xl space-y-6 lg:col-span-6">
        <Alert variant="warning">
          Do not reuse a password from another site. Business name, category and
          location are public on your seller profile.
        </Alert>

        {error ? <Alert variant="error">{error}</Alert> : null}

        <form className="space-y-5" onSubmit={handleSubmit} noValidate>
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
            <div className="space-y-4 border-t border-line pt-6">
              <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">
                Public business details
              </h2>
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
            size="lg"
            className="w-full"
          >
            {submitting ? "Creating account…" : "Create account"}
          </Button>
        </form>

        <p className="text-base text-ink-600">
            Already have an account?{" "}
            <Link href="/login" className={`${textLink} inline-block`}>
              Log in instead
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
