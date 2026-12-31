export type Wash = "strong" | "soft" | "faint" | "plain";

const strong = ["/login", "/signup", "/demo-login"];
const soft = ["/sellers", "/seller", "/orders/new"];

/**
 * How visible the mint gradient is. Sign-in pages are the clearest; pages full
 * of orders, money and evidence stay almost plain. The dashboard is
 * white, like the landing sections, so its mint card leads. Null on the landing
 * page.
 */
export function washFor(pathname: string): Wash | null {
  if (pathname === "/") {
    return null;
  }

  const within = (paths: string[]) =>
    paths.some((path) => pathname === path || pathname.startsWith(`${path}/`));

  if (within(["/dashboard"])) return "plain";
  if (within(strong)) return "strong";
  if (within(soft)) return "soft";
  return "faint";
}
