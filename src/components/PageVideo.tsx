import { evenementVideo } from '../api/client'
import { BoutonAppel } from './BoutonAppel'
import { DisclaimerFooter } from './DisclaimerFooter'
import { VideoDuJeton } from './VideoResultat'

export function PageVideo({ jeton }: { jeton: string }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-6 py-6">
      <VideoDuJeton jeton={jeton} />
      <BoutonAppel onClick={() => evenementVideo(jeton, 'clic_appel')} />
      <DisclaimerFooter />
    </main>
  )
}
