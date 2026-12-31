import type { Metadata } from "next";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/Button";
import { NoticePage } from "@/components/ui/NoticePage";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <NoticePage
      title="Page not found"
      actions={
        <>
          <Link href="/dashboard" className={buttonStyles({ size: "lg" })}>
            Go to dashboard
          </Link>
          <Link
            href="/sellers"
            className={buttonStyles({ variant: "outline", size: "lg" })}
          >
            Browse sellers
          </Link>
        </>
      }
    >
      The link may be old or mistyped. Check the address, or carry on from one
      of these pages.
    </NoticePage>
  );
}
