import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ServicePage } from '@/components/service/ServicePage'
import type { Product } from '@/content/schema'
import { getContent, listContent } from '@/lib/content'

// 서비스 화면 하나가 services 콘텐츠의 문서 수만큼 정적으로 만들어진다.
// 콘텐츠에 없는 주소는 404다. /dev, /docs, /terms처럼 폴더가 따로 있는 주소는 그쪽이 먼저 잡는다.
export const dynamicParams = false

export async function generateStaticParams() {
  const services = await listContent('services')
  return services.map((service) => ({ service: service.id }))
}

export async function generateMetadata({ params }: PageProps<'/[service]'>): Promise<Metadata> {
  const { service: id } = await params
  const service = await getContent('services', id)
  if (!service) return {}
  return {
    title: service.seo.title,
    description: service.seo.description,
    openGraph: {
      title: service.seo.title,
      description: service.seo.description,
      type: 'website',
    },
  }
}

export default async function Page({ params }: PageProps<'/[service]'>) {
  const { service: id } = await params
  const service = await getContent('services', id)
  if (!service) notFound()

  const { pricing } = service.offer
  const products: Product[] = []
  if (pricing.kind === 'products') {
    for (const productId of pricing.productIds) {
      const product = await getContent('products', productId)
      if (product) products.push(product)
    }
  }

  return <ServicePage service={service} products={products} />
}
