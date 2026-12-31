import { PrismaClient } from "@prisma/client";
import { ProductStatus, ProductType, LicenseType } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding marketplace data...");

  // Create categories
  const categories = await Promise.all([
    prisma.category.upsert({
      where: { slug: "web-applications" },
      update: {},
      create: {
        name: "Web Applications",
        slug: "web-applications",
        description: "Complete web applications and SaaS solutions",
        order: 1,
      },
    }),
    prisma.category.upsert({
      where: { slug: "mobile-applications" },
      update: {},
      create: {
        name: "Mobile Applications",
        slug: "mobile-applications",
        description: "Flutter, React Native, and native mobile apps",
        order: 2,
      },
    }),
    prisma.category.upsert({
      where: { slug: "saas" },
      update: {},
      create: {
        name: "SaaS",
        slug: "saas",
        description: "Software as a Service applications and platforms",
        order: 3,
      },
    }),
    prisma.category.upsert({
      where: { slug: "ecommerce" },
      update: {},
      create: {
        name: "E-commerce",
        slug: "ecommerce",
        description: "Online stores and marketplaces",
        order: 4,
      },
    }),
    prisma.category.upsert({
      where: { slug: "business-systems" },
      update: {},
      create: {
        name: "Business Systems",
        slug: "business-systems",
        description: "ERP, CRM, and business management tools",
        order: 5,
      },
    }),
    prisma.category.upsert({
      where: { slug: "apis" },
      update: {},
      create: {
        name: "APIs",
        slug: "apis",
        description: "REST APIs, GraphQL APIs, and web services",
        order: 6,
      },
    }),
    prisma.category.upsert({
      where: { slug: "ui-kits" },
      update: {},
      create: {
        name: "UI Kits",
        slug: "ui-kits",
        description: "UI component libraries and design systems",
        order: 7,
      },
    }),
    prisma.category.upsert({
      where: { slug: "templates" },
      update: {},
      create: {
        name: "Templates",
        slug: "templates",
        description: "Website and application templates",
        order: 8,
      },
    }),
    prisma.category.upsert({
      where: { slug: "admin-dashboards" },
      update: {},
      create: {
        name: "Admin Dashboards",
        slug: "admin-dashboards",
        description: "Admin panel and dashboard templates",
        order: 9,
      },
    }),
    prisma.category.upsert({
      where: { slug: "ai-tools" },
      update: {},
      create: {
        name: "AI Tools",
        slug: "ai-tools",
        description: "AI-powered applications and integrations",
        order: 10,
      },
    }),
    prisma.category.upsert({
      where: { slug: "developer-tools" },
      update: {},
      create: {
        name: "Developer Tools",
        slug: "developer-tools",
        description: "Utilities and resources for software developers",
        order: 11,
      },
    }),
    prisma.category.upsert({
      where: { slug: "design-resources" },
      update: {},
      create: {
        name: "Design Resources",
        slug: "design-resources",
        description: "Fonts, graphics, mockups, and other design assets",
        order: 12,
      },
    }),
    prisma.category.upsert({
      where: { slug: "marketing-seo" },
      update: {},
      create: {
        name: "Marketing & SEO",
        slug: "marketing-seo",
        description: "Marketing, search optimization, and audience growth tools",
        order: 13,
      },
    }),
    prisma.category.upsert({
      where: { slug: "finance-accounting" },
      update: {},
      create: {
        name: "Finance & Accounting",
        slug: "finance-accounting",
        description: "Invoicing, bookkeeping, and financial management tools",
        order: 14,
      },
    }),
    prisma.category.upsert({
      where: { slug: "education-elearning" },
      update: {},
      create: {
        name: "Education & E-learning",
        slug: "education-elearning",
        description: "Learning platforms, courses, and educational resources",
        order: 15,
      },
    }),
    prisma.category.upsert({
      where: { slug: "productivity-automation" },
      update: {},
      create: {
        name: "Productivity & Automation",
        slug: "productivity-automation",
        description: "Workflow, task management, and automation tools",
        order: 16,
      },
    }),
    prisma.category.upsert({
      where: { slug: "security-privacy" },
      update: {},
      create: {
        name: "Security & Privacy",
        slug: "security-privacy",
        description: "Security, privacy, and identity tools",
        order: 17,
      },
    }),
    prisma.category.upsert({
      where: { slug: "data-analytics" },
      update: {},
      create: {
        name: "Data & Analytics",
        slug: "data-analytics",
        description: "Data processing, reporting, and analytics tools",
        order: 18,
      },
    }),
    prisma.category.upsert({
      where: { slug: "games-entertainment" },
      update: {},
      create: {
        name: "Games & Entertainment",
        slug: "games-entertainment",
        description: "Game development resources and entertainment software",
        order: 19,
      },
    }),
    prisma.category.upsert({
      where: { slug: "wordpress-cms" },
      update: {},
      create: {
        name: "WordPress & CMS",
        slug: "wordpress-cms",
        description: "Themes, plugins, and tools for content management systems",
        order: 20,
      },
    }),
    prisma.category.upsert({
      where: { slug: "plugins-extensions" },
      update: {},
      create: {
        name: "Plugins & Extensions",
        slug: "plugins-extensions",
        description: "Plugins and extensions for popular platforms and applications",
        order: 21,
      },
    }),
    prisma.category.upsert({
      where: { slug: "cloud-devops" },
      update: {},
      create: {
        name: "Cloud & DevOps",
        slug: "cloud-devops",
        description: "Cloud infrastructure, deployment, and DevOps tools",
        order: 22,
      },
    }),
    prisma.category.upsert({
      where: { slug: "no-code-low-code" },
      update: {},
      create: {
        name: "No-code & Low-code",
        slug: "no-code-low-code",
        description: "Visual builders and low-code development resources",
        order: 23,
      },
    }),
    prisma.category.upsert({
      where: { slug: "blockchain-web3" },
      update: {},
      create: {
        name: "Blockchain & Web3",
        slug: "blockchain-web3",
        description: "Blockchain applications, smart contracts, and Web3 tools",
        order: 24,
      },
    }),
    prisma.category.upsert({
      where: { slug: "social-media-community" },
      update: {
        description: "Launch, grow, and manage your audience. Find ready-made social media apps, community platforms, messaging tools, content schedulers, and analytics dashboards — everything you need to build, automate, and scale your online presence on Devisima. Browse the marketplace to find your next growth tool — or list your own solution and reach thousands of creators and communities.",
      },
      create: {
        name: "Social Media & Community",
        slug: "social-media-community",
        description: "Launch, grow, and manage your audience. Find ready-made social media apps, community platforms, messaging tools, content schedulers, and analytics dashboards — everything you need to build, automate, and scale your online presence on Devisima. Browse the marketplace to find your next growth tool — or list your own solution and reach thousands of creators and communities.",
        order: 25,
      },
    }),
    prisma.category.upsert({
      where: { slug: "customer-support-helpdesk" },
      update: {},
      create: {
        name: "Customer Support & Helpdesk",
        slug: "customer-support-helpdesk",
        description: "Customer service, ticketing, and helpdesk software",
        order: 26,
      },
    }),
    prisma.category.upsert({
      where: { slug: "human-resources-recruiting" },
      update: {},
      create: {
        name: "Human Resources & Recruiting",
        slug: "human-resources-recruiting",
        description: "Hiring, recruiting, and people management tools",
        order: 27,
      },
    }),
    prisma.category.upsert({
      where: { slug: "health-wellness" },
      update: {},
      create: {
        name: "Health & Wellness",
        slug: "health-wellness",
        description: "Health, fitness, and wellness applications",
        order: 28,
      },
    }),
    prisma.category.upsert({
      where: { slug: "real-estate-property" },
      update: {},
      create: {
        name: "Real Estate & Property",
        slug: "real-estate-property",
        description: "Property listings and real estate management tools",
        order: 29,
      },
    }),
    prisma.category.upsert({
      where: { slug: "audio-video-animation" },
      update: {},
      create: {
        name: "Audio, Video & Animation",
        slug: "audio-video-animation",
        description: "Audio, video, and animation production resources",
        order: 30,
      },
    }),
  ]);

  await prisma.category.updateMany({
    where: { id: { in: categories.map((category) => category.id) } },
    data: { isActive: true },
  });

  console.log(`Created ${categories.length} categories`);

  // Seed the Audio, Video & Animation product subtypes (DB-backed Product Type options)
  const mediaCategory = categories.find((category) => category.slug === "audio-video-animation");
  if (mediaCategory) {
    const MEDIA_AUDIO_FIELDS = ["fileFormats", "sampleRateBitDepth", "duration", "assetCount", "licenseTerms", "compatibleSoftware"];
    const MEDIA_VIDEO_FIELDS = ["fileFormats", "resolution", "frameRate", "duration", "licenseTerms", "compatibleSoftware"];
    const subtypes = [
      { key: "music", label: "Music & instrumentals", productType: "AUDIO" as const, fields: MEDIA_AUDIO_FIELDS, previewKind: "AUDIO" as const, acceptsPreviewMedia: ["audio"], order: 1 },
      { key: "sound-effects", label: "Sound effects", productType: "AUDIO" as const, fields: MEDIA_AUDIO_FIELDS, previewKind: "AUDIO" as const, acceptsPreviewMedia: ["audio"], order: 2 },
      { key: "voiceover", label: "Voice-over packs", productType: "AUDIO" as const, fields: MEDIA_AUDIO_FIELDS, previewKind: "AUDIO" as const, acceptsPreviewMedia: ["audio"], order: 3 },
      { key: "footage", label: "Stock footage", productType: "VIDEO" as const, fields: MEDIA_VIDEO_FIELDS, previewKind: "VIDEO" as const, acceptsPreviewMedia: ["video"], order: 4 },
      { key: "editing-template", label: "Video templates", productType: "VIDEO" as const, fields: ["compatibleSoftware", "fileFormats", "resolution", "licenseTerms"], previewKind: "VIDEO" as const, acceptsPreviewMedia: ["video", "image"], order: 5 },
      { key: "motion-graphics", label: "Motion graphics", productType: "ANIMATION" as const, fields: MEDIA_VIDEO_FIELDS, previewKind: "ANIMATION" as const, acceptsPreviewMedia: ["video", "image", "lottie"], order: 6 },
      { key: "logo-animation", label: "Logo animations", productType: "ANIMATION" as const, fields: MEDIA_VIDEO_FIELDS, previewKind: "ANIMATION" as const, acceptsPreviewMedia: ["video", "image", "lottie"], order: 7 },
      { key: "lottie", label: "Lottie animations", productType: "ANIMATION" as const, fields: ["compatibleSoftware", "fileFormats", "duration", "assetCount", "licenseTerms"], previewKind: "ANIMATION" as const, acceptsPreviewMedia: ["lottie", "image", "video"], order: 8 },
      { key: "three-d", label: "3D animation assets", productType: "ANIMATION" as const, fields: ["compatibleSoftware", "fileFormats", "resolution", "licenseTerms"], previewKind: "ANIMATION" as const, acceptsPreviewMedia: ["video", "image"], order: 9 },
    ];
    for (const subtype of subtypes) {
      await prisma.productSubtype.upsert({
        where: { categoryId_key: { categoryId: mediaCategory.id, key: subtype.key } },
        update: { label: subtype.label, productType: subtype.productType, fields: subtype.fields, previewKind: subtype.previewKind, acceptsPreviewMedia: subtype.acceptsPreviewMedia, order: subtype.order },
        create: { categoryId: mediaCategory.id, ...subtype },
      });
    }
    console.log(`Seeded ${subtypes.length} audio/video/animation subtypes`);
  }

  // Remove the exact legacy sample products created by this seed file.
  const sampleProductSlugs = [
    "flutter-pos-management-system",
    "nextjs-ecommerce-platform",
    "react-saas-dashboard",
    "school-management-system",
    "hotel-booking-system",
    "ai-content-generator-api",
  ];
  const removedSamples = await prisma.product.deleteMany({
    where: { slug: { in: sampleProductSlugs } },
  });
  console.log(`Removed ${removedSamples.count} seeded sample products`);
  console.log("Marketplace seeding completed!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
