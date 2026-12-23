export function googleDirectionsEmbed(key: string, destination: string, origin: string) {
  return 'https://www.google.com/maps/embed/v1/directions?' + new URLSearchParams({
    key, origin, destination, mode: 'driving', maptype: 'satellite',
    units: 'metric', language: 'pt-BR', region: 'BR',
  })
}

export function readCurrentRouteOrigin(geolocation: Pick<Geolocation, 'getCurrentPosition'>): Promise<string> {
  return new Promise((resolve, reject) => {
    geolocation.getCurrentPosition(({ coords }) => {
      resolve([coords.latitude, coords.longitude].join(','))
    }, reject, { timeout: 12000, maximumAge: 0, enableHighAccuracy: true })
  })
}
