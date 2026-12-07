import Link from 'next/link'
import { Label } from '@/components/ui/Label'
import { LAYOUT_COPY } from './chrome'
import type { FooterModel } from './chrome'
import styles from './SiteFooter.module.css'

/**
 * 하단: 서비스와 안내 링크, 사업자 정보. 값은 site 콘텐츠와 services 문서에서 온다.
 * 사업자 정보는 확인된 칸만 보인다. 확인된 칸이 하나도 없으면 묶음째 그리지 않는다(빈 제목을 남기지 않는다).
 */
export function SiteFooter({ footer }: { footer: FooterModel }) {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.top}>
          <div className={styles.about}>
            <p className={styles.brand}>{footer.brand}</p>
            {footer.summary ? <p className={styles.summary}>{footer.summary}</p> : null}
          </div>
          <div className={styles.groups}>
            {footer.groups.map((group) => (
              <nav key={group.title} aria-label={`${LAYOUT_COPY.footerNav} ${group.title}`}>
                <Label as="p">{group.title}</Label>
                <ul className={styles.list}>
                  {group.links.map((item) => (
                    <li key={item.href}>
                      <Link href={item.href} className={styles.link}>
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        {footer.business.length > 0 ? (
          <section className={styles.business} aria-label={LAYOUT_COPY.business.title}>
            <Label as="h2" className={styles.heading}>
              {LAYOUT_COPY.business.title}
            </Label>
            <dl className={styles.facts}>
              {footer.business.map((item) => (
                <div key={item.key} className={styles.fact}>
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}
        <div className={styles.notes}>
          <p>{footer.copyright}</p>
          {footer.notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      </div>
    </footer>
  )
}
