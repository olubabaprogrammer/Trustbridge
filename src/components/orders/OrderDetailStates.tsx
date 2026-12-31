import Link from "next/link";
import { Button, buttonStyles } from "@/components/ui/Button";
import { ErrorPanel } from "@/components/ui/ErrorPanel";
import { NoticePage } from "@/components/ui/NoticePage";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageSkeleton } from "@/components/ui/Skeleton";

const backToOrders = (
  <Link href="/orders" className={buttonStyles({ size: "lg" })}>
    Back to orders
  </Link>
);

export function OrderDetailLoading() {
  return <PageSkeleton label="Loading order…" />;
}

export function OrderDetailNotFound() {
  return (
    <NoticePage title="Order not found" actions={backToOrders}>
      There is no order at this address. Check the link, or find the order in
      your list.
    </NoticePage>
  );
}

export function OrderDetailForbidden() {
  return (
    <NoticePage title="This order is private" actions={backToOrders}>
      It belongs to another buyer and seller, so you cannot open it from this
      account.
    </NoticePage>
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
    <PageContainer width="narrow">
      <ErrorPanel
        title="Could not load this order"
        headingLevel="h1"
        actions={
          <Button variant="outline" size="lg" onClick={onRetry}>
            Try again
          </Button>
        }
      >
        {errorMessage}
      </ErrorPanel>
    </PageContainer>
  );
}
