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
import { NoticePage } from "@/components/ui/NoticePage";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageSkeleton } from "@/components/ui/Skeleton";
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
          error instanceof ApiError ? error.message : "Check your connection and try again.",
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
      <PageSkeleton label="Loading the draft…" />
    );
  }

  if (loadState === "not_found") {
    return (
      <PageContainer width="narrow">
        <Card className="space-y-4">
          <h1 className="text-xl font-medium text-ink-900">
            Order not found
          </h1>
          <Link
            href="/orders"
            className={buttonStyles({ variant: "outline", size: "lg" })}
          >
            Back to orders
          </Link>
        </Card>
      </PageContainer>
    );
  }

  if (loadState === "forbidden") {
    return (
      <NoticePage
        title="This order is private"
        actions={
          <Link href="/orders" className={buttonStyles({ size: "lg" })}>
            Back to orders
          </Link>
        }
      >
        This order belongs to another seller, so you cannot edit it.
      </NoticePage>
    );
  }

  if (loadState === "error" || !order) {
    return (
      <PageContainer width="narrow">
        <ErrorPanel
          title="Could not load this draft"
          headingLevel="h1"
          actions={
            <Button variant="outline" size="lg" onClick={handleRetry}>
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
      <NoticePage
        title="Only drafts can be edited"
        actions={
          <Link href={`/orders/${order.id}`} className={buttonStyles({ size: "lg" })}>
            Back to the order
          </Link>
        }
      >
        {order.reference} is now {order.status.replaceAll("_", " ")}. You can
        review it on the order page.
      </NoticePage>
    );
  }

  return (
    <PageContainer className="space-y-10">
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
