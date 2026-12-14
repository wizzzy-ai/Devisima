import assert from "node:assert/strict";
import { test } from "node:test";
import { assistantChatRequestSchema, limitAssistantChatHistory } from "./chat-request";
import { readAssistantJson } from "./request-body";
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

test("the workspace sends explicit product searches with their own input limit", () => {
  const discovery = { personalize: true, trackSearch: false };
  const payload = { pagePath: "/ai", discovery, messages: [{ role: "user", content: "A Vue starter kit" }] };
  assert.deepEqual(assistantChatRequestSchema.parse(payload).discovery, discovery);
  assert.equal(assistantChatRequestSchema.safeParse({ ...payload, messages: [{ role: "user", content: "x".repeat(1201) }] }).success, false);
  assert.equal(assistantChatRequestSchema.safeParse({ ...payload, discovery: undefined, messages: [{ role: "user", content: "x".repeat(1201) }] }).success, true);
});

test("temporary chats are isolated from saved conversation IDs", () => {
  const request = { messages: [{ role: "user" as const, content: "Help me plan a project." }] };
  assert.equal(assistantChatRequestSchema.parse(request).temporary, false);
  assert.equal(assistantChatRequestSchema.parse({ ...request, temporary: true }).temporary, true);
  assert.equal(assistantChatRequestSchema.safeParse({ ...request, temporary: true, conversationId: "saved-chat" }).success, false);
});

test("editing or regenerating requires the latest saved user message", () => {
  const savedChat = {
    conversationId: "saved-chat",
    messages: [{ role: "user" as const, content: "An edited question" }],
  };
  assert.equal(assistantChatRequestSchema.safeParse({
    ...savedChat,
    replaceLast: { operation: "edit", previousUserContent: "Original question" },
  }).success, true);
  assert.equal(assistantChatRequestSchema.safeParse({
    ...savedChat,
    replaceLast: { operation: "regenerate", previousUserContent: "Original question" },
  }).success, false);
  assert.equal(assistantChatRequestSchema.safeParse({
    messages: savedChat.messages,
    replaceLast: { operation: "edit", previousUserContent: "Original question" },
  }).success, false);
});

test("product drafts accept optional documentation and legacy SEO metadata within their limits", () => {
  const fields = [["seoTitle", 70], ["seoDescription", 160], ["documentationSummary", 4000]] as const;
  for (const [field, limit] of fields) {
    const schema = productDraftSchema.shape[field];
    assert.equal(schema.parse(undefined), undefined);
    assert.equal(schema.parse(""), "");
    assert.equal(schema.safeParse("x".repeat(limit)).success, true);
    assert.equal(schema.safeParse("x".repeat(limit + 1)).success, false);
  }
});
