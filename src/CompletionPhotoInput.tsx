import { useState } from 'react'

async function preparePhoto(file: File) {
  if (!file.type.startsWith('image/') || file.size > 15 * 1024 * 1024) {
    throw new Error('Selecione uma imagem de até 15 MB.')
  }
  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw new Error()
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.8)
  } finally {
    bitmap.close()
  }
}

export function CompletionPhotoInput({ photo, onPhoto, onBusy, disabled }: {
  photo: string
  onPhoto: (photo: string) => void
  onBusy: (busy: boolean) => void
  disabled: boolean
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function select(file?: File) {
    if (!file || busy) return
    setBusy(true)
    onBusy(true)
    setError('')
    try {
      onPhoto(await preparePhoto(file))
    } catch (reason) {
      setError(reason instanceof Error && reason.message === 'Selecione uma imagem de até 15 MB.'
        ? reason.message : 'Não foi possível abrir a imagem. Escolha outra foto.')
    } finally {
      setBusy(false)
      onBusy(false)
    }
  }

  return <fieldset className="completion-photo" disabled={disabled || busy}>
    <legend>Foto da conclusão</legend>
    <p>Adicione uma foto para concluir a OS de demonstração. Ela fica salva neste navegador.</p>
    <label>Tirar foto<input type="file" accept="image/*" capture="environment"
      onChange={event => { void select(event.target.files?.[0]); event.target.value = '' }} /></label>
    <label>{photo ? 'Substituir foto' : 'Selecionar foto'}<input type="file" accept="image/*"
      onChange={event => { void select(event.target.files?.[0]); event.target.value = '' }} /></label>
    {busy && <p role="status">Preparando foto…</p>}
    {error && <p role="alert">{error}</p>}
    {photo && <>
      <img src={photo} alt="Prévia da foto da conclusão" />
      <button type="button" className="button" onClick={() => {
        onPhoto('')
        setError('')
      }}>Remover foto</button>
    </>}
  </fieldset>
}
