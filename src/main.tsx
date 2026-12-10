import { StrictMode, Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2, ChevronRight, ClipboardList, Clock3, LayoutDashboard, MapPin, Map as MapIcon, Radio, TriangleAlert } from 'lucide-react'
import { activities, categories, priorities, statuses, type Activity, type Status } from './data'
import { onlineMode, operationalStatuses, signIn, type Session } from './api'
import { useSharedOccurrences } from './useSharedOccurrences'
import { RouteActions } from './RoutePreview'
import { CompletionPhotoInput } from './CompletionPhotoInput'
import { AttendanceTiming } from './AttendanceTiming'
import './styles.css'

const OccurrenceMap = lazy(() => import('./OccurrenceMap'))
const storageKey = 'cidade-ativa-equipe/status/v1'
const notesKey = 'cidade-ativa-equipe/observacoes/v1'
const defaultSearch = { query: '', priority: 'Todas', status: 'Todos' }
type DemandSearch = typeof defaultSearch

function searchText(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR')
}

function loadNotes(): Record<string, string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(notesKey) ?? '{}')
    if (!value || typeof value !== 'object') return {}
    return Object.fromEntries(Object.entries(value).filter(([id, note]) =>
      activities.some(item => item.id === id) && typeof note === 'string'))
  } catch {
    return {}
  }
}
const demoStatuses: Status[] = ['Pendente', 'Em andamento', 'Concluída']
const pendingStatuses: Status[] = ['Pendente', 'Em análise', 'Validada', 'Encaminhada']
const demandFilters = [
  {
    id: 'prioridade-alta', label: 'Prioridade alta', description: 'Abertas de prioridade alta ou urgente',
    icon: TriangleAlert, color: 'warm',
    matches: (item: Activity) => ['Urgente', 'Alta'].includes(item.priority) && !['Concluída', 'Cancelada'].includes(item.status),
  },
  {
    id: 'pendentes', label: 'Pendentes', description: 'Aguardam atendimento',
    icon: ClipboardList, color: 'neutral', matches: (item: Activity) => pendingStatuses.includes(item.status),
  },
  {
    id: 'em-andamento', label: 'Em andamento', description: 'Atendimento já iniciado',
    icon: Clock3, color: 'gold', matches: (item: Activity) => item.status === 'Em andamento',
  },
  {
    id: 'concluidas', label: 'Concluídas', description: 'Atendimento finalizado',
    icon: CheckCircle2, color: 'green', matches: (item: Activity) => item.status === 'Concluída',
  },
]
type DemandFilter = typeof demandFilters[number]

function demandListUrl(filter?: DemandFilter) {
  return '#/atividades' + (filter ? '?filtro=' + filter.id : '')
}

function DemandSummary({ items, filter }: { items: Activity[]; filter?: DemandFilter }) {
  return <section className="metrics demand-metrics" aria-label="Atalhos de demandas">
    {demandFilters.map(option => {
      const { id, label, description, icon: Icon, color, matches } = option
      const count = items.filter(matches).length
      return <a className="metric metric-link" key={id} href={demandListUrl(option)}
        aria-current={filter?.id === id ? 'true' : undefined}
        aria-label={label + ': ' + count + '. ' + description}>
        <span className={'metric-icon ' + color}><Icon size={20} aria-hidden="true" /></span>
        <span className="metric-label">{label}</span>
        <strong className="metric-value">{count}</strong>
        <span className="metric-description">{description}</span>
        <ChevronRight className="metric-arrow" size={17} aria-hidden="true" />
      </a>
    })}
  </section>
}

const navigation = [
  { path: '/', title: 'Visão geral', icon: LayoutDashboard },
  { path: '/atividades', title: 'Minhas demandas', icon: ClipboardList },
  { path: '/mapa', title: 'Mapa', icon: MapIcon },
]

type SavedAttendance = { status: Status; completedAt?: string; photo?: string; note?: string }

function loadStatuses(): Record<string, SavedAttendance> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (!saved || typeof saved !== 'object') return {}
    return Object.fromEntries(activities.flatMap(({ id }) => {
      const value = (saved as Record<string, Status | SavedAttendance | null>)[id]
      const status = typeof value === 'string' ? value : value?.status
      if (!status || !statuses.includes(status)) return []
      const completedAt = typeof value === 'object' && typeof value?.completedAt === 'string' ? value.completedAt : undefined
      const record = typeof value === 'object' ? value : null
      const photo = typeof record?.photo === 'string' && record.photo.startsWith('data:image/jpeg;base64,') ? record.photo : undefined
      const note = typeof record?.note === 'string' ? record.note : undefined
      return [[id, { status, completedAt, photo, note }]]
    }))
  } catch {
    return {}
  }
}

function Badge({ label }: { label: string }) {
  const variant = ['Urgente', 'Alta', 'Pendente'].includes(label) ? 'warm' :
    ['Em andamento', 'Média'].includes(label) ? 'gold' : 'green'
  return <span className={'badge ' + variant}><i />{label}</span>
}

function ActivityList({ items, filter }: { items: Activity[]; filter?: DemandFilter }) {
  return items.length ? <ul className="activity-list">{items.map(item => {
    const Icon = categories[item.category as keyof typeof categories] ?? ClipboardList
    return <li key={item.id}>
      <a className="activity" href={'#/ocorrencia/' + item.id + (filter ? '?filtro=' + filter.id : '')}>
        <span className="activity-icon"><Icon size={21} /></span>
        <span className="activity-name">
          <strong>{item.title}</strong>
          <small>{item.id} · {item.location}</small>
          {!!item.assignedTeams?.length && <small>Equipes designadas: {item.assignedTeams.join(", ")}</small>}
        </span>
        <span className="activity-badges"><Badge label={item.priority} /><Badge label={item.status} /></span>
        <ChevronRight className="row-arrow" size={19} />
      </a>
    </li>
  })}</ul> : <p className="empty">Nenhuma ocorrência corresponde aos filtros.</p>
}

function Dashboard({ items, live }: { items: Activity[]; live: boolean }) {
  return <>
    <section className="hero dashboard-intro">
      <div className="hero-content">
        <p className="eyebrow"><Radio size={16} /> Operações urbanas</p>
        <h1>Painel da equipe</h1>
        <p>Acompanhe as ocorrências e organize o trabalho em campo.</p>
        <a className="button lime" href="#/atividades">Minhas demandas <ArrowRight size={18} /></a>
      </div>
      <span className="hero-art" aria-hidden="true"><MapPin strokeWidth={0.8} /></span>
    </section>
    <DemandSummary items={items} />
    <div className="dashboard-map-grid">
      <Suspense fallback={<p className="panel map-loading" role="status">Carregando mapa…</p>}>
        <OccurrenceMap activities={items} compact live={live} />
      </Suspense>
      <section className="panel dashboard-priorities">
        <div className="panel-header">
          <div><h2>Prioridades em campo</h2><p>Ocorrências abertas por ordem de prioridade</p></div>
          <a className="text-link" href="#/atividades">Ver todas <ArrowUpRight size={17} /></a>
        </div>
        <ActivityList items={items.filter(item => !['Concluída', 'Cancelada'].includes(item.status)).slice(0, 4)} />
      </section>
    </div>
  </>
}

function Activities({ items, live, filter, search, onSearch }: {
  items: Activity[]
  live: boolean
  filter?: DemandFilter
  search: DemandSearch
  onSearch: (value: DemandSearch) => void
}) {
  const { query, priority, status } = search
  const terms = searchText(query.trim()).split(/\s+/)
  const filtered = items.filter(item => {
    const text = searchText([item.title, item.id, item.location].join(' '))
    return (!filter || filter.matches(item)) && (priority === 'Todas' || item.priority === priority) &&
      (status === 'Todos' || item.status === status) && terms.every(term => text.includes(term))
  }).sort((a, b) => Number(b.status === 'Em andamento') - Number(a.status === 'Em andamento'))
  const hasSearch = Boolean(query) || priority !== 'Todas' || status !== 'Todos'
  return <>
    <header className="page-header"><h1>Minhas demandas</h1><p>Consulte o local e a prioridade antes de iniciar o atendimento.</p></header>
    <DemandSummary items={items} filter={filter} />
    <section className="panel">
      {filter && <div className="panel-header demand-active-filter">
        <div><h2>{filter.label}</h2><p>{filter.description}</p></div>
        <a className="text-link" href={demandListUrl()} onClick={() => onSearch(defaultSearch)}>Limpar filtro</a>
      </div>}
      <div className="filters work-filters">
        <label className="demand-search">Buscar demandas<input type="search" value={query}
          placeholder="Título, protocolo ou bairro" onChange={event => onSearch({ ...search, query: event.target.value })} /></label>
        <label>Prioridade<select value={priority} onChange={event => onSearch({ ...search, priority: event.target.value })}>
          {['Todas', ...(live ? priorities : priorities.filter(option => items.some(item => item.priority === option)))].map(option => <option key={option}>{option}</option>)}
        </select></label>
        <label>Status<select value={status} onChange={event => onSearch({ ...search, status: event.target.value })}>
          {['Todos', ...(live ? statuses : demoStatuses)].map(option => <option key={option}>{option}</option>)}
        </select></label>
        {hasSearch && <button type="button" className="button demo-link" onClick={() => onSearch(defaultSearch)}>Limpar busca e seleção</button>}
        <span className="result-count" aria-live="polite"><ArrowDown size={14} /> {filtered.length} de {items.length} ocorrências</span>
      </div>
      <ActivityList items={filtered} filter={filter} />
    </section>
  </>
}

function formatOpeningDate(value?: string) {
  // The API supplies a date and time without a time zone.
  const parts = value?.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
  if (!parts) return 'Data de abertura não informada'
  const [, year, month, day, hour, minute] = parts
  return `${day}/${month}/${year} às ${hour}:${minute}`
}

function Details({ item, live, filter, note, photo, onChange }: {
  item: Activity
  live: boolean
  filter?: DemandFilter
  note?: string
  photo?: string
  onChange: (item: Activity, status: Status, note?: string, photo?: string) => Promise<string>
}) {
  const [feedback, setFeedback] = useState('')
  const [completionNote, setCompletionNote] = useState('')
  const [draftPhoto, setDraftPhoto] = useState('')
  const [preparingPhoto, setPreparingPhoto] = useState(false)
  const [draft, setDraft] = useState<{ status: Status; base: Status } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const status = draft?.base === item.status ? draft.status : item.status
  const options = live ? [...new Set([item.status, ...operationalStatuses])] : demoStatuses
  const editable = live && !['Concluída', 'Cancelada', 'Status não reconhecido'].includes(item.status)
  const nextStatus = pendingStatuses.includes(item.status) ? 'Em andamento' :
    item.status === 'Em andamento' ? 'Concluída' : null

  async function save(next: Status) {
    if (submitting || next === item.status) return
    const demoCompletion = !live && next === 'Concluída'
    if (demoCompletion && (!draftPhoto || preparingPhoto)) return
    setSubmitting(true)
    setFeedback('')
    try {
      setFeedback(await onChange(item, next, demoCompletion ? completionNote.trim() : undefined,
        demoCompletion ? draftPhoto : undefined))
      setDraft(null)
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Falha ao salvar o status.')
      setDraft(null)
    } finally {
      setSubmitting(false)
    }
  }
  const destination = item.coordinates?.join(',') ?? item.routeAddress
  const locationLabel = item.address || (item.location !== 'Local não informado' ? item.location :
    item.coordinates?.map(coordinate => coordinate.toFixed(5)).join(', ') || 'Local não informado')
  return <>
    <a className="text-link back" href={demandListUrl(filter)}><ArrowLeft size={18} /> Voltar às demandas</a>
    <header className="page-header detail-header">
      <p className="eyebrow">Protocolo {item.id}</p>
      <h1>{item.title}</h1>
    </header>
    <div className="detail-grid">
      <section className="panel detail order-detail">
        <h2>Dados da ocorrência</h2>
        <dl className="order-fields">
          <div><dt>Status</dt><dd><Badge label={item.status} /></dd></div>
          <div><dt>Prioridade</dt><dd><Badge label={item.priority} /></dd></div>
          <div><dt>Categoria</dt><dd>{item.category}</dd></div>
          <div><dt>Data de abertura</dt><dd>{formatOpeningDate(item.openedAt)}</dd></div>
          <div className="order-field-wide"><dt>Equipe responsável</dt>
            <dd>{item.assignedTeams?.join(', ') || 'Equipe não informada'}</dd>
          </div>
          <div className="order-field-wide"><dt>Endereço ou localização</dt><dd>{locationLabel}</dd></div>
          <div className="order-field-wide order-description"><dt>Descrição</dt><dd>{item.description}</dd></div>
        </dl>
        {item.coordinates ? <Suspense fallback={<p role="status">Carregando mapa da ocorrência…</p>}>
          <OccurrenceMap activities={[item]} focus={item.coordinates} live={live} compact singleOccurrence />
        </Suspense> : <p>Mapa indisponível. Esta ocorrência está sem coordenadas cadastradas.</p>}
        {destination ? <RouteActions key={destination} destination={destination} />
          : <p>Cadastre a localização da OS ou um endereço completo para traçar uma rota.</p>}
      </section>
      <section className="panel detail">
        <h2>Atendimento</h2>
        <AttendanceTiming item={item} />
        {!live && nextStatus === 'Concluída' && <label>Observação da conclusão (opcional)
          <textarea value={completionNote} onChange={event => setCompletionNote(event.target.value)}
            rows={3} maxLength={500} placeholder="Descreva o que foi feito" disabled={submitting} />
        </label>}
        {!live && nextStatus === 'Concluída' && <CompletionPhotoInput photo={draftPhoto}
          onPhoto={setDraftPhoto} onBusy={setPreparingPhoto} disabled={submitting} />}
        {nextStatus && <button type="button" className="button lime"
          disabled={submitting || (!live && nextStatus === 'Concluída' && (!draftPhoto || preparingPhoto))}
          onClick={() => void save(nextStatus)}>
          {submitting ? 'Salvando…' : nextStatus === 'Em andamento' ? 'Iniciar atendimento' : 'Concluir atendimento'}
        </button>}
        {item.status === 'Concluída' && <p className="completion-state"><CheckCircle2 size={18} /> Atendimento concluído</p>}
        {item.status === 'Concluída' && photo && <figure className="completion-photo">
          <figcaption>Foto da conclusão · salva neste navegador</figcaption>
          <img src={photo} alt="Registro fotográfico da conclusão da OS" />
        </figure>}
        {note && <div><h3>Observação da conclusão</h3><p className="completion-note">{note}</p></div>}
        {editable && <details className="status-options">
          <summary>Outras opções de status</summary>
          <form onSubmit={event => { event.preventDefault(); void save(status) }}>
            <label>Status<select value={status} disabled={submitting} onChange={event => {
              const selected = options.find(option => option === event.target.value)
              if (selected) setDraft({ status: selected, base: item.status })
              setFeedback('')
            }}>
              {options.map(option => <option key={option}>{option}</option>)}
            </select></label>
            <button className="button lime" disabled={submitting || status === item.status}>Salvar status</button>
          </form>
        </details>}
        {feedback && <p role="status">{feedback}</p>}
      </section>
    </div>
  </>
}

function Login({ onLogin, onDemo, notice }: { onLogin: (session: Session) => void; onDemo: () => void; notice: string }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return <form className="panel detail login-panel" onSubmit={async event => {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const data = new FormData(form)
    setBusy(true)
    setError('')
    try {
      onLogin(await signIn(String(data.get('email')).trim(), String(data.get('senha'))))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível entrar.')
    } finally {
      form.reset()
      setBusy(false)
    }
  }}>
    <span className="brand-icon" aria-hidden="true"><MapPin size={23} /></span>
    <h1>Acesso da equipe</h1>
    <p>Use a conta de trabalho cadastrada pela Administração.</p>
    <label>E-mail de trabalho<input type="email" name="email" autoComplete="username" required /></label>
    <label>Senha<input type="password" name="senha" autoComplete="current-password" required /></label>
    <button className="button lime" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
    {(error || notice) && <p role="status">{error || notice}</p>}
    <small>Se você ainda não tem uma conta, fale com a Administração.</small>
    <button type="button" className="button demo-link" onClick={onDemo} disabled={busy}>Abrir demonstração</button>
  </form>
}

function App() {
  const [locationPath, setRoute] = useState(() => location.hash.slice(1) || '/')
  const [route, query] = locationPath.split('?', 2)
  const params = new URLSearchParams(query)
  const filterId = params.get('filtro')
  const filter = demandFilters.find(option => option.id === filterId)
  const [saved, setSaved] = useState(loadStatuses)
  const [notes] = useState(loadNotes)
  const [searches, setSearches] = useState<Record<string, DemandSearch>>({})
  const searchKey = filter?.id ?? 'todas'
  const search = searches[searchKey] ?? defaultSearch
  const [demo, setDemo] = useState(!onlineMode)
  const live = onlineMode && !demo

  function openDemo() {
    setDemo(true)
    location.hash = '/atividades'
  }
  const [session, setSession] = useState<Session | null>(null)
  const token = session?.token ?? null
  const isFieldWorker = session?.role === 'SERVIDOR'
  const [notice, setNotice] = useState('')
  const expire = useCallback(() => {
    setNotice('Sua sessão expirou. Entre novamente.')
    setSession(null)
  }, [])
  const shared = useSharedOccurrences(isFieldWorker ? null : token, expire)
  useEffect(() => {
    function onNavigate() {
      setRoute(location.hash.slice(1) || '/')
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onNavigate)
    return () => window.removeEventListener('hashchange', onNavigate)
  }, [])
  const items = useMemo(() => {
    const source = live ? shared.items ?? []  : activities.map(item => {
      const progress = saved[item.id]
      if (!progress) return item
      return {
        ...item,
        status: progress.status,
        completedAt: progress.status === 'Concluída' ? progress.completedAt ?? item.completedAt : undefined,
      }
    })
    return [...source].sort((a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority))
  }, [live, saved, shared.items])
  const selected = route.startsWith('/ocorrencia/') ? items.find(item => route === '/ocorrencia/' + item.id) : undefined

  const mapped = route === '/mapa' ? items.find(item => item.id === params.get('ocorrencia') && item.coordinates) : undefined

  async function updateStatus(item: Activity, status: Status, note?: string, photo?: string) {
    if (live) return shared.save(item, status)
    const progress: SavedAttendance = {
      status,
      completedAt: status === 'Concluída' ? new Date().toISOString() : undefined,
      photo,
      note,
    }
    const next = { ...saved, [item.id]: progress }
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      if (status === 'Concluída') throw new Error('Não foi possível salvar a foto neste dispositivo. A OS segue em andamento. Tente novamente.')
      setSaved(next)
      return 'Status alterado nesta sessão. O armazenamento local está indisponível.'
    }
    setSaved(next)
    return 'Status salvo neste dispositivo.'
  }

  if (live && !token) return <main className="access-page"><Login onLogin={setSession} onDemo={openDemo} notice={notice} /></main>

  if (isFieldWorker) return <main className="access-page">
    <section className="panel detail login-panel">
      <span className="brand-icon" aria-hidden="true"><MapPin size={23} /></span>
      <h1>Demandas da equipe</h1>
      <p>Você entrou com sua conta de campo. As demandas ficarão disponíveis quando o acesso da sua equipe estiver habilitado.</p>
      <button className="button lime" type="button" onClick={() => { setNotice(''); setSession(null) }}>Sair</button>
    </section>
  </main>

  let page
  if (live && !shared.items) page = <p className="panel sync-notice" role="status">{shared.message || 'Consultando demandas…'}</p>
  else if (route === '/') page = <Dashboard items={items} live={live} />
  else if (route === '/atividades') page = <Activities items={items} live={live} filter={filter} search={search}
    onSearch={value => setSearches(current => ({ ...current, [searchKey]: value, ...(value === defaultSearch ? { todas: value } : {}) }))} />
  else if (route === '/mapa') page = <>
    {mapped && <div className="panel panel-header">
      <div><h2>{mapped.title}</h2><p>{mapped.location}</p></div>
      <a className="text-link" href={'#/ocorrencia/' + mapped.id + (filter ? '?filtro=' + filter.id : '')}>Voltar à demanda</a>
    </div>}
    <Suspense fallback={<p role="status">Carregando mapa…</p>}>
      <OccurrenceMap key={mapped?.id ?? "mapa"} activities={items} live={live} focus={mapped?.coordinates ?? undefined} />
    </Suspense>
    <section className="panel"><div className="panel-header"><h2>Todas as ocorrências</h2></div><ActivityList items={items} /></section>
  </>
  else if (selected) page = <Details key={selected.id} item={selected} live={live} filter={filter} note={live ? undefined : saved[selected.id]?.note ?? notes[selected.id]}
    photo={live ? undefined : saved[selected.id]?.photo} onChange={updateStatus} />
  else page = <header className="page-header"><h1>Página indisponível</h1><a className="text-link" href="#/">Voltar ao painel</a></header>

  return <div className="shell">
    <aside className="sidebar">
      <a className="brand" href="#/"><span className="brand-icon"><MapPin size={23} /></span>
        <span>Cidade Ativa<small>Equipe de campo</small></span>
      </a>
      <nav aria-label="Navegação principal">{navigation.map(({ path, title, icon: Icon }) => {
        const active = route === path || (path === '/atividades' && !!selected)
        return <a key={path} href={'#' + path} className={active ? 'active' : undefined}
          aria-current={route === path ? 'page' : undefined}><Icon size={20} />{title}</a>
      })}</nav>
      <div className="sidebar-footer"><span>CA</span><div>Equipe de campo<small>{live ? 'Sistema integrado' : 'Ambiente de demonstração'}</small></div></div>
    </aside>
    <div className="workspace">
      <header className={'topbar' + (onlineMode ? ' topbar-live' : '')}>
        <span>Central de operações</span>
        {live ? <div className="account-controls">
          <button className="button" type="button" onClick={() => void shared.refresh()}>Atualizar</button>
          <button className="button" type="button" onClick={() => { setNotice(''); setSession(null) }}>Sair</button>
        </div> : <div className="account-controls">
          <span className="demo"><i /> Dados fictícios</span>
          {onlineMode && <button className="button" type="button" onClick={() => setDemo(false)}>Sair da demonstração</button>}
        </div>}
      </header>
      <main>{live && shared.items && shared.message && <p className="panel sync-notice" role="status">{shared.message}</p>}{page}</main>
    </div>
  </div>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

