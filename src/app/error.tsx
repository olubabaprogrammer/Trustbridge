"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonStyles } from "@/components/ui/Button";
import { NoticePage } from "@/components/ui/NoticePage";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <NoticePage
      title="This page stopped working"
      actions={
        <>
          <Button size="lg" onClick={() => retry()}>
            Try again
          </Button>
          <Link
            href="/dashboard"
            className={buttonStyles({ variant: "outline", size: "lg" })}
          >
            Go to dashboard
          </Link>
        </>
      }
    >
      Something went wrong on our side. Try again, or go back to your dashboard.
    </NoticePage>
  );
}
