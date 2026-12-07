import styles from './page.module.css'

export default function HomePage() {
  return (
    <main className={styles.main}>
      <p className={styles.label}>ROCKETSECU</p>
      <h1 className={styles.title}>로켓시큐</h1>
      <p className={styles.lead}>
        보안인증컨설팅, 해킹대응, 취약점점검, 기술인력을 한 창구에서 맡습니다.
      </p>
      <p className={styles.note}>통합 사이트를 준비하고 있습니다.</p>
    </main>
  )
}
