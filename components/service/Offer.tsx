import { Button } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { Label } from '@/components/ui/Label'
import { Panel } from '@/components/ui/Panel'
import { SectionTitle } from '@/components/ui/SectionTitle'
import type { Link, Product, Service } from '@/content/schema'
import { SERVICE_COPY } from './copy'
import { formatWon, priceView, shown } from './pricing'
import styles from './service.module.css'

export interface OfferProps {
  offer: Service['offer']
  /** 정가형일 때 `offer.pricing.productIds` 순서대로 읽은 상품. 없는 상품은 빠져 있다. */
  products: Product[]
  /** 견적 안내 옆에 두는 신청 버튼(콘텐츠의 motion.cta) */
  cta: Link
}

/** 4. 받는 것과 요금 */
export function Offer({ offer, products, cta }: OfferProps) {
  const pricing = offer.pricing
  const note = shown(pricing.note)
  const listed = pricing.kind === 'products' && products.length > 0
  return (
    <section className={styles.section} aria-labelledby="offer-title">
      <Container>
        <SectionTitle id="offer-title" title={offer.title} />
        <div className={listed ? styles.offer : `${styles.offer} ${styles.offerSplit}`}>
          <div className={styles.offerGet}>
            <ul className={styles.deliverables}>
              {offer.deliverables.map((item) => (
                <li key={item.title} className={styles.deliverable}>
                  <h3 className={styles.deliverableTitle}>{item.title}</h3>
                  <p className={styles.deliverableBody}>{item.body}</p>
                </li>
              ))}
            </ul>
            {shown(offer.note) ? <p className={styles.offerNote}>{offer.note}</p> : null}
          </div>

          {listed ? (
            <div className={styles.pricing}>
              <Label as="h3" leader>
                {SERVICE_COPY.pricing}
              </Label>
              {note ? <p className={styles.pricingNote}>{note}</p> : null}
              <ul className={styles.products}>
                {products.map((product) => (
                  <ProductRow key={product.id} product={product} />
                ))}
              </ul>
            </div>
          ) : (
            // 견적형이거나, 정가형인데 읽을 수 있는 상품이 없으면 견적 안내로 보여준다.
            <Panel className={styles.quote}>
              <Label as="h3" leader>
                {SERVICE_COPY.pricing}
              </Label>
              <p className={styles.quoteTitle}>{SERVICE_COPY.quote}</p>
              {note ? <p className={styles.quoteNote}>{note}</p> : null}
              <div>
                <Button href={cta.href} variant="ghost">
                  {cta.label}
                </Button>
              </div>
            </Panel>
          )}
        </div>
      </Container>
    </section>
  )
}

function ProductRow({ product }: { product: Product }) {
  const price = priceView(product)
  const summary = shown(product.summary)
  const includes = product.includes.filter((item) => shown(item) !== null)
  const prepare = shown(product.prepare)
  const scope = shown(product.scope)
  return (
    <li className={styles.product} data-product={product.id}>
      <div className={styles.productHead}>
        <h4 className={styles.productName}>{product.name}</h4>
        {summary ? <p className={styles.productSummary}>{summary}</p> : null}
        {price.kind === 'amount' ? (
          <div className={styles.price} data-price="amount">
            <p>
              <span className={styles.priceAmount}>{formatWon(price.total)}</span>{' '}
              <span className={styles.priceMeta}>
                {SERVICE_COPY.cycle[price.cycle]} · {SERVICE_COPY.vatIncluded}
              </span>
            </p>
            <p className={styles.priceSplit}>
              {SERVICE_COPY.supply} {formatWon(price.supply)} + {SERVICE_COPY.vat} {formatWon(price.tax)}
            </p>
          </div>
        ) : (
          <p className={styles.priceQuote} data-price="quote">
            {SERVICE_COPY.quote}
          </p>
        )}
      </div>
      <dl className={styles.productFacts}>
        {includes.length > 0 ? (
          <div className={styles.productFact}>
            <dt>{SERVICE_COPY.includes}</dt>
            <dd>
              <ul className={styles.productIncludes}>
                {includes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </dd>
          </div>
        ) : null}
        {prepare ? (
          <div className={styles.productFact}>
            <dt>{SERVICE_COPY.prepare}</dt>
            <dd>{prepare}</dd>
          </div>
        ) : null}
        {scope ? (
          <div className={styles.productFact}>
            <dt>{SERVICE_COPY.scope}</dt>
            <dd>{scope}</dd>
          </div>
        ) : null}
      </dl>
    </li>
  )
}
