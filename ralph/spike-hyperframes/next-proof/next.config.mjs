/** @type {import('next').NextConfig} */
const nextConfig = {
  // The route handler reads the composition from disk at request time, so a serverless build
  // (Vercel) must be told to ship those files with the function.
  outputFileTracingIncludes: {
    "/api/hf/[name]": ["./public/hf/**/index.html"],
  },
  async headers() {
    return [
      {
        // Composition assets: long cache, and CORS so a sealed (sandbox-origin="opaque") frame,
        // whose origin is "null", can still load the fonts.
        source: "/hf/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
};

export default nextConfig;
