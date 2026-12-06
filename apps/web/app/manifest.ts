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
  };
}
