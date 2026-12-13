import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { convertCurrencyAmount, formatCurrencyAmount, getCountry, getVisitorCountry } from "./config";

describe("currency localization", () => {
  it("maps supported countries to their official currency", () => {
    assert.equal(getCountry("QA")?.currency, "QAR");
    assert.equal(getCountry("GB")?.currency, "GBP");
    assert.equal(getCountry("NG")?.currency, "NGN");
    assert.equal(getCountry("FR")?.currency, "EUR");
    assert.equal(getCountry("BJ")?.currency, "XOF");
    assert.equal(getCountry("CM")?.currency, "XAF");
    assert.equal(getCountry("KW")?.currency, "KWD");
    assert.equal(getCountry("ZW")?.currency, "ZWG");
    assert.equal(getCountry("ZZ"), null);
    assert.match(formatCurrencyAmount(25, "QAR", getCountry("QA")!.locale), /ر\.ق/);
    assert.match(formatCurrencyAmount(25, "AED", getCountry("AE")!.locale), /د\.إ/);
  });

  it("uses the current visitor country regardless of an old currency cookie", () => {
    const headers = new Headers({ cookie: "devisima-country=NG", "x-vercel-ip-country": "gb" });
    assert.equal(getVisitorCountry(headers).currency, "GBP");
    headers.set("x-vercel-ip-country", "NG");
    headers.set("cookie", "devisima-country=GB");
    assert.equal(getVisitorCountry(headers).currency, "NGN");
  });

  it("uses alternate geolocation headers before falling back to Nigeria", () => {
    const headers = new Headers({ "x-vercel-ip-country": "ZZ", "cf-ipcountry": "CA" });
    assert.equal(getVisitorCountry(headers).currency, "CAD");
    headers.delete("cf-ipcountry");
    assert.equal(getVisitorCountry(headers).currency, "NGN");
  });

  it("converts from the original price currency without chaining conversions", () => {
    const rates = { NGN: "1", USD: "0.0007", QAR: "0.025" };
    assert.equal(convertCurrencyAmount(1000, "NGN", "USD", rates), 0.7);
    assert.equal(convertCurrencyAmount(1000, "NGN", "QAR", rates), 25);
    assert.equal(convertCurrencyAmount(100, "USD", "QAR", rates), 3571.43);
  });

  it("rounds to the target currency's minor unit and rejects unavailable rates", () => {
    assert.equal(convertCurrencyAmount(1, "NGN", "USD", { NGN: "1", USD: "0.005" }), 0.01);
    assert.equal(convertCurrencyAmount(100, "NGN", "USD", { NGN: "1" }), null);
    assert.equal(convertCurrencyAmount(100, "XYZ", "USD", { NGN: "1", USD: "1" }), null);
    assert.equal(convertCurrencyAmount(Number.MAX_SAFE_INTEGER + 1, "NGN", "USD", { NGN: "1", USD: "1" }), null);
  });
});
