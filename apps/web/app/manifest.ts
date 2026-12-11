import type { MetadataRoute } from "next";
import { getBasePath } from "@/lib/base-path";

export default function manifest(): MetadataRoute.Manifest {
  const basePath = getBasePath();

  return {
    name: "AlEng — Kursi i Anglishtes për Shqipfolës",
    short_name: "AlEng",
    description:
      "Mëso anglisht hap pas hapi nga A1 deri në C2: fjalor me SRS, gramatikë kontrastive, shqiptim, dëgjim dhe bisedë me AI.",
    start_url: `${basePath}/learn`,
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#10b981",
    lang: "sq",
    icons: [
      {
        src: `${basePath}/icons/icon-192.png`,
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: `${basePath}/icons/icon-512.png`,
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: `${basePath}/icons/icon-maskable-512.png`,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
