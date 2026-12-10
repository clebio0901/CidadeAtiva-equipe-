import { useEffect, useState } from 'react'
import { attendanceTiming } from './orderTiming'
import type { Activity } from './data'

export function AttendanceTiming({ item }: { item: Activity }) {
  const [now, setNow] = useState(Date.now)
  const ticking = Boolean(item.openedAt) && !['Concluída', 'Cancelada', 'Status não reconhecido'].includes(item.status)
  useEffect(() => {
    if (!ticking) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [ticking])
  const timing = attendanceTiming(item, now)

  return <dl className="order-fields attendance-timing">
    <div><dt>{timing.completed ? 'Tempo total em aberto' : 'Tempo em aberto'}</dt><dd>{timing.time}</dd></div>
    <div><dt>Prazo de atendimento</dt>
      <dd className={timing.late ? 'deadline-late' : undefined}>{timing.deadline}</dd>
      {timing.hours !== undefined && <small>{timing.hours} h corridas desde a abertura</small>}
    </div>
  </dl>
}
