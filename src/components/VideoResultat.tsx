import { useEffect, useRef, useState } from 'react'
import { evenementVideo, lireEtatVideo, type EtatVideo } from '../api/client'

interface LecteurProps {
  jeton: string
  videoUrl: string
  afficheUrl: string | null
}

export function VideoResultat({ jeton, videoUrl, afficheUrl }: LecteurProps) {
  const lectureEnvoyee = useRef(false)
  return (
    <video className="mx-auto mt-6 block aspect-[9/16] w-full max-w-sm"
      controls playsInline preload="none" src={videoUrl} poster={afficheUrl ?? undefined}
      aria-label="Votre vidéo de résultat"
      onPlay={() => {
        if (lectureEnvoyee.current) return
        lectureEnvoyee.current = true
        evenementVideo(jeton, 'lecture')
      }}
      onEnded={() => evenementVideo(jeton, 'fin')}
    />
  )
}

function VideoEnPreparation({ jeton }: { jeton: string }) {
  const [video, setVideo] = useState<EtatVideo | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    const limite = Date.now() + 360_000
    let enCours = false
    const intervalle = setInterval(interroger, 5000)
    const expiration = setTimeout(arreter, 360_000)

    function arreter() {
      clearInterval(intervalle)
      clearTimeout(expiration)
      controller.abort()
    }

    async function interroger() {
      if (Date.now() >= limite) return arreter()
      if (enCours) return
      enCours = true
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)])
        const etat = await lireEtatVideo(jeton, signal)
        if (controller.signal.aborted || Date.now() >= limite) return
        if (etat?.statut === 'prete' || etat?.statut === 'absente') {
          setVideo(etat)
          arreter()
        }
      } catch {
        // Une réponse réseau manquée peut être relue au prochain intervalle.
      } finally {
        enCours = false
      }
    }

    void interroger()
    return arreter
  }, [jeton])
  return video?.statut === 'prete' && video.videoUrl
    ? <VideoResultat jeton={jeton} videoUrl={video.videoUrl} afficheUrl={video.afficheUrl} />
    : null
}

export function VideoDuJeton({ jeton }: { jeton?: string | null }) {
  return jeton ? <VideoEnPreparation key={jeton} jeton={jeton} /> : null
}
