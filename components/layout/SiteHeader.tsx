'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import type { HeaderModel } from './chrome'
import { applyHref, isCurrent } from './nav'
import styles from './SiteHeader.module.css'

const REDUCED = '(prefers-reduced-motion: reduce)'

/** 메뉴 줄의 어느 쪽에 가려진 항목이 있는지 적어 둔다. CSS가 그쪽 끝을 흐린다. */
function markOverflow(nav: HTMLElement) {
  const max = nav.scrollWidth - nav.clientWidth
  nav.dataset.moreStart = String(nav.scrollLeft > 1)
  nav.dataset.moreEnd = String(nav.scrollLeft < max - 1)
}

/** 지금 보는 서비스의 메뉴가 줄 밖에 있으면 줄 가운데로 옮긴다. 화면 전체는 움직이지 않는다. */
function revealCurrent(nav: HTMLElement, smooth: boolean) {
  const current = nav.querySelector<HTMLElement>('[aria-current="page"]')
  if (!current || nav.scrollWidth <= nav.clientWidth) return
  const box = nav.getBoundingClientRect()
  const item = current.getBoundingClientRect()
  // 끝을 흐리는 폭만큼 안쪽에 들어와 있으면 그대로 둔다.
  const edge = 28
  if (item.left >= box.left + edge && item.right <= box.right - edge) return
  const left = nav.scrollLeft + item.left - box.left - (box.width - item.width) / 2
  const moving = smooth && !window.matchMedia(REDUCED).matches
  nav.scrollTo({ left: Math.max(0, left), behavior: moving ? 'smooth' : 'instant' })
}

/**
 * 헤더: 로고 글자, 서비스 메뉴, 신청.
 * 메뉴는 services 문서의 순서 그대로다. 지금 보는 서비스에는 aria-current를 붙인다.
 * 메뉴가 한 줄에 다 들어가지 않으면 메뉴 줄 안에서 옆으로 밀린다. 가려진 쪽 끝을 흐려 더 있음을 알리고,
 * 지금 보는 서비스의 메뉴는 보이는 자리로 옮긴다.
 */
export function SiteHeader({ header, pathname }: { header: HeaderModel; pathname: string }) {
  const navRef = useRef<HTMLElement>(null)
  const settled = useRef(false)

  useEffect(() => {
    const nav = navRef.current
    const list = nav?.firstElementChild
    if (!nav || !list) return
    const onScroll = () => markOverflow(nav)
    // 메뉴 줄이나 목록의 폭이 바뀌면(화면 회전, 항목 수 변화) 다시 재고 지금 메뉴를 보이게 한다.
    const observer = new ResizeObserver(() => {
      revealCurrent(nav, false)
      markOverflow(nav)
    })
    observer.observe(nav)
    observer.observe(list)
    nav.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      observer.disconnect()
      nav.removeEventListener('scroll', onScroll)
    }
  }, [])

  useEffect(() => {
    const nav = navRef.current
    if (!nav) return
    // 처음 열 때는 바로 옮기고, 화면을 옮겨 다닐 때는 부드럽게 옮긴다(움직임 줄이기에서는 바로).
    revealCurrent(nav, settled.current)
    markOverflow(nav)
    settled.current = true
  }, [pathname])

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          {header.brand}
        </Link>
        <nav ref={navRef} className={styles.nav} aria-label={header.navLabel}>
          <ul className={styles.list}>
            {header.services.map((service) => (
              <li key={service.id}>
                <Link
                  href={service.href}
                  className={styles.link}
                  aria-current={isCurrent(pathname, service.href) ? 'page' : undefined}
                >
                  {service.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Button href={applyHref(pathname, header.services, header.apply.href)} size="sm" className={styles.apply}>
          {header.apply.label}
        </Button>
      </div>
    </header>
  )
}
