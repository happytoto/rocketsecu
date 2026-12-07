import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { RocketDemo } from './RocketDemo'

export const metadata: Metadata = {
  title: '로켓 시퀀스 견본',
  robots: { index: false, follow: false },
}

// 개발용 견본. 운영 빌드에서는 404다.
export default function RocketDevPage() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <RocketDemo />
}
