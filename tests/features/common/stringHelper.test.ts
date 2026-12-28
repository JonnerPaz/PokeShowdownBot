import { describe, expect, it } from "vitest";

import { escapeHtml } from "../../../src/features/common/stringHelper.js";
import { validateTelegramHtml } from "../../harness/mockTelegramClient.js";

describe("escapeHtml", () => {
  it("escapes &, <, and > while preserving underscores, asterisks, and emojis", () => {
    expect(escapeHtml("Ash_Ketchum <3 & *Pikachu* ⚡")).toBe(
      "Ash_Ketchum &lt;3 &amp; *Pikachu* ⚡",
    );
  });

  it("handles empty strings and multiple occurrences", () => {
    expect(escapeHtml("")).toBe("");
    expect(escapeHtml("<script>&</script>")).toBe("&lt;script&gt;&amp;&lt;/script&gt;");
  });
});

describe("validateTelegramHtml", () => {
  it("accepts valid nested Telegram HTML and expandable blockquotes", () => {
    const valid =
      '<b>Title</b>\n<blockquote expandable><i>Lore</i> &amp; <code>HP: 100</code></blockquote>\n<a href="https://example.com">Link</a>';
    expect(validateTelegramHtml(valid)).toBeNull();
  });

  it("rejects unclosed tags", () => {
    expect(validateTelegramHtml("<b>Bold without close")).not.toBeNull();
  });

  it("rejects mismatched closing tags", () => {
    expect(validateTelegramHtml("<b><i>Wrong</b></i>")).not.toBeNull();
  });

  it("rejects unescaped < characters and unsupported tags", () => {
    expect(validateTelegramHtml("HP < 50")).not.toBeNull();
    expect(validateTelegramHtml("<div>Not allowed</div>")).not.toBeNull();
  });
});
