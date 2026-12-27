import { expect, it } from "vitest";
import { linksIn } from "./links";

it("finds links, once each, without the punctuation after them", () => {
  const text = `Read https://www.example.com/a?b=1, then (https://youtu.be/xyz).
https://youtu.be/xyz and https://example.org/`;
  expect(linksIn(text)).toEqual([
    { url: "https://www.example.com/a?b=1", label: "example.com/a?b=1" },
    { url: "https://youtu.be/xyz", label: "youtu.be/xyz" },
    { url: "https://example.org/", label: "example.org" },
  ]);
});

it("ignores text that isn't a web link", () => {
  expect(linksIn("javascript:alert(1) example.com https://")).toEqual([]);
});
