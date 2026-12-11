/** Shorter than a real data page's 44, so both lines fit a phone-width page. */
const LINE = 36;

/** The two machine-readable lines, built the way a real data page builds them. */
export function machineLines({
  name,
  handle,
  number,
  stamps,
  cups,
  joined,
}: {
  name: string;
  handle: string;
  number: string;
  stamps: number;
  cups: number;
  joined: string | undefined;
}): string {
  const latin = (s: string) =>
    s
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "<")
      .replace(/^<+|<+$/g, "");
  // Names in Ge'ez script can't go in a machine line, so the handle stands in.
  const holder = latin(name) || latin(handle) || "HOLDER";
  const parts = holder.split("<");
  const surname = parts.length > 1 ? parts.slice(1).join("<") : parts[0];
  const given = parts.length > 1 ? parts[0] : "";
  const first = `P<ETH${surname}<<${given}`.padEnd(LINE, "<").slice(0, LINE);
  const date = joined ? joined.slice(2, 10).replace(/-/g, "") : "000000";
  const second = `${number}<${stamps}S<${cups}C<${date}`.padEnd(LINE, "<").slice(0, LINE);
  return `${first}\n${second}`;
}
