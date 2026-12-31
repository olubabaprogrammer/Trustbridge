import { formatCurrency } from "@/lib/format";

/** Large serif money figure. The serif has no naira sign, so that stays sans. */
export function MoneyFigure({
  amountKobo,
  currency = "NGN",
}: {
  amountKobo: number;
  currency?: string;
}) {
  const [, sign, digits] =
    /^(\D*)(.*)$/.exec(formatCurrency(amountKobo, currency)) ?? [];

  return (
    <>
      <span className="mr-1 text-[0.62em]">{sign}</span>
      <span className="font-serif italic tracking-[-0.02em]">{digits}</span>
    </>
  );
}
