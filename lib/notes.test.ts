import { describe, expect, it } from "vitest";
import { parseNotes, previewOf, splitLinks } from "./notes";

const picks = `My own note

Claude: the latest AI news

Claude's picks for Sunday 27 December:

Read: Seven tools (2026) (Example, 5 minutes)
Why it is worth it.
https://www.example.com/a

Try: Ask one question.`;

describe("reading a description", () => {
  it("separates notes, the request and the picks", () => {
    expect(parseNotes(picks)).toEqual({
      request: "the latest AI news",
      parts: [
        { type: "text", text: "My own note" },
        { type: "heading", text: "Claude's picks for Sunday 27 December" },
        {
          type: "pick",
          label: "Read",
          title: "Seven tools (2026)",
          detail: "Example, 5 minutes",
          text: "Why it is worth it.",
          url: "https://www.example.com/a",
        },
        {
          type: "pick",
          label: "Try",
          title: "Ask one question.",
          detail: "",
          text: "",
          url: null,
        },
      ],
    });
  });

  it("keeps ordinary notes as they were typed", () => {
    const text = "1. Warm up\n   slowly\n2. Run";
    expect(parseNotes(`\n${text}\n\n\nStretch\n`)).toEqual({
      request: null,
      parts: [
        { type: "text", text },
        { type: "text", text: "Stretch" },
      ],
    });
    expect(parseNotes("  \n").parts).toEqual([]);
  });
});

describe("previews", () => {
  it.each([
    [picks, "My own note\nClaude's picks for Sunday 27 December"],
    ["Bring water", "Bring water"],
    ["Read: Chapter 2", "Chapter 2"],
    ["Claude: AI news", "Claude will look for: AI news"],
    ["", ""],
  ])("are short", (text, preview) => {
    expect(previewOf(text)).toBe(preview);
  });
});

describe("links", () => {
  it("leave out the punctuation after them", () => {
    expect(
      splitLinks("See https://www.example.com/a?b=1, (https://youtu.be/x)."),
    ).toEqual([
      "See ",
      { url: "https://www.example.com/a?b=1", label: "example.com/a?b=1" },
      ", (",
      { url: "https://youtu.be/x", label: "youtu.be/x" },
      ").",
    ]);
  });
  it("are only web addresses", () => {
    const text = "javascript:alert(1) example.com https://";
    expect(splitLinks(text)).toEqual([text]);
  });
});
