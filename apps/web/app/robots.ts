import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://aleng-roan.vercel.app";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/library", "/library/", "/login"],
        disallow: [
          "/api/",
          "/auth/",
          "/learn",
          "/review",
          "/practice",
          "/exams",
          "/profile",
          "/onboarding",
          "/placement",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
