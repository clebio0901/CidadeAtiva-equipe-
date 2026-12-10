import { useState } from 'react'
import { Route } from 'lucide-react'

const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim()

export function RoutePreview({ destination }: { destination: string }) {
  const [origin, setOrigin] = useState('')
  const [locating, setLocating] = useState(false)
  const [message, setMessage] = useState('')
  if (!key) return <p>A prévia nesta tela está indisponível. Use Traçar rota para abrir no Google Maps.</p>

  function locate() {
    if (!navigator.geolocation || !window.isSecureContext) {
      setMessage('A localização está indisponível neste navegador. Use Traçar rota.')
      return
    }
    setLocating(true)
    setMessage('Buscando sua localização…')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setOrigin([coords.latitude, coords.longitude].join(','))
      setLocating(false)
      setMessage('')
    }, error => {
      setLocating(false)
      setMessage(error.code === 1
        ? 'Permita o acesso à localização para visualizar a rota ou use Traçar rota.'
        : 'Sua posição não foi encontrada. Tente novamente ou use Traçar rota.')
    }, { timeout: 12000, maximumAge: 0, enableHighAccuracy: true })
  }

  const src = origin && 'https://www.google.com/maps/embed/v1/directions?' + new URLSearchParams({
    key, origin, destination, mode: 'driving', units: 'metric', language: 'pt-BR', region: 'BR',
  })

  return <section className="route-preview" aria-label="Prévia do trajeto">
    <button type="button" className="button" disabled={locating} onClick={locate}>
      <Route size={17} aria-hidden="true" />
      {origin ? 'Atualizar localização' : 'Visualizar rota'}
    </button>
    {!src && <p>Ao visualizar, sua localização atual será enviada ao Google Maps para calcular o trajeto.</p>}
    {message && <p role="status">{message}</p>}
    {src && <iframe title="Rota da sua localização até a ordem de serviço" src={src}
      referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />}
  </section>
}
