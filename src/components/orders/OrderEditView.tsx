"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { getOrder } from "@/api/orders";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { OrderAgreementForm } from "@/components/orders/OrderAgreementForm";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { formatDate } from "@/lib/format";
import type { Order } from "@/types";

type LoadState = "loading" | "ready" | "not_found" | "forbidden" | "error";

export function OrderEditView() {
  const params = useParams<{ id: string }>();

  return (
    <RoleGuard allowedRoles={["seller"]}>
      <OrderEditContent key={params.id} id={params.id} />
    </RoleGuard>
  );
}

function OrderEditContent({ id }: { id: string }) {
  const router = useRouter();
  const { user } = useCurrentUser();
  const [order, setOrder] = useState<Order | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getOrder(id)
      .then((orderData) => {
        if (cancelled) {
          return;
        }

        setOrder(orderData);
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        if (error instanceof ApiError) {
          if (error.status === 401) {
            router.replace("/login");
            return;
          }

          if (error.status === 404) {
            setLoadState("not_found");
            return;
          }

          if (error.status === 403) {
            setLoadState("forbidden");
            return;
          }
        }

        setErrorMessage(
          error instanceof Error ? error.message : "Something went wrong.",
        );
        setLoadState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [id, reloadToken, router]);

  function handleRetry() {
    setLoadState("loading");
    setErrorMessage(null);
    setReloadToken((token) => token + 1);
  }

  if (!user) {
    return null;
  }

  if (loadState === "loading") {
    return (
      <PageContainer className="max-w-6xl! py-10 sm:py-14">
        <SkeletonRows label="Loading the draft…" rows={4} />
      </PageContainer>
    );
  }

  if (loadState === "not_found") {
    return (
      <PageContainer width="narrow" className="py-10 sm:py-14">
        <Card className="space-y-4">
          <h1 className="text-xl font-medium text-ink-900">
            Order not found
          </h1>
          <Link
            href="/orders"
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            Back to orders
          </Link>
        </Card>
      </PageContainer>
    );
  }

  if (loadState === "forbidden") {
    return (
      <PageContainer width="narrow" className="py-10 sm:py-14">
        <Card className="space-y-4">
          <h1 className="text-xl font-medium text-ink-900">Not allowed</h1>
          <p className="text-sm leading-6 text-ink-700">
            This order belongs to another seller, so you cannot edit it.
          </p>
          <Link
            href="/orders"
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            Back to orders
          </Link>
        </Card>
      </PageContainer>
    );
  }

  if (loadState === "error" || !order) {
    return (
      <PageContainer width="narrow" className="py-10 sm:py-14">
        <ErrorPanel
          title="Could not load this draft"
          headingLevel="h1"
          actions={
            <Button variant="outline" size="sm" onClick={handleRetry}>
              Try again
            </Button>
          }
        >
          {errorMessage}
        </ErrorPanel>
      </PageContainer>
    );
  }

  if (order.sellerId !== user.id || order.status !== "draft") {
    return (
      <PageContainer width="narrow" className="py-10 sm:py-14">
        <Card className="space-y-4">
          <div className="space-y-2">
            <h1 className="text-xl font-medium text-ink-900">
              Only drafts can be edited
            </h1>
            <p className="text-sm leading-6 text-ink-700">
              {order.reference} is currently {order.status.replaceAll("_", " ")}
              . You can review it on the order page.
            </p>
          </div>
          <Link
            href={`/orders/${order.id}`}
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            Back to the order
          </Link>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="max-w-6xl! space-y-10 py-10 sm:py-14">
      <PageHeader
        title="Edit agreement"
        back={{ href: `/orders/${order.id}`, label: "Back to the order" }}
      >
        <p>
          Draft {order.reference} · created {formatDate(order.createdAt)}
        </p>
      </PageHeader>

      <OrderAgreementForm mode="edit" order={order} />
    </PageContainer>
  );
}
