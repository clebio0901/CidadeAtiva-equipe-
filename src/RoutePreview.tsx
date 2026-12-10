import { useEffect, useRef, useState } from 'react'
import { Navigation } from 'lucide-react'
import { googleDirections, readCurrentRouteOrigin } from './routeLocation'

export function RouteActions({ destination }: { destination: string }) {
  const requestId = useRef(0)
  const [locating, setLocating] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => () => { requestId.current += 1 }, [])

  async function locate() {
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
      window.location.assign(googleDirections(destination, currentOrigin))
    } catch (error) {
      if (id !== requestId.current) return
      setMessage((error as GeolocationPositionError)?.code === 1
        ? 'A localização está bloqueada. Libere o acesso nas permissões do site ou do aplicativo e tente novamente.'
        : 'Sua posição atual não foi encontrada. Verifique se a localização do dispositivo está ligada e tente novamente.')
    } finally {
      if (id === requestId.current) setLocating(false)
    }
  }

  return <section className="route-preview" aria-label="Trajeto até a ocorrência">
    <button type="button" className="button lime" disabled={locating} onClick={() => void locate()}>
      <Navigation size={17} aria-hidden="true" /> Traçar rota
    </button>
    <p>O Google Maps usa a localização atual deste dispositivo como ponto de partida.</p>
    {message && <p role="status">{message}</p>}
  </section>
}
