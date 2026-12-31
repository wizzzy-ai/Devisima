export type MarketplaceTagRecord = {
  tag: string;
  categoryId: string;
  categorySlug: string;
  productType: string;
  subtypeKey: string | null;
  count: number;
};

export type TagSuggestionSource = "category" | "subtype" | "type" | "details" | "metadata" | "marketplace" | "ai";

export type TagSuggestion = {
  tag: string;
  source: TagSuggestionSource;
  score: number;
};

export type TagSuggestionContext = {
  category?: { id?: string | null; slug?: string | null; name?: string | null } | null;
  productType?: string | null;
  subtypeKey?: string | null;
  subtypeLabel?: string | null;
  selectedTags?: readonly string[];
  title?: string;
  shortDescription?: string;
  description?: string;
  framework?: string;
  technologies?: string | readonly string[];
  features?: string | readonly string[];
  requirements?: string | readonly string[];
  attributes?: Record<string, unknown> | null;
  licenseType?: string | null;
  demoUrl?: string | null;
  videoUrl?: string | null;
  documentationUrl?: string | null;
  documentationSummary?: string | null;
  marketplaceTags?: readonly MarketplaceTagRecord[];
};

export const MARKETPLACE_TAG_MAX_LENGTH = 80;
export const MARKETPLACE_TAG_MAX_ITEMS = 20;

export function normalizeMarketplaceTag(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .trim()
    .replace(/^#+/, "")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .slice(0, MARKETPLACE_TAG_MAX_LENGTH)
    .trim();
}

export function normalizeProductTags(values: readonly unknown[]): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const value of values) {
    const parts = typeof value === "string" ? value.split(/[,;\n]+/) : [value];
    for (const part of parts) {
      const tag = normalizeMarketplaceTag(part);
      const key = tagSearchKey(tag);
      if (!tag || !key || seen.has(key)) continue;
      seen.add(key);
      tags.push(tag);
      if (tags.length >= MARKETPLACE_TAG_MAX_ITEMS) return tags;
    }
  }
  return tags;
}

export function tagSearchKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9+#]+/g, "");
}

export function summarizeMarketplaceTags(records: readonly MarketplaceTagRecord[], limit = 60) {
  const totals = new Map<string, { tag: string; count: number }>();
  for (const record of records) {
    const tag = normalizeMarketplaceTag(record.tag);
    const key = tagSearchKey(tag);
    if (!tag || !key) continue;
    const current = totals.get(key) ?? { tag, count: 0 };
    current.count += Number(record.count) || 0;
    totals.set(key, current);
  }
  return [...totals.values()]
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, limit);
}

const CATEGORY_TAG_DEFAULTS: Record<string, readonly string[]> = {
  "web-applications": ["web application", "saas", "dashboard", "admin panel", "crm", "booking system", "multi-tenant", "authentication"],
  "mobile-applications": ["mobile app", "ios app", "android app", "cross-platform", "app template", "mobile ui"],
  saas: ["saas", "subscription", "multi-tenant", "billing", "analytics", "team management"],
  ecommerce: ["ecommerce", "online store", "shopping cart", "product catalog", "inventory", "payments"],
  "business-systems": ["business system", "workflow", "reporting", "permissions", "integrations", "admin dashboard"],
  "admin-dashboards": ["admin dashboard", "analytics dashboard", "data visualization", "user management", "reporting"],
  "ai-tools": ["ai tool", "automation", "chatbot", "machine learning", "content generation", "recommendations"],
  "marketing-seo": ["marketing", "seo", "email marketing", "landing page", "campaign", "analytics"],
  "finance-accounting": ["finance", "accounting", "invoicing", "payments", "reporting", "budgeting"],
  "education-elearning": ["elearning", "course", "lms", "quiz", "student dashboard", "certificate"],
  "productivity-automation": ["productivity", "automation", "workflow", "task management", "integrations", "templates"],
  "security-privacy": ["security", "privacy", "authentication", "encryption", "compliance", "audit logs"],
  "data-analytics": ["analytics", "dashboard", "reporting", "data visualization", "business intelligence", "metrics"],
  "games-entertainment": ["game", "gaming", "entertainment", "interactive", "gamification", "media"],
  "wordpress-cms": ["wordpress", "cms", "theme", "plugin", "woocommerce", "gutenberg"],
  "cloud-devops": ["devops", "cloud", "deployment", "ci/cd", "infrastructure", "monitoring"],
  "no-code-low-code": ["no-code", "low-code", "automation", "workflow builder", "integrations", "templates"],
  "blockchain-web3": ["web3", "blockchain", "crypto", "wallet", "smart contract", "dapp"],
  "social-media-community": ["social media", "community", "content", "moderation", "engagement", "feed"],
  "customer-support-helpdesk": ["customer support", "helpdesk", "ticketing", "live chat", "knowledge base", "faq"],
  "human-resources-recruiting": ["hr", "recruiting", "ats", "employee management", "onboarding", "payroll"],
  "health-wellness": ["health", "wellness", "telehealth", "patient portal", "booking", "fitness"],
  "real-estate-property": ["real estate", "property", "listings", "crm", "booking", "map search"],
  apis: ["api", "rest api", "webhook", "sdk", "developer tool", "documentation"],
  "developer-tools": ["developer tool", "cli", "library", "sdk", "documentation", "automation"],
  "plugins-extensions": ["plugin", "extension", "integration", "add-on", "marketplace"],
  "ui-kits": ["ui kit", "design system", "component library", "ui components", "design tokens"],
  templates: ["template", "website template", "landing page", "dashboard template", "customizable", "source files"],
  "design-resources": ["design assets", "icons", "illustrations", "mockups", "brand assets", "figma"],
  "audio-video-animation": ["audio", "video", "animation", "stock media", "commercial license", "royalty-free"],
};

const SUBTYPE_TAG_DEFAULTS: Record<string, readonly string[]> = {
  music: ["music", "instrumental", "royalty-free music", "background music", "loops", "stems"],
  "sound-effects": ["sound effects", "sfx", "royalty-free sfx", "audio effects", "foley"],
  voiceover: ["voice over", "voiceover", "narration", "voice pack", "commercial voiceover"],
  footage: ["stock footage", "video clips", "b-roll", "royalty-free footage", "4k footage"],
  "editing-template": ["video template", "editing template", "premiere pro", "after effects", "color grading"],
  "motion-graphics": ["motion graphics", "animated titles", "lower thirds", "social media animation", "explainer"],
  "logo-animation": ["logo animation", "brand animation", "intro animation", "reveal animation", "logo reveal"],
  lottie: ["lottie", "lottie animation", "json animation", "microinteraction", "after effects"],
  "three-d": ["3d animation", "3d assets", "motion design", "render", "blender"],
  "ui-kit": ["ui kit", "design system", "figma ui kit", "component library", "design tokens"],
  "design-template": ["design template", "figma template", "branding template", "social media template", "presentation template"],
};

const CATEGORY_SUBTYPE_TAG_DEFAULTS: Record<string, readonly string[]> = {
  "audio-video-animation:lottie": ["lottiefiles", "microinteraction", "json", "after effects"],
  "audio-video-animation:three-d": ["cinema 4d", "blender", "obj", "fbx"],
};

const PRODUCT_TYPE_TAG_DEFAULTS: Record<string, readonly string[]> = {
  COMPLETE_APPLICATION: ["full-stack", "production-ready", "authentication", "database", "admin panel"],
  BUSINESS_SYSTEM: ["business system", "workflow", "reporting", "permissions", "integrations"],
  SAAS: ["saas", "subscription", "multi-tenant", "billing", "analytics"],
  TEMPLATE: ["template", "customizable", "starter", "source files", "documentation"],
  UI_COMPONENT: ["ui component", "component library", "design system", "reusable", "responsive"],
  STARTER_PROJECT: ["starter kit", "boilerplate", "source code", "documentation", "setup guide"],
  API: ["api", "rest api", "documentation", "sdk", "webhooks"],
  PLUGIN: ["plugin", "extension", "integration", "add-on", "marketplace"],
  AUDIO: ["audio", "sound", "music", "royalty-free", "commercial license"],
  VIDEO: ["video", "footage", "stock video", "b-roll", "commercial license"],
  ANIMATION: ["animation", "motion graphics", "lottie", "3d", "commercial license"],
  DESIGN_ASSET: ["design asset", "figma", "editable source", "commercial license", "mockup"],
};

const KEYWORD_TAGS: ReadonlyArray<{ terms: readonly string[]; tags: readonly string[] }> = [
  { terms: ["saas", "subscription", "recurring"], tags: ["saas", "subscription", "recurring revenue"] },
  { terms: ["booking", "appointment", "reservation", "schedule", "calendar"], tags: ["booking", "appointment scheduling", "reservation system", "calendar"] },
  { terms: ["restaurant", "food", "menu", "delivery", "cafe"], tags: ["restaurant", "food delivery", "menu management", "online ordering"] },
  { terms: ["real estate", "property", "listing", "rent", "tenant"], tags: ["real estate", "property listings", "crm", "map search"] },
  { terms: ["course", "elearning", "education", "student", "quiz", "lms"], tags: ["elearning", "course", "lms", "quiz", "student dashboard"] },
  { terms: ["invoice", "accounting", "finance", "expense", "budget"], tags: ["finance", "invoicing", "accounting", "payments", "reporting"] },
  { terms: ["crm", "customer", "lead", "sales", "pipeline"], tags: ["crm", "sales pipeline", "lead management", "customer management"] },
  { terms: ["dashboard", "analytics", "report", "metric", "data"], tags: ["dashboard", "analytics", "reporting", "data visualization"] },
  { terms: ["ai", "artificial intelligence", "machine learning", "chatbot", "gpt"], tags: ["ai", "automation", "chatbot", "machine learning"] },
  { terms: ["ecommerce", "e-commerce", "store", "shop", "cart", "catalog"], tags: ["ecommerce", "online store", "shopping cart", "product catalog"] },
  { terms: ["portfolio", "blog", "cms", "wordpress"], tags: ["portfolio", "blog", "cms", "content management"] },
  { terms: ["music", "audio", "sound", "beat", "loop", "instrumental"], tags: ["music", "audio", "loop", "instrumental", "sound pack"] },
  { terms: ["video", "footage", "b-roll", "stock"], tags: ["video", "stock footage", "b-roll", "video clips"] },
  { terms: ["animation", "motion", "lottie", "3d"], tags: ["animation", "motion graphics", "lottie", "3d"] },
  { terms: ["ui", "ux", "design", "figma", "component"], tags: ["ui", "ux", "design system", "component library", "figma"] },
  { terms: ["fitness", "health", "wellness", "telehealth", "patient"], tags: ["health", "wellness", "telehealth", "patient portal", "booking"] },
  { terms: ["hr", "recruit", "resume", "candidate", "payroll", "employee"], tags: ["hr", "recruiting", "ats", "employee management", "onboarding"] },
  { terms: ["support", "helpdesk", "ticket", "chat", "knowledge base"], tags: ["customer support", "helpdesk", "ticketing", "live chat", "knowledge base"] },
  { terms: ["marketing", "seo", "email", "campaign", "landing page"], tags: ["marketing", "seo", "email marketing", "campaign", "landing page"] },
  { terms: ["security", "privacy", "authentication", "encryption", "compliance"], tags: ["security", "privacy", "authentication", "encryption", "compliance"] },
  { terms: ["game", "gaming", "entertainment", "gamification"], tags: ["game", "gaming", "entertainment", "gamification"] },
  { terms: ["blockchain", "web3", "crypto", "wallet", "smart contract"], tags: ["web3", "blockchain", "crypto", "wallet", "smart contract"] },
  { terms: ["api", "rest", "webhook", "sdk", "developer"], tags: ["api", "rest api", "webhook", "sdk", "developer tool"] },
  { terms: ["template", "starter", "boilerplate", "source code"], tags: ["template", "starter kit", "boilerplate", "source code"] },
];

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const KEYWORD_MATCHERS = KEYWORD_TAGS.map((entry) => ({
  ...entry,
  pattern: new RegExp(`(^|[^a-z0-9])(?:${entry.terms.map(escapeRegExp).join("|")})(?=$|[^a-z0-9])`, "i"),
}));

const TECHNOLOGY_MATCHERS: ReadonlyArray<{ pattern: RegExp; tags: readonly string[] }> = [
  { pattern: /\breact\s*native\b/i, tags: ["react native"] },
  { pattern: /\bnext\.?js\b/i, tags: ["nextjs"] },
  { pattern: /\bnuxt\.?js\b/i, tags: ["nuxt"] },
  { pattern: /\bvue\.?js\b|\bvue\b/i, tags: ["vue"] },
  { pattern: /\bangular\b/i, tags: ["angular"] },
  { pattern: /\bsvelte(?:kit)?\b/i, tags: ["svelte"] },
  { pattern: /\bremix\b/i, tags: ["remix"] },
  { pattern: /\bastro\b/i, tags: ["astro"] },
  { pattern: /\breact\b/i, tags: ["react"] },
  { pattern: /\btypescript\b/i, tags: ["typescript"] },
  { pattern: /\bjavascript\b/i, tags: ["javascript"] },
  { pattern: /\bnode\.?js\b/i, tags: ["nodejs"] },
  { pattern: /\bpython\b/i, tags: ["python"] },
  { pattern: /\bdjango\b/i, tags: ["django"] },
  { pattern: /\bflask\b/i, tags: ["flask"] },
  { pattern: /\blaravel\b/i, tags: ["laravel"] },
  { pattern: /\bphp\b/i, tags: ["php"] },
  { pattern: /\bwordpress\b/i, tags: ["wordpress"] },
  { pattern: /\bwoocommerce\b/i, tags: ["woocommerce"] },
  { pattern: /\bshopify\b/i, tags: ["shopify"] },
  { pattern: /\bstripe\b/i, tags: ["stripe"] },
  { pattern: /\bpostgres(?:ql)?\b/i, tags: ["postgresql"] },
  { pattern: /\bmysql\b/i, tags: ["mysql"] },
  { pattern: /\bmongo(?:db)?\b/i, tags: ["mongodb"] },
  { pattern: /\bsqlite\b/i, tags: ["sqlite"] },
  { pattern: /\bfirebase\b/i, tags: ["firebase"] },
  { pattern: /\bsupabase\b/i, tags: ["supabase"] },
  { pattern: /\bprisma\b/i, tags: ["prisma"] },
  { pattern: /\bgraphql\b/i, tags: ["graphql"] },
  { pattern: /\brest\s*api\b|\brest\b/i, tags: ["rest api"] },
  { pattern: /\bdocker\b/i, tags: ["docker"] },
  { pattern: /\bkubernetes\b|\bk8s\b/i, tags: ["kubernetes"] },
  { pattern: /\baws\b|amazon web services/i, tags: ["aws"] },
  { pattern: /\bazure\b/i, tags: ["azure"] },
  { pattern: /\bgcp\b|google cloud/i, tags: ["gcp"] },
  { pattern: /\bfigma\b/i, tags: ["figma"] },
  { pattern: /\bphotoshop\b|\badobe photoshop\b/i, tags: ["photoshop"] },
  { pattern: /\bafter\s*effects\b/i, tags: ["after effects"] },
  { pattern: /\blottie\b/i, tags: ["lottie"] },
  { pattern: /\bblender\b/i, tags: ["blender"] },
  { pattern: /\bunity\b/i, tags: ["unity"] },
  { pattern: /\bunreal\b/i, tags: ["unreal engine"] },
  { pattern: /\bgodot\b/i, tags: ["godot"] },
  { pattern: /\bflutter\b/i, tags: ["flutter"] },
  { pattern: /\bionic\b/i, tags: ["ionic"] },
  { pattern: /\btailwind(?:\s*css)?\b/i, tags: ["tailwind css"] },
  { pattern: /\bwebflow\b/i, tags: ["webflow"] },
  { pattern: /\bframer\b/i, tags: ["framer"] },
  { pattern: /\belementor\b/i, tags: ["elementor"] },
];

const METADATA_ATTRIBUTE_KEYS = ["compatibleSoftware", "dependencies", "platforms", "database", "fileFormats", "osVersions"] as const;

function asList(value: string | readonly string[] | undefined): string[] {
  if (Array.isArray(value)) return [...value];
  return typeof value === "string" ? [value] : [];
}

function cleanMetadataTerm(value: string) {
  return value
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b(?:>=|<=|>|<|=|~|\^|v)?\d+(?:\.\d+)*(?:[-+][\w.-]+)?\+?\b/g, " ")
    .replace(/\b(?:or later|or newer|and above)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function metadataTexts(context: TagSuggestionContext): string[] {
  const texts = [context.framework ?? "", ...asList(context.technologies)];
  for (const key of METADATA_ATTRIBUTE_KEYS) {
    const value = context.attributes?.[key];
    if (typeof value === "string") texts.push(value);
  }
  return texts.filter(Boolean);
}

function addCandidate(
  candidates: Map<string, TagSuggestion>,
  value: unknown,
  source: TagSuggestionSource,
  score: number,
) {
  const tag = normalizeMarketplaceTag(value);
  const key = tagSearchKey(tag);
  if (!tag || !key) return;
  const existing = candidates.get(key);
  if (!existing || score > existing.score) candidates.set(key, { tag, source, score });
}

function addAll(candidates: Map<string, TagSuggestion>, values: readonly string[], source: TagSuggestionSource, score: number) {
  for (const value of values) addCandidate(candidates, value, source, score);
}

function slugLabel(value: string | null | undefined) {
  return (value ?? "").split(/[-_]/g).filter(Boolean).join(" ");
}

export function buildTagSuggestions(context: TagSuggestionContext, limit = 14): TagSuggestion[] {
  const candidates = new Map<string, TagSuggestion>();
  const categorySlug = context.category?.slug?.trim() ?? "";
  const categoryId = context.category?.id ?? null;
  const productType = context.productType ?? null;
  const subtypeKey = context.subtypeKey?.trim() || null;
  const subtypeLabel = context.subtypeLabel?.trim() || null;

  for (const tag of context.selectedTags ?? []) {
    const normalized = normalizeMarketplaceTag(tag);
    if (normalized) candidates.set(tagSearchKey(normalized), { tag: normalized, source: "category", score: Number.POSITIVE_INFINITY });
  }

  if (categorySlug && CATEGORY_TAG_DEFAULTS[categorySlug]) {
    addAll(candidates, CATEGORY_TAG_DEFAULTS[categorySlug], "category", 100);
    addCandidate(candidates, slugLabel(categorySlug), "category", 58);
  }
  if (categorySlug && subtypeKey) {
    addAll(candidates, CATEGORY_SUBTYPE_TAG_DEFAULTS[`${categorySlug}:${subtypeKey}`] ?? [], "subtype", 125);
  }
  if (subtypeKey && SUBTYPE_TAG_DEFAULTS[subtypeKey]) {
    addAll(candidates, SUBTYPE_TAG_DEFAULTS[subtypeKey], "subtype", 118);
    addCandidate(candidates, slugLabel(subtypeKey), "subtype", 72);
  }
  if (subtypeLabel) {
    for (const matcher of KEYWORD_MATCHERS) {
      if (matcher.pattern.test(subtypeLabel)) addAll(candidates, matcher.tags, "subtype", 108);
    }
  }
  if (productType && PRODUCT_TYPE_TAG_DEFAULTS[productType]) {
    addAll(candidates, PRODUCT_TYPE_TAG_DEFAULTS[productType], "type", 82);
  }

  const detailText = [context.title, context.shortDescription, context.description, ...asList(context.features), ...asList(context.requirements)]
    .filter(Boolean)
    .join("\n");
  for (const matcher of KEYWORD_MATCHERS) {
    if (matcher.pattern.test(detailText)) addAll(candidates, matcher.tags, "details", 88);
  }

  for (const text of metadataTexts(context)) {
    for (const matcher of TECHNOLOGY_MATCHERS) {
      if (matcher.pattern.test(text)) addAll(candidates, matcher.tags, "metadata", 112);
    }
    for (const part of text.split(/[;\n]+|,(?!\d)|\s+\+\s+/)) {
      const term = cleanMetadataTerm(part);
      if (term.length >= 2 && /[a-z]/i.test(term)) addCandidate(candidates, term, "metadata", 104);
    }
  }

  if (context.licenseType === "COMMERCIAL" || context.licenseType === "EXTENDED") {
    addCandidate(candidates, "commercial license", "metadata", 76);
  } else if (context.licenseType === "PERSONAL") {
    addCandidate(candidates, "personal license", "metadata", 62);
  }
  if (context.demoUrl) addCandidate(candidates, "live demo", "metadata", 64);
  if (context.videoUrl) addCandidate(candidates, "video preview", "metadata", 62);
  if (context.documentationUrl || context.documentationSummary) addCandidate(candidates, "documentation", "metadata", 58);

  const marketplaceTotals = new Map<string, { tag: string; count: number; relevance: number }>();
  for (const record of context.marketplaceTags ?? []) {
    const tag = normalizeMarketplaceTag(record.tag);
    const key = tagSearchKey(tag);
    if (!tag || !key) continue;
    const categoryMatches = !categoryId && !categorySlug
      ? true
      : Boolean(
          (categoryId && record.categoryId === categoryId)
          || (categorySlug && record.categorySlug === categorySlug),
        );
    const typeMatches = Boolean(productType && record.productType === productType);
    const subtypeMatches = Boolean(subtypeKey && record.subtypeKey === subtypeKey);
    if ((categoryId || categorySlug) && !categoryMatches && !typeMatches && !subtypeMatches) continue;
    const relevance = (categoryMatches ? 34 : 0) + (typeMatches ? 16 : 0) + (subtypeMatches ? 30 : 0);
    const current = marketplaceTotals.get(key) ?? { tag, count: 0, relevance: 0 };
    current.count += Number(record.count) || 0;
    current.relevance = Math.max(current.relevance, relevance);
    marketplaceTotals.set(key, current);
  }
  for (const record of marketplaceTotals.values()) {
    addCandidate(candidates, record.tag, "marketplace", 28 + Math.min(record.count, 18) + record.relevance);
  }

  return [...candidates.entries()]
    .filter(([, suggestion]) => suggestion.score !== Number.POSITIVE_INFINITY)
    .map(([, suggestion]) => suggestion)
    .sort((a, b) => b.score - a.score || a.tag.localeCompare(b.tag))
    .slice(0, Math.max(1, Math.min(limit, 30)));
}
