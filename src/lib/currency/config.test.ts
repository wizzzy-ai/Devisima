import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { convertCurrencyAmount, formatCurrencyAmount, getCountry } from "./config";

describe("currency localization", () => {
  it("maps supported countries to their official currency", () => {
    assert.equal(getCountry("QA")?.currency, "QAR");
    assert.equal(getCountry("GB")?.currency, "GBP");
    assert.equal(getCountry("NG")?.currency, "NGN");
    assert.equal(getCountry("FR")?.currency, "EUR");
    assert.equal(getCountry("ZZ"), null);
    assert.match(formatCurrencyAmount(25, "QAR", getCountry("QA")!.locale), /ر\.ق/);
    assert.match(formatCurrencyAmount(25, "AED", getCountry("AE")!.locale), /د\.إ/);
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
