// Turns a task's plain description into parts that are easy to read. The text
// itself stays plain, so it can still be typed and edited anywhere.

export type Link = { url: string; label: string };

export type Part =
  | { type: "heading"; text: string }
  | { type: "text"; text: string }
  /** Something to read or do, such as "Read: A title (5 minutes)". */
  | {
      type: "pick";
      label: string;
      title: string;
      detail: string;
      text: string;
      url: string | null;
    };

export type Notes = {
  parts: Part[];
  /** What Claude was asked to find, from a line that starts with "Claude:". */
  request: string | null;
};

const REQUEST = /^claude:\s*(.+)$/i;
const HEADING = /^(claude['’]s picks for .+?):?$/i;
const PICK = /^(news|read|watch|listen|try):\s*(\S.*)$/i;
const LINK = /https?:\/\/[^\s<>"]+/gi;

export function parseNotes(description: string): Notes {
  const lines = description.split(/\r?\n/).map((line) => line.trimEnd());
  const request =
    lines.map((l) => l.match(REQUEST)?.[1].trim()).find(Boolean) ?? null;
  const parts = lines
    .filter((line) => !REQUEST.test(line))
    .join("\n")
    .split(/\n{2,}/)
    .map((block) => block.replace(/^\n+|\n+$/g, ""))
    .filter((block) => block.trim())
    .map(parsePart);
  return { parts, request };
}

function parsePart(block: string): Part {
  const heading = block.match(HEADING);
  if (heading) return { type: "heading", text: heading[1] };

  const [first, ...rest] = block.split("\n");
  const pick = first.match(PICK);
  if (!pick) return { type: "text", text: block };

  const linkLine = rest.find((line) => {
    const [link, ...more] = splitLinks(line.trim());
    return typeof link === "object" && more.length === 0;
  });
  const [, title, detail = ""] = pick[2].match(/^(.*\S)\s+\(([^()]+)\)$/) ?? [
    "",
    pick[2],
  ];
  return {
    type: "pick",
    label: pick[1][0].toUpperCase() + pick[1].slice(1).toLowerCase(),
    title,
    detail,
    text: rest.filter((line) => line !== linkLine).join("\n"),
    url: linkLine?.trim() ?? null,
  };
}

/** Separates web links from the text around them. */
export function splitLinks(text: string): (string | Link)[] {
  const pieces: (string | Link)[] = [];
  let end = 0;
  for (const match of text.matchAll(LINK)) {
    // A full stop or bracket right after a link belongs to the sentence.
    const url = match[0].replace(/[.,;:!?)\]'’]+$/, "");
    if (!URL.canParse(url)) continue;
    if (match.index > end) pieces.push(text.slice(end, match.index));
    pieces.push({ url, label: labelFor(url) });
    end = match.index + url.length;
  }
  if (end < text.length) pieces.push(text.slice(end));
  return pieces;
}

function labelFor(url: string): string {
  const { hostname, pathname, search } = new URL(url);
  const path = pathname === "/" ? "" : pathname;
  return hostname.replace(/^www\./, "") + path + search;
}

/** Just the site, such as "youtube.com". */
export function siteOf(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "");
}

/** A short version for the lists and the calendar. */
export function previewOf(description: string): string {
  const { parts, request } = parseNotes(description);
  const heading = parts.find((part) => part.type === "heading");
  const notes = parts.filter((part) => part.type === "text");
  return (
    [...notes, ...(heading ? [heading] : [])]
      .map((part) => part.text)
      .join("\n") ||
    parts.map((p) => (p.type === "pick" ? p.title : p.text)).join("\n") ||
    (request ? `Claude will look for: ${request}` : "")
  );
}
