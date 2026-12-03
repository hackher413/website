import type { MetadataRoute } from "next";

import {
  applicationsDryRunEnabled,
  applicationsDryRunHref,
} from "@/lib/features";
import { siteConfig } from "@/lib/site";

/**
 * robots.txt - allow marketing routes; hide the temporary team dry-run path.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      ...(applicationsDryRunEnabled
        ? { disallow: [applicationsDryRunHref] }
        : {}),
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
