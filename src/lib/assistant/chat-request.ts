import { z } from "zod";

export const assistantChatRequestSchema = z.object({
  pagePath: z.string().max(256).nullish().transform((path) => path ?? "/"),
  conversationId: z.string().min(1).max(64).nullish(),
  temporary: z.boolean().optional().default(false),
  replaceLast: z.object({
    operation: z.enum(["regenerate", "edit"]),
    previousUserContent: z.string().trim().min(1).max(2000),
  }).optional(),
  discovery: z.object({ personalize: z.boolean().optional(), trackSearch: z.boolean().optional() }).optional(),
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1, "Enter a message before sending.").max(8000, "A conversation message is too long. Start a new conversation."),
  })).min(1).max(12),
}).refine((input) => input.messages[input.messages.length - 1]?.role === "user", {
  message: "Send a user message to continue.",
}).refine((input) => (input.messages[input.messages.length - 1]?.content.length ?? 0) <= 2000, {
  message: "Your latest message must be 2,000 characters or fewer.",
}).refine((input) => !input.discovery || (input.messages.at(-1)?.content.length ?? 0) <= 1200, {
  message: "Product searches must be 1,200 characters or fewer.",
}).refine((input) => !input.discovery || (input.messages.at(-1)?.content.length ?? 0) >= 2, {
  message: "Describe the product you want to find.",
}).refine((input) => !(input.temporary && input.conversationId), {
  message: "Temporary chats cannot continue a saved conversation.",
  path: ["conversationId"],
}).refine((input) => !input.replaceLast || (Boolean(input.conversationId) && !input.temporary), {
  message: "Editing or regenerating requires a saved conversation.",
  path: ["replaceLast"],
}).refine((input) => input.replaceLast?.operation !== "regenerate" || input.replaceLast.previousUserContent === input.messages.at(-1)?.content, {
  message: "Regenerating must use the original user message.",
  path: ["replaceLast"],
});

export type AssistantChatMessage = z.infer<typeof assistantChatRequestSchema>["messages"][number];

export function limitAssistantChatHistory(messages: AssistantChatMessage[]) {
  const recent: AssistantChatMessage[] = [];
  let totalCharacters = 0;
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index];
    if (totalCharacters + message.content.length > 8000) break;
    recent.unshift(message);
    totalCharacters += message.content.length;
  }
  return recent;
}
