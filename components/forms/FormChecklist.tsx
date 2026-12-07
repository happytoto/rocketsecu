import { Label } from '@/components/ui/Label'
import type { ApplyForm } from '@/content/schema'
import styles from './forms.module.css'

/** 양식을 쓰기 전에 읽는 확인 목록(예: 긴급 접수의 "지금 보존할 것"). 없으면 그리지 않는다. */
export function FormChecklist({ checklist }: { checklist: ApplyForm['checklist'] }) {
  if (!checklist) return null
  return (
    <div className={styles.checklist}>
      <Label as="h3" leader>
        {checklist.title}
      </Label>
      <ul className={styles.checks}>
        {checklist.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  )
}
