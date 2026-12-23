import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Navigation } from 'lucide-react'
import { googleDirectionsEmbed, readCurrentRouteOrigin } from './routeLocation'

const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim()

export function RouteActions({ destination, children }: { destination?: string; children: ReactNode }) {
  const [origin, setOrigin] = useState('')
  const requestId = useRef(0)
  const [locating, setLocating] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => () => { requestId.current += 1 }, [])

  async function locate() {
    if (!mapsKey || !destination) return
    if (!navigator.geolocation || !window.isSecureContext) {
      setMessage('A localização está indisponível neste navegador.')
      return
    }
    const id = ++requestId.current
    setLocating(true)
    setMessage('Buscando sua localização atual…')
    try {
      const currentOrigin = await readCurrentRouteOrigin(navigator.geolocation)
      if (id !== requestId.current) return
      setMessage('')
      setOrigin(currentOrigin)
    } catch (error) {
      if (id !== requestId.current) return
      setMessage((error as GeolocationPositionError)?.code === 1
        ? 'A localização está bloqueada. Libere o acesso nas permissões do site ou do aplicativo e tente novamente.'
        : 'Sua posição atual não foi encontrada. Verifique se a localização do dispositivo está ligada e tente novamente.')
    } finally {
      if (id === requestId.current) setLocating(false)
    }
  }

  const route = origin && mapsKey && destination ? googleDirectionsEmbed(mapsKey, destination, origin) : undefined

  return <section className="route-preview" aria-label="Mapa da ordem de serviço">
    {route ? <iframe className="route-map" title="Trajeto da sua localização até a ocorrência"
      src={route} referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /> : children}
    {destination ? <>
      <button type="button" className="button lime" disabled={locating || !mapsKey} onClick={() => void locate()}>
        <Navigation size={17} aria-hidden="true" /> {route ? 'Atualizar rota' : 'Traçar rota'}
      </button>
      <p>{mapsKey ? 'Sua localização atual é enviada ao Google Maps para calcular o trajeto.'
        : 'O mapa de rotas do Google Maps ainda precisa ser configurado.'}</p>
    </> : <p>Cadastre a localização da OS ou um endereço completo para traçar uma rota.</p>}
    {message && <p role="status">{message}</p>}
  </section>
}
