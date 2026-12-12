import type { NextConfig } from "next";

const smokeBuild = process.env.FLIPPER_SMOKE_BUILD === "1";

const nextConfig: NextConfig = {
  ...(smokeBuild && {
    distDir: ".next-smoke",
    typescript: { tsconfigPath: "tsconfig.smoke.json" },
  }),
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "render.albiononline.com",
        pathname: "/v1/item/**",
      },
    ],
  },
};

export default nextConfig;
