export function googleDirections(destination: string, origin: string) {
  return 'https://www.google.com/maps/dir/?' + new URLSearchParams({
    api: '1', origin, destination, dir_action: 'navigate',
  })
}

export function readCurrentRouteOrigin(geolocation: Pick<Geolocation, 'getCurrentPosition'>): Promise<string> {
  return new Promise((resolve, reject) => {
    geolocation.getCurrentPosition(({ coords }) => {
      resolve([coords.latitude, coords.longitude].join(','))
    }, reject, { timeout: 12000, maximumAge: 0, enableHighAccuracy: true })
  })
}
