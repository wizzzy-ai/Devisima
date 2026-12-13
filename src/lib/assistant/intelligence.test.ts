import assert from "node:assert/strict";
import { test } from "node:test";
import { assistantChatRequestSchema, limitAssistantChatHistory } from "./chat-request";
import { readAssistantJson } from "./request-body";
import { listingFields, listingLimits } from "./intelligence-types";
import { productDraftSchema } from "../products/validation";

function jsonRequest(body: string, headers: Record<string, string> = {}) {
  return new Request("https://devisima.example/api/ai/intelligence", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

test("AI requests bound the streamed body in bytes and preserve multilingual text", async () => {
  const body = JSON.stringify({ question: "¿Funciona con Vue? 你好" });
  const bytes = new TextEncoder().encode(body).byteLength;
  assert.deepEqual(await readAssistantJson(jsonRequest(body), bytes), JSON.parse(body));
  assert.equal(await readAssistantJson(jsonRequest(body), bytes - 1), null);
  assert.equal(await readAssistantJson(jsonRequest("{"), bytes), null);
});

test("AI request body rejects cross-site or non-JSON submissions", async () => {
  assert.equal(await readAssistantJson(jsonRequest("{}", { "sec-fetch-site": "cross-site" }), 64), null);
  assert.equal(await readAssistantJson(jsonRequest("{}", { "content-type": "text/plain" }), 64), null);
});

test("conversation history preserves recent turns within the provider input budget", () => {
  const oldest = { role: "user" as const, content: "old".repeat(2200) };
  const reply = { role: "assistant" as const, content: "listed answer" };
  const question = { role: "user" as const, content: "what about the license?".repeat(70) };
  assert.deepEqual(limitAssistantChatHistory([oldest, reply, question]), [reply, question]);
  assert.equal(assistantChatRequestSchema.safeParse({ messages: [reply] }).success, false);
  assert.equal(assistantChatRequestSchema.safeParse({ messages: [question] }).success, true);
});

test("SEO and documentation suggestions use the same limits as product drafts", () => {
  const fields = ["seoTitle", "seoDescription", "documentationSummary"] as const;
  for (const field of fields) {
    const schema = productDraftSchema.shape[field];
    assert.ok(listingFields[field]);
    assert.equal(schema.parse(undefined), undefined);
    assert.equal(schema.parse(""), "");
    assert.equal(schema.safeParse("x".repeat(listingLimits[field])).success, true);
    assert.equal(schema.safeParse("x".repeat(listingLimits[field] + 1)).success, false);
  }
});
