import { beforeEach, describe, expect, it, vi } from "vitest";
import { captureAttribution, getAttribution, sourceFromUtm } from "./attribution.js";

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("sessionStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
});

describe("ad attribution", () => {
  it("keeps the campaign after the visitor moves to another page", () => {
    captureAttribution("?utm_source=meta_ads&utm_campaign=launch");
    captureAttribution("");
    expect(getAttribution()).toEqual({ utmSource: "meta_ads", utmCampaign: "launch" });
  });

  it("maps ad links to the right lead source", () => {
    expect(sourceFromUtm("meta_ads")).toBe("META_ADS");
    expect(sourceFromUtm("Google")).toBe("GOOGLE_ADS");
    expect(sourceFromUtm("qr_code")).toBe("QR_CODE");
    expect(sourceFromUtm("newsletter")).toBeUndefined();
    expect(sourceFromUtm(undefined)).toBeUndefined();
  });

  it("survives blocked storage", () => {
    vi.stubGlobal("sessionStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    expect(() => captureAttribution("?utm_source=x")).not.toThrow();
    expect(getAttribution()).toEqual({});
  });
});
