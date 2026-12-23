import { describe, expect, it } from "vitest";
import { BUSINESS, whatsappUrl } from "./business.js";

describe("business details", () => {
  it("shows the same number it dials", () => {
    expect(BUSINESS.phoneDisplay.replace(/\s/g, "")).toBe(BUSINESS.phoneE164);
  });
  it("builds a WhatsApp link with an encoded message", () => {
    expect(whatsappUrl("Hello & welcome")).toBe("https://wa.me/919248028888?text=Hello%20%26%20welcome");
  });
});
