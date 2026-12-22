import type { NextConfig } from "next";

/**
 * Where the FastAPI backend lives. Server-side only (no NEXT_PUBLIC_), read at
 * build time by the rewrites below.
 *
 *   • Local dev:  unset → http://localhost:8000
 *   • Vercel:     BACKEND_URL=https://<your-service>.onrender.com
 */
const BACKEND_URL = (process.env.BACKEND_URL ?? "http://localhost:8000").replace(
  /\/+$/,
  "",
);

const nextConfig: NextConfig = {
  /**
   * Proxy the backend through this app's own domain.
   *
   * The browser calls `/api/...` on the Vercel domain and Vercel forwards it to
   * Render. Cookies (`bh_anon`, `bh_refresh`) are therefore first-party, which is
   * what keeps anonymous quotas and login working in browsers that block
   * third-party cookies. Only signalling goes through here — the call's audio is
   * WebRTC, browser ↔ TURN ↔ backend, and never touches Vercel.
   */
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` },
      { source: "/chat", destination: `${BACKEND_URL}/chat` },
      { source: "/health", destination: `${BACKEND_URL}/health` },
    ];
  },
};

export default nextConfig;
