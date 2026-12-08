const ANNOUNCEMENT =
  "Simulated payment, no real money. TrustBridge is a portfolio demo.";

function TickerGroup() {
  return (
    <span className="flex shrink-0 items-center">
      {Array.from({ length: 4 }).map((_, index) => (
        <span
          key={index}
          className="t-label flex items-center gap-4 whitespace-nowrap px-4"
        >
          <span>{ANNOUNCEMENT}</span>
          <span aria-hidden="true">✦</span>
        </span>
      ))}
    </span>
  );
}

export function AnnouncementBar() {
  return (
    <div className="relative overflow-hidden bg-ink text-lichen">
      <p className="sr-only">{ANNOUNCEMENT}</p>

      {/* Single static line for reduced motion */}
      <div aria-hidden="true" className="hidden motion-reduce:block">
        <p className="t-label px-4 py-2 text-center">{ANNOUNCEMENT}</p>
      </div>

      {/* Scrolling ticker: two identical halves for a seamless loop */}
      <div aria-hidden="true" className="motion-reduce:hidden">
        <div className="animate-ticker flex w-max py-2">
          <TickerGroup />
          <TickerGroup />
        </div>
      </div>
    </div>
  );
}
