import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";

export function OrderDetailLoading() {
  return (
    <PageContainer width="narrow" className="py-10 sm:py-14">
      <Card className="text-sm text-ink-700" role="status">
        Loading order…
      </Card>
    </PageContainer>
  );
}

export function OrderDetailNotFound() {
  return (
    <PageContainer width="narrow" className="py-10 sm:py-14">
      <Card className="space-y-4">
        <Badge variant="danger">404</Badge>
        <div className="space-y-2">
          <h1 className="text-xl font-medium text-ink-900">
            Order not found
          </h1>
          <p className="text-sm leading-6 text-ink-700">
            That order does not exist in the demo data. Check the link or
            return to the order list.
          </p>
        </div>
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

export function OrderDetailForbidden() {
  return (
    <PageContainer width="narrow" className="py-10 sm:py-14">
      <Card className="space-y-4">
        <Badge variant="danger">403</Badge>
        <div className="space-y-2">
          <h1 className="text-xl font-medium text-ink-900">
            Not allowed
          </h1>
          <p className="text-sm leading-6 text-ink-700">
            This order belongs to another buyer or seller, so your demo role
            cannot view it. Switch demo users if you want to explore a
            different role.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/login"
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            Switch user
          </Link>
          <Link href="/orders" className={buttonStyles({ size: "sm" })}>
            Back to orders
          </Link>
        </div>
      </Card>
    </PageContainer>
  );
}

export function OrderDetailError({
  errorMessage,
  onRetry,
}: {
  errorMessage: string | null;
  onRetry: () => void;
}) {
  return (
    <PageContainer width="narrow" className="py-10 sm:py-14">
      <Card className="space-y-3 border-danger-600/30">
        <div>
          <h1 className="text-xl font-medium text-ink-900">
            Could not load this order
          </h1>
          <p className="mt-1 text-sm text-ink-700">{errorMessage}</p>
        </div>
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      </Card>
    </PageContainer>
  );
}
