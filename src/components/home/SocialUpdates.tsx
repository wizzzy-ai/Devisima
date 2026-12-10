import InstagramIcon from "@hugeicons/core-free-icons/InstagramIcon";
import TiktokIcon from "@hugeicons/core-free-icons/TiktokIcon";
import YoutubeIcon from "@hugeicons/core-free-icons/YoutubeIcon";
import { ArrowUpRight, Sparkles } from "lucide-react";

const socialLinks = [
  {
    name: "TikTok",
    description: "Follow Devisima for quick updates",
    href: "https://www.tiktok.com/@devisimatechnologies",
    icon: TiktokIcon,
    brand: "tiktok",
  },
  {
    name: "Instagram",
    description: "Watch our latest reel",
    href: "https://www.instagram.com/reel/DgyDBrVK5kN/",
    icon: InstagramIcon,
    brand: "instagram",
  },
  {
    name: "YouTube",
    description: "Watch videos and platform updates",
    href: "https://www.youtube.com/@devisimatechnologies",
    icon: YoutubeIcon,
    brand: "youtube",
  },
];

export function SocialUpdates() {
  return (
    <section aria-labelledby="social-updates-heading" className="bg-[#f7f8ee] py-16 md:py-20">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 sm:px-8 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-16">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[#277f70]">
            <Sparkles className="h-4 w-4" />
            Follow along
          </p>
          <h2 id="social-updates-heading" className="mt-3 max-w-xl text-3xl font-semibold leading-tight tracking-[-0.04em] text-[#173d36] sm:text-4xl">
            A little more Devisima, wherever you scroll.
          </h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-[#617168]">
            Catch product spotlights, platform updates, and stories from the people building great things.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {socialLinks.map(({ name, description, href, icon, brand }) => (
            <a
              key={name}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={`group flex min-h-28 items-center gap-4 rounded-2xl border border-[#dfe7d9] bg-white p-5 shadow-[0_12px_30px_rgba(25,55,42,.06)] transition duration-200 hover:-translate-y-1 hover:border-[#9bc8b2] hover:shadow-[0_18px_38px_rgba(25,55,42,.11)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F4C5C] ${brand === "youtube" ? "sm:col-span-2" : ""}`}
            >
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl text-white shadow-sm transition group-hover:scale-105 ${brand === "instagram" ? "bg-gradient-to-br from-[#833AB4] via-[#E1306C] to-[#FCAF45]" : brand === "youtube" ? "bg-[#FF0000]" : "bg-[#111217]"}`}>
                <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none">
                  {brand === "tiktok" && icon.map(([, attributes], index) => (
                    <path key={`cyan-${index}`} d={String(attributes.d)} transform="translate(-0.45 0.15)" stroke="#25F4EE" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                  ))}
                  {brand === "tiktok" && icon.map(([, attributes], index) => (
                    <path key={`red-${index}`} d={String(attributes.d)} transform="translate(0.45 -0.15)" stroke="#FE2C55" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                  ))}
                  {icon.map(([, attributes], index) => (
                    <path key={index} d={String(attributes.d)} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                  ))}
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-[#173d36]">{name}</span>
                <span className="mt-1 block text-sm leading-5 text-[#718078]">{description}</span>
              </span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#789087] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#0F4C5C]" aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
