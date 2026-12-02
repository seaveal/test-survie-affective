import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { PageVideo } from './PageVideo'
import { VideoDuJeton, VideoResultat } from './VideoResultat'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function reponse(statut: string) {
  return Response.json({ statut, videoUrl: '/film.mp4', afficheUrl: '/affiche.jpg' })
}

it('attend une lecture manuelle et mesure la première lecture puis la fin', () => {
  const fetch = vi.fn().mockResolvedValue(new Response())
  vi.stubGlobal('fetch', fetch)
  render(<VideoResultat jeton="abc" videoUrl="/film.mp4" afficheUrl="/affiche.jpg" />)
  const video = screen.getByLabelText('Votre vidéo de résultat')
  for (const attr of ['controls', 'playsinline']) expect(video).toHaveAttribute(attr)
  expect(video).not.toHaveAttribute('autoplay')
  expect(video).toHaveAttribute('preload', 'none')
  expect(video).toHaveAttribute('poster', '/affiche.jpg')
  expect(fetch).not.toHaveBeenCalled()
  fireEvent.play(video)
  fireEvent.pause(video)
  fireEvent.play(video)
  fireEvent.ended(video)
  expect(fetch.mock.calls.map(([url, init]) => [new URL(url).pathname, init.method, JSON.parse(init.body)])).toEqual([
    ['/api/video-resultat/abc/evenement', 'POST', { type: 'lecture' }],
    ['/api/video-resultat/abc/evenement', 'POST', { type: 'fin' }],
  ])
})

async function avancer(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms))
}

it('interroge uniquement avec jeton, récupère après une panne et arrête dès que la vidéo est prête', async () => {
  vi.useFakeTimers()
  const fetch = vi.fn().mockResolvedValueOnce(reponse('en_preparation'))
    .mockRejectedValueOnce(new Error()).mockResolvedValueOnce(reponse('prete'))
  vi.stubGlobal('fetch', fetch)
  const vue = render(<VideoDuJeton jeton={null} />)
  expect(fetch).not.toHaveBeenCalled()
  vue.rerender(<VideoDuJeton jeton="abc" />)
  await avancer(4999)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(vue.container).toBeEmptyDOMElement()
  await avancer(1)
  expect(fetch).toHaveBeenCalledTimes(2)
  await avancer(5000)
  expect(screen.getByLabelText('Votre vidéo de résultat')).toHaveAttribute('src', '/film.mp4')
  await avancer(360000)
  expect(fetch).toHaveBeenCalledTimes(3)
})

it('cesse les demandes au bout de six minutes', async () => {
  vi.useFakeTimers()
  const fetch = vi.fn(async () => reponse('en_preparation'))
  vi.stubGlobal('fetch', fetch)
  render(<VideoDuJeton jeton="abc" />)
  await avancer(359999)
  expect(fetch).toHaveBeenCalledTimes(72)
  await avancer(30000)
  expect(fetch).toHaveBeenCalledTimes(72)
})

it('annule la lecture du statut au démontage', async () => {
  vi.useFakeTimers()
  const fetch = vi.fn().mockReturnValue(new Promise(() => {}))
  vi.stubGlobal('fetch', fetch)
  const vue = render(<VideoDuJeton jeton="abc" />)
  const signal = fetch.mock.calls[0][1].signal
  vue.unmount()
  expect(signal.aborted).toBe(true)
  await avancer(10000)
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('conserve le bouton et l’avertissement quand la vidéo est absente et mesure le clic', async () => {
  vi.useFakeTimers()
  const fetch = vi.fn().mockResolvedValueOnce(reponse('absente')).mockResolvedValue(new Response())
  vi.stubGlobal('fetch', fetch)
  render(<PageVideo jeton="expire" />)
  await avancer(10000)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(screen.queryByLabelText('Votre vidéo de résultat')).toBeNull()
  expect(screen.getByText('Avertissement.')).toBeVisible()
  const lien = screen.getByRole('link', { name: 'Demander mon appel de 45 minutes' })
  expect(lien).toHaveAttribute('href', 'https://h3c.fr/rdv-test')
  lien.addEventListener('click', event => event.preventDefault())
  fireEvent.click(lien)
  expect(fetch).toHaveBeenLastCalledWith(expect.stringContaining('/api/video-resultat/expire/evenement'),
    expect.objectContaining({ body: JSON.stringify({ type: 'clic_appel' }), keepalive: true }))
})
