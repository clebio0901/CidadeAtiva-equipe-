import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LocateFixed, Maximize2, Minimize2 } from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { categories, priorities, type Activity } from './data'
import GoogleMap, { hasGoogleMaps } from './GoogleMap'

const center: [number, number] = [-7.6703, -36.8828]
const layers = {
  satellite: {
    url: 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?blankTile=false',
    maxNativeZoom: 18,
    attribution: 'Esri, Maxar, Earthstar Geographics e comunidade GIS',
  },
  streets: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
} as const

export default function OccurrenceMap({ activities, compact = false, live = false, focus, singleOccurrence = false }: { activities: Activity[]; compact?: boolean; live?: boolean; focus?: [number, number]; singleOccurrence?: boolean }) {
  const initialZoom = focus ? 17 : compact ? 14 : 15
  const [latitude, longitude] = focus ?? center
  const Heading = compact ? 'h2' : 'h1'
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const resetGoogle = useRef<(() => void) | null>(null)
  const [googleUnavailable, setGoogleUnavailable] = useState(false)
  const useGoogle = hasGoogleMaps && !googleUnavailable
  const fallBack = useCallback(() => setGoogleUnavailable(true), [])
  const [layer, setLayer] = useState<keyof typeof layers>('satellite')
  const [category, setCategory] = useState('')
  const [assignedOnly, setAssignedOnly] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [failedLayer, setFailedLayer] = useState<keyof typeof layers | null>(null)
  const availableCategories = live
    ? [...new Set(activities.map(item => item.category))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
    : Object.keys(categories)
  const selectedCategory = availableCategories.includes(category) ? category : ''
  const visibleActivities = useMemo(() => activities.filter(item =>
    !assignedOnly || Boolean(item.assignedTeams?.length)), [activities, assignedOnly])
  const count = visibleActivities.filter(item => item.coordinates && (!selectedCategory || item.category === selectedCategory)).length

  useEffect(() => {
    const element = container.current
    if (!element) return
    const instance = L.map(element, { scrollWheelZoom: true, zoomControl: false }).setView([latitude, longitude], initialZoom)
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Aproximar', zoomOutTitle: 'Afastar' }).addTo(instance)
    instance.attributionControl.setPrefix(false)
    map.current = instance
    const resize = new ResizeObserver(() => instance.invalidateSize())
    resize.observe(element)
    return () => {
      resize.disconnect()
      instance.remove()
      map.current = null
    }
  }, [latitude, longitude, initialZoom, useGoogle])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    const config = layers[layer]
    const tiles = L.tileLayer(config.url, { ...config, maxZoom: 19 })
    let loadedTile = false
    tiles.on('loading', () => { loadedTile = false })
    tiles.on('tileload', () => { loadedTile = true })
    tiles.on('load', () => setFailedLayer(loadedTile ? null : layer))
    tiles.addTo(instance)
    return () => {
      tiles.off()
      tiles.remove()
    }
  }, [layer, useGoogle])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    const markers = L.layerGroup().addTo(instance)
    for (const activity of visibleActivities) {
      if (!activity.coordinates || (selectedCategory && activity.category !== selectedCategory)) continue
      const popup = document.createElement('a')
      popup.href = '#/ocorrencia/' + activity.id
      popup.textContent = activity.title + ' · Ver detalhes'
      const content = document.createElement('div')
      content.append(popup)
      if (activity.assignedTeams?.length) {
        const teams = document.createElement('p')
        teams.textContent = 'Equipes: ' + activity.assignedTeams.join(', ')
        content.append(teams)
      }
      const priority = priorities.indexOf(activity.priority)
      L.marker(activity.coordinates, {
        title: activity.title + ' · Prioridade ' + activity.priority,
        icon: L.divIcon({
          className: 'map-pin map-pin-' + priority,
          html: '<span></span>',
          iconSize: [30, 38],
          iconAnchor: [15, 37],
          popupAnchor: [0, -33],
        }),
      }).bindPopup(content).addTo(markers)
    }
    return () => { markers.remove() }
  }, [visibleActivities, selectedCategory, useGoogle])

  useEffect(() => {
    if (!expanded) return
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [expanded])

  return <section aria-labelledby="map-title" className={'panel map-panel' + (compact ? ' map-panel-compact' : '') + (expanded ? ' map-panel-expanded' : '')}>
    <div className="map-toolbar">
      <div>
        <Heading className="map-title" id="map-title">{singleOccurrence ? 'Local da ocorrência' : 'Mapa de ocorrências · Sumé-PB'}</Heading>
        {!singleOccurrence && <p aria-live="polite">{count} {count === 1 ? 'ponto' : 'pontos'}{live ? '' : count === 1 ? ' fictício' : ' fictícios'}</p>}
      </div>
      {!singleOccurrence && <div className="map-actions">
        <select aria-label="Filtrar por categoria" value={selectedCategory} onChange={event => setCategory(event.target.value)}>
          <option value="">Todas as categorias</option>
          {availableCategories.map(name => <option key={name}>{name}</option>)}
        </select>
        {live && <label className="map-assigned-filter">
          <input type="checkbox" checked={assignedOnly} onChange={event => setAssignedOnly(event.target.checked)} />
          Só ordens atribuídas
        </label>}
        <button type="button" title="Centralizar em Sumé" aria-label="Centralizar em Sumé"
          onClick={() => useGoogle ? resetGoogle.current?.() : map.current?.setView(center, compact ? 14 : 15)}><LocateFixed size={19} /></button>
        <button type="button" title={expanded ? 'Reduzir mapa' : 'Ampliar mapa'}
          aria-label={expanded ? 'Reduzir mapa' : 'Ampliar mapa'} aria-expanded={expanded}
          onClick={() => setExpanded(value => !value)}>
          {expanded ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
        </button>
      </div>}
    </div>
    <div className="map-frame">
      {useGoogle
        ? <GoogleMap activities={visibleActivities} category={selectedCategory} center={[latitude, longitude]} zoom={initialZoom}
          layer={layer} reset={resetGoogle} onUnavailable={fallBack} />
        : <div className="map" ref={container} aria-label="Mapa interativo de Sumé-PB" />}
      <select className="map-layer" aria-label="Visualização do mapa" value={layer} onChange={event => {
        setFailedLayer(null)
        setLayer(event.target.value === 'streets' ? 'streets' : 'satellite')
      }}>
        <option value="satellite">Satélite</option>
        <option value="streets">Ruas</option>
      </select>
    </div>
    {!singleOccurrence && <div className="map-legend" aria-label="Prioridade dos marcadores">
      {priorities.map((name, index) => <span key={name}><i className={'map-pin-' + index} />{name}</span>)}
    </div>}
    {googleUnavailable && <p role="status">Google Maps indisponível. Exibindo o mapa alternativo.</p>}
    {failedLayer === layer && <p role="status">A camada {layer === 'satellite' ? 'Satélite' : 'Ruas'} está indisponível. Experimente a outra visualização.</p>}
  </section>
}

