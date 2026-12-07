import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // 개발 서버가 AGENTS.md를 만들거나 업그레이드 알림으로 명령을 멈추지 않게 한다.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  // 개발 서버 캡처에 배지가 찍히지 않게 한다. 오류 표시는 그대로 나온다.
  devIndicators: false,
  turbopack: {
    // 상위 폴더에 다른 lockfile이 있어도 이 저장소를 루트로 쓴다.
    root: __dirname,
  },
  async headers() {
    return [
      {
        source: '/fonts/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }],
      },
    ]
  },
}

export default nextConfig
