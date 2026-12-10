import type { Activity } from './data'

const hoursByPriority: Record<Activity['priority'], number | undefined> = {
  Urgente: 4, Alta: 24, Média: 72, Baixa: 168, 'Sem prioridade': undefined,
}
const minute = 60_000
const hour = 60 * minute

function timestamp(value?: string) {
  if (!value) return NaN
  // The API returns LocalDateTime from the server. The container uses UTC by default.
  return Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : value + 'Z')
}

function duration(milliseconds: number) {
  const minutes = Math.floor(milliseconds / minute)
  if (minutes === 0) return 'menos de 1 min'
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor(minutes / 60) % 24
  const rest = minutes % 60
  return [days && days + ' d', hours && hours + ' h', rest && rest + ' min'].filter(Boolean).join(' ')
}

export function attendanceTiming(item: Pick<Activity, 'status' | 'priority' | 'openedAt' | 'completedAt'>, now: number) {
  const completed = item.status === 'Concluída'
  const open = item.status !== 'Cancelada' && item.status !== 'Status não reconhecido' && !completed
  const start = timestamp(item.openedAt)
  const end = completed ? timestamp(item.completedAt) : now
  const elapsed = end - start
  const hasDuration = Number.isFinite(elapsed) && elapsed >= 0
  const hours = hoursByPriority[item.priority]
  const remaining = hours === undefined ? NaN : hours * hour - elapsed

  const time = open || completed
    ? hasDuration ? duration(elapsed) : completed && !Number.isFinite(end)
      ? 'Data de conclusão não informada'
      : 'Tempo indisponível'
    : 'Tempo indisponível'

  let deadline = hours === undefined ? 'Prazo não definido' : 'Prazo indisponível'
  if (hours !== undefined && (open || completed) && hasDuration) {
    if (completed) deadline = remaining >= 0 ? 'Concluída dentro do prazo' : 'Concluída com atraso de ' + duration(-remaining)
    else if (remaining > 0) deadline = 'Faltam ' + duration(remaining)
    else if (remaining === 0) deadline = 'Prazo atingido'
    else deadline = 'Atrasada há ' + duration(-remaining)
  }
  return { completed, time, deadline, hours, late: (open || completed) && hasDuration && remaining < 0 }
}
