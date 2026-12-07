import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { EmergencyBar } from '@/components/layout/EmergencyBar'
import { loadChrome } from '@/components/layout/load-chrome'
import { Button, Container, Label, Panel, SectionTitle } from '@/components/ui'
import styles from './page.module.css'
import { readTokens } from './read-tokens'

export const metadata: Metadata = {
  title: '부품 견본',
  robots: { index: false, follow: false },
}

// 명세 3절의 "쓰임" 칸. 값은 app/tokens.css에서 읽어 온다.
const BASE_COLORS = [
  { name: '--bg', use: '바탕. 로켓 영상의 배경과 이어진다' },
  { name: '--panel', use: '카드, 패널 바탕' },
  { name: '--panel-edge', use: '패널 테두리, 구분선' },
  { name: '--ink', use: '본문 글자' },
  { name: '--ink-dim', use: '보조 글자' },
  { name: '--blue', use: '링크, 버튼, 강조. UI 강조색은 이것 하나' },
  { name: '--magenta', use: '조명 전용. 빛기둥, 광선, 배경 그라데이션' },
  { name: '--core', use: '코어 발광. 공통 기능 표시에만' },
  { name: '--alert', use: '해킹대응 긴급 접수에만' },
]

const DERIVED_COLORS = [
  { name: '--bg-veil', use: '영상 위 패널과 라벨의 바탕' },
  { name: '--blue-strong', use: '버튼에 올렸을 때' },
  { name: '--blue-wash', use: '글자 선택 영역' },
  { name: '--core-edge', use: '공통 기능 패널 테두리' },
  { name: '--core-wash', use: '공통 기능 패널 바탕' },
  { name: '--alert-strong', use: '긴급 버튼에 올렸을 때' },
  { name: '--alert-wash', use: '긴급 접수 바 바탕' },
  { name: '--alert-edge', use: '긴급 접수 바 아래 선' },
]

const TYPE_SCALE = [
  { token: '--title-1', sample: '로켓시큐', note: '첫 화면 제목 800' },
  { token: '--title-2', sample: '사고가 나면 가장 먼저 할 일', note: '칸 제목 750' },
  { token: '--title-3', sample: '접수하고 1차 통화까지', note: '작은 제목 700' },
  { token: '--text-lead', sample: '서비스 넷을 한 창구에서 맡습니다.', note: '제목 아래 한두 문장' },
  { token: '--text-base', sample: '본문은 이 크기로 씁니다. 한 줄은 본문 폭을 넘지 않습니다.', note: '본문' },
  { token: '--text-sm', sample: '버튼, 메뉴, 하단 글자', note: '작은 글자' },
  { token: '--text-label', sample: 'NOSE 01 / 취약점점검 / 2026.12.07', note: '라벨. Space Grotesk' },
]

export default async function UiSamplesPage() {
  // 견본은 개발 서버에서만 본다. 운영 빌드에서는 404.
  if (process.env.NODE_ENV === 'production') notFound()

  const values = new Map(readTokens().map((token) => [token.name, token.value]))
  const { chrome } = await loadChrome()

  return (
    <main className={styles.main}>
      <Container>
        <SectionTitle
          level={1}
          title="부품 견본"
          lead="토큰과 공통 부품을 한 화면에 모았습니다. 개발 서버에서만 열리고 운영 빌드에서는 404입니다."
        />
      </Container>

      <Container as="section" aria-labelledby="ui-colors">
        <SectionTitle id="ui-colors" title="색" lead="기준 색 아홉 개와, 그 색을 섞어 만든 값입니다. 이 밖의 색은 쓰지 않습니다." />
        <ul className={styles.swatches}>
          {BASE_COLORS.map((color) => (
            <li key={color.name} className={styles.swatch}>
              <span
                className={color.name === '--magenta' ? styles.light : styles.chip}
                style={{ background: color.name === '--magenta' ? undefined : `var(${color.name})` }}
              />
              <Label>{color.name}</Label>
              <span className={styles.value}>{values.get(color.name)}</span>
              <span className={styles.use}>{color.use}</span>
            </li>
          ))}
        </ul>
        <h3 className={styles.subhead}>섞어 만든 값</h3>
        <ul className={styles.swatches}>
          {DERIVED_COLORS.map((color) => (
            <li key={color.name} className={styles.swatch}>
              <span className={styles.chip} style={{ background: `var(${color.name})` }} />
              <Label>{color.name}</Label>
              <span className={styles.use}>{color.use}</span>
            </li>
          ))}
          <li className={styles.swatch}>
            <span className={styles.line} />
            <Label>--light-line</Label>
            <span className={styles.use}>하단 위쪽 선. 왼쪽 파랑, 오른쪽 자홍</span>
          </li>
        </ul>
      </Container>

      <Container as="section" aria-labelledby="ui-type">
        <SectionTitle id="ui-type" title="글자" lead="제목과 본문은 Pretendard, 숫자와 라벨은 Space Grotesk입니다." />
        <ul className={styles.types}>
          {TYPE_SCALE.map((row) => (
            <li key={row.token} className={styles.type}>
              <Label>
                {row.token} / {row.note}
              </Label>
              <span className={styles[`type${row.token}`]}>{row.sample}</span>
            </li>
          ))}
        </ul>
      </Container>

      <Container as="section" aria-labelledby="ui-buttons">
        <SectionTitle id="ui-buttons" title="버튼" lead="파란 버튼은 한 칸에 하나만 둡니다. 빨간 버튼은 해킹대응 긴급 접수에만 씁니다." />
        <div className={styles.rows}>
          <div className={styles.row}>
            <Button size="lg">신청하기</Button>
            <Button>신청하기</Button>
            <Button size="sm">신청</Button>
          </div>
          <div className={styles.row}>
            <Button variant="ghost" size="lg">
              진행 순서 보기
            </Button>
            <Button variant="ghost">진행 순서 보기</Button>
            <Button variant="ghost" size="sm">
              요금 보기
            </Button>
          </div>
          <div className={styles.row}>
            <Button variant="alert" size="lg">
              긴급 접수
            </Button>
            <Button variant="alert">긴급 접수</Button>
            <Button disabled>보낼 수 없음</Button>
          </div>
          <div className={styles.row}>
            <Button href="#ui-buttons">링크로 그린 버튼</Button>
            <a href="#ui-buttons">본문 속 링크</a>
          </div>
        </div>
      </Container>

      <Container as="section" aria-labelledby="ui-panels">
        <SectionTitle id="ui-panels" title="패널" lead="그림자 없이 바탕과 테두리만 씁니다. 코어 색 패널은 공통 기능에만, veil은 영상 위에만 씁니다." />
        <div className={styles.panels}>
          <Panel>
            <h3 className={styles.panelTitle}>기본 패널</h3>
            <p className={styles.panelText}>상황, 진행 순서, 받는 것처럼 내용을 묶을 때 씁니다.</p>
          </Panel>
          <Panel tone="core">
            <Label tone="core">CORE</Label>
            <h3 className={styles.panelTitle}>공통 기능 패널</h3>
            <p className={styles.panelText}>결제, 인증, 암호화, 콘텐츠 관리를 가리킬 때만 씁니다.</p>
          </Panel>
          <div className={styles.overLight}>
            <Panel tone="veil">
              <h3 className={styles.panelTitle}>영상 위의 패널</h3>
              <p className={styles.panelText}>로켓 영상이나 조명 위에 놓을 때는 바탕을 어둡게 깐 veil을 씁니다.</p>
            </Panel>
          </div>
        </div>
      </Container>

      <Container as="section" aria-labelledby="ui-section-title">
        <SectionTitle id="ui-section-title" title="칸 제목" lead="아래가 부품 그대로의 모습입니다. 라벨과 한두 문장은 필요할 때만 붙입니다." />
        <div className={styles.rows}>
          <Panel>
            <SectionTitle
              level={3}
              label="우측 외피 / 해킹대응"
              title="사고가 나면 가장 먼저 할 일"
              lead="이 칸이 무엇을 다루는지 한두 문장으로 적습니다."
            />
          </Panel>
          <Panel>
            <SectionTitle level={3} title="라벨 없이 제목만" />
          </Panel>
        </div>
      </Container>

      <Container as="section" aria-labelledby="ui-labels">
        <SectionTitle id="ui-labels" title="라벨" lead="부품 이름, 단계 번호, 단위처럼 짧게 붙는 글자입니다. 선을 붙이면 분해도의 지시선이 됩니다." />
        <div className={styles.row}>
          <Label>STEP 2 / 4</Label>
          <Label tone="blue">/check</Label>
          <Label tone="core">CORE</Label>
          <Label tone="alert">긴급</Label>
          <Label leader>좌측 외피</Label>
          <Label leader tone="blue">
            상단 노즈
          </Label>
        </div>
      </Container>

      <section aria-labelledby="ui-width">
        <Container>
          <SectionTitle id="ui-width" title="본문 폭" lead="화면 틀은 좌우 여백을 포함해 최대 1200px, 본문 한 줄은 42rem까지입니다. 둘의 왼쪽 끝은 같습니다." />
        </Container>
        <Container>
          <div className={styles.measure}>
            <Label>size=&quot;page&quot;</Label>
          </div>
        </Container>
        <Container size="text">
          <div className={styles.measure}>
            <Label>size=&quot;text&quot;</Label>
            <p>
              본문은 이 폭 안에서 줄을 바꿉니다. 한 줄이 너무 길면 다음 줄의 시작을 찾기 어렵고, 너무 짧으면 문장이
              자주 끊깁니다. 가이드와 약관처럼 글이 긴 화면은 이 폭을 씁니다.
            </p>
          </div>
        </Container>
      </section>

      <section aria-labelledby="ui-emergency">
        <Container>
          <SectionTitle id="ui-emergency" title="긴급 접수 바" lead="첫 화면, 서비스, 문서 화면의 맨 위에만 둡니다. 이 견본 화면에는 붙지 않으므로 아래에 따로 그렸습니다." />
        </Container>
        <div className={styles.barSample}>
          <EmergencyBar emergency={chrome.emergency} />
        </div>
      </section>
    </main>
  )
}
