// Parcours de la page /rdv/ contre une API simulée : chaque échec prévu par le contrat
// (PLAN du chantier RDV page maison, « Contrat de l'API ») et les fuseaux de la règle unique.
// Aucune requête ne sort : tout ce qui n'est pas localhost est simulé ou coupé.
import { expect, test, type Page, type Request } from '@playwright/test'

const API = 'https://api.souverainauquotidien.com'
const ms = (iso: string) => Date.parse(iso)
// Vendredi 6/11/2026 : 18:30 et 19:00 à Paris (UTC+1) ; samedi 7/11 10:00.
const CRENEAUX = [ms('2026-11-06T17:30:00Z'), ms('2026-11-06T18:00:00Z'), ms('2026-11-07T09:00:00Z')]

interface Reponse { status: number; body?: unknown; delai?: number }
interface Options {
  creneaux?: number[] | 'panne' | Reponse
  reserver?: Reponse[]
  email?: string | null
  doublon?: boolean
}
interface Journal { reserver: Record<string, unknown>[]; creneaux: number; email: Record<string, unknown>[]; ycbm: string[]; verifier: Record<string, unknown>[]; vues: string[]; jalons: string[] }

async function simuler(page: Page, o: Options = {}): Promise<Journal> {
  const j: Journal = { reserver: [], creneaux: 0, email: [], ycbm: [], verifier: [], vues: [], jalons: [] }
  const reponses = [...(o.reserver ?? [{ status: 200 }])]
  await page.route(/^https?:\/\/(?!localhost)/, async (route, req: Request) => {
    const u = new URL(req.url())
    if (u.hostname.endsWith('youcanbook.me')) {
      j.ycbm.push(req.url())
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Agenda YouCanBookMe</h1>' })
    }
    if (u.origin !== API) return route.abort()
    if (u.pathname === '/api/rdv/creneaux') {
      j.creneaux++
      const c = o.creneaux ?? CRENEAUX
      if (c === 'panne') return route.abort('connectionrefused')
      if (!Array.isArray(c)) return route.fulfill({ status: c.status, json: c.body })
      return route.fulfill({ status: 200, json: { creneaux: c, duree_min: 45, page: 'https://cyrillenovou-45mn.youcanbook.me/' } })
    }
    if (u.pathname === '/api/rdv/reserver') {
      const corps = req.postDataJSON() as Record<string, unknown>
      j.reserver.push(corps)
      const r = reponses.length > 1 ? reponses.shift()! : reponses[0]
      if (r.delai) await new Promise((fin) => setTimeout(fin, r.delai))
      const body = r.status === 200 ? { ok: true, creneau: corps.creneau, fuseau: corps.fuseau, event_id: 'evt-1', ...(r.body as object) } : r.body
      return route.fulfill({ status: r.status, json: body })
    }
    if (u.pathname === '/api/rdv/verifier') {
      j.verifier.push(req.postDataJSON() as Record<string, unknown>)
      return route.fulfill({ status: 200, json: { deja_demande: o.doublon ?? false } })
    }
    if (u.pathname === '/api/rdv/email') {
      j.email.push(req.postDataJSON() as Record<string, unknown>)
      return route.fulfill({ status: 200, json: { email: o.email ?? null } })
    }
    if (u.pathname.startsWith('/api/capi/')) j.vues.push(req.postData() ?? '') // page-view, page-vue du bloc de suivi
    if (u.pathname === '/api/test-jalon') j.jalons.push((req.postDataJSON() as { jalon: string }).jalon)
    return route.fulfill({ status: 204, body: '' }) // jalons, page-view
  })
  return j
}

async function ouvrir(page: Page, chemin = '/rdv/') {
  await page.goto(chemin)
  await page.locator('#h3c-refuse').click({ timeout: 3000 }).catch(() => {})
  if (await page.getByTestId('cta-haut').count()) await page.getByTestId('cta-haut').click()
}

const continuer = (page: Page) => page.getByRole('button', { name: 'Continuer' }).click()

async function jusquAuCreneau(page: Page, { provenance = true, attendre = true } = {}) {
  await page.getByLabel('Quel est votre prénom ?').fill('Jane')
  await continuer(page)
  await page.getByLabel('Quelle situation relationnelle souhaitez-vous travailler ?').fill('Je rejoue le même scénario.')
  await continuer(page)
  await page.getByRole('radio', { name: 'Plus de 2 ans' }).click()
  await expect(page.getByRole('heading', { name: 'Qu’aimeriez-vous vivre autrement ?' })).toBeVisible()
  await page.getByLabel('Qu’aimeriez-vous vivre autrement ?').fill('Ne plus rejouer la même histoire.')
  await continuer(page)
  await page.getByLabel('Votre nom').fill('Doe')
  await page.getByLabel('Votre adresse e-mail').fill('jane@example.com')
  await page.getByLabel('Votre numéro de téléphone').fill('06 12 34 56 78')
  await continuer(page)
  if (provenance) await page.getByRole('radio', { name: 'je ne sais plus' }).click()
  if (attendre) await expect(page.getByRole('heading', { name: 'Choisissez le créneau de votre rendez-vous' })).toBeVisible()
}

test('parcours complet à Paris : une demande, la confirmation, rien de redemandé', async ({ page }) => {
  const j = await simuler(page)
  await ouvrir(page)
  await jusquAuCreneau(page)
  await expect(page.getByText('heure de Paris')).toBeVisible()
  await expect(page.getByText('Jane Doe')).toBeVisible()
  await page.getByRole('radio', { name: '18:30' }).click()
  await page.getByRole('button', { name: 'Demander ce créneau' }).click()
  await expect(page.getByText('Votre demande est bien envoyée.', { exact: false })).toBeVisible()
  await expect(page.getByText('vendredi 6 novembre à 18:30 (heure de Paris)')).toBeVisible()
  // Porte WhatsApp vers le 06 (lot 2 bis) : sur la confirmation, sous les étapes, jamais une case cochée.
  const wa = page.getByRole('link', { name: 'Écrivez-moi sur WhatsApp' })
  await expect(wa).toBeVisible()
  await expect(wa).toHaveAttribute('href', 'https://h3c.fr/wa-rdv-confirm')
  await expect(wa).toHaveAttribute('target', '_blank')
  expect(j.reserver).toHaveLength(1)
  const c = j.reserver[0]
  expect(c).toMatchObject({
    prenom: 'Jane', nom: 'Doe', email: 'jane@example.com', telephone: '06 12 34 56 78',
    situation: 'Je rejoue le même scénario.', anciennete: 'Plus de 2 ans', objectif: 'Ne plus rejouer la même histoire.',
    provenance: 'je ne sais plus', origine: '', creneau: CRENEAUX[0], fuseau: 'Europe/Paris',
    sms_rappels: false, site_web: '',
  })
  expect(typeof c.cle).toBe('string')
  expect(c.duree_ms as number).toBeGreaterThan(0)
})

test('jeton du formulaire (art. 82) : sans accord ni rangé ni joint aux vues, rangé avec, effacé au retrait', async ({ page }) => {
  const JETON = 'h1.' + 'F'.repeat(40)
  const j = await simuler(page, { reserver: [{ status: 200, body: { contact: JETON } }] })
  const stocke = () => page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie)
  const vuesAvecJeton = () => j.vues.filter((v) => v.includes(JETON)).length
  const demander = async () => {
    await jusquAuCreneau(page)
    await page.getByRole('radio', { name: '18:30' }).click()
    await page.getByRole('button', { name: 'Demander ce créneau' }).click()
    await expect(page.getByText('Votre demande est bien envoyée.', { exact: false })).toBeVisible()
  }
  // 1. Bandeau refusé (`ouvrir`) : rien nulle part, aucune vue avec le jeton.
  await ouvrir(page)
  await demander()
  expect(await stocke()).not.toContain(JETON)
  await page.reload({ waitUntil: 'networkidle' })
  expect(j.vues.length).toBeGreaterThan(0)
  expect(vuesAvecJeton()).toBe(0)
  // 2. Accord « mesure d'audience » : rangé, et le bloc le joint aux vues suivantes.
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  await page.goto('/rdv/')
  await page.locator('#h3c-accept').click()
  if (await page.getByTestId('cta-haut').count()) await page.getByTestId('cta-haut').click()
  await demander()
  expect(await stocke()).toContain(JETON)
  await page.reload({ waitUntil: 'networkidle' })
  expect(vuesAvecJeton()).toBeGreaterThan(0)
  // 3. Retrait dans le bandeau : effacé tout de suite, plus aucune vue avec le jeton.
  await page.locator('#h3c-reopen').click()
  await page.locator('#h3c-refuse').click()
  expect(await stocke()).not.toContain(JETON)
  const avant = vuesAvecJeton()
  await page.reload({ waitUntil: 'networkidle' })
  expect(vuesAvecJeton()).toBe(avant)
})

test('lien avec un code h3c : pas de question de provenance, ORIGINE transmise', async ({ page }) => {
  const j = await simuler(page)
  await ouvrir(page, '/rdv/?h3c=zRH7M')
  await jusquAuCreneau(page, { provenance: false })
  await page.getByRole('radio', { name: '19:00' }).click()
  await page.getByRole('button', { name: 'Demander ce créneau' }).click()
  await expect(page.getByText('Votre demande est bien envoyée.', { exact: false })).toBeVisible()
  expect(j.reserver[0]).toMatchObject({ origine: 'zRH7M', provenance: '', creneau: CRENEAUX[1] })
})

test('créneau pris (410 à la confirmation) : message, créneaux relus, réponses gardées', async ({ page }) => {
  const j = await simuler(page, {
    reserver: [{ status: 410, body: { detail: { code: 'creneau_pris' } } }, { status: 200 }],
  })
  await ouvrir(page)
  await jusquAuCreneau(page)
  const avant = j.creneaux
  await page.getByRole('radio', { name: '18:30' }).click()
  await page.getByRole('button', { name: 'Demander ce créneau' }).click()
  await expect(page.getByText('Ce créneau vient d’être pris.', { exact: false })).toBeVisible()
  await expect.poll(() => j.creneaux).toBeGreaterThan(avant)
  await page.getByRole('radio', { name: '19:00' }).click()
  await page.getByRole('button', { name: 'Demander ce créneau' }).click()
  await expect(page.getByText('Votre demande est bien envoyée.', { exact: false })).toBeVisible()
  expect(j.reserver).toHaveLength(2)
  expect(j.reserver[1]).toMatchObject({ situation: 'Je rejoue le même scénario.', creneau: CRENEAUX[1] })
  expect(j.reserver[1].cle).not.toBe(j.reserver[0].cle)
})

test('téléphone refusé (422) : retour à l\'écran des coordonnées, puis demande acceptée', async ({ page }) => {
  const j = await simuler(page, {
    reserver: [
      { status: 422, body: { detail: { code: 'champ_refuse', champ: 'telephone', message: 'Ce numéro n’est pas un mobile valide.' } } },
      { status: 200 },
    ],
  })
  await ouvrir(page)
  await jusquAuCreneau(page)
  await page.getByRole('radio', { name: '18:30' }).click()
  await page.getByRole('button', { name: 'Demander ce créneau' }).click()
  await expect(page.getByRole('heading', { name: 'Vos coordonnées' })).toBeVisible()
  await expect(page.getByText('Ce numéro n’est pas un mobile valide.')).toBeVisible()
  await page.getByLabel('Votre numéro de téléphone').fill('+33 6 98 76 54 32')
  await continuer(page)
  await page.getByRole('radio', { name: 'je ne sais plus' }).click()
  await page.getByRole('radio', { name: '18:30' }).click()
  await page.getByRole('button', { name: 'Demander ce créneau' }).click()
  await expect(page.getByText('Votre demande est bien envoyée.', { exact: false })).toBeVisible()
  expect(j.reserver[1]).toMatchObject({ telephone: '+33 6 98 76 54 32' })
})

// Cyrille, 16/11/2026 (« 2:oui ») : objectif et provenance obligatoires, aucune mention « Facultatif ».
test('objectif et provenance : impossible de continuer sans répondre', async ({ page }) => {
  const j = await simuler(page)
  await ouvrir(page)
  await page.getByLabel('Quel est votre prénom ?').fill('Jane')
  await continuer(page)
  await page.getByLabel('Quelle situation relationnelle souhaitez-vous travailler ?').fill('Je rejoue le même scénario.')
  await continuer(page)
  await page.getByRole('radio', { name: 'Plus de 2 ans' }).click()
  await expect(page.getByRole('heading', { name: 'Qu’aimeriez-vous vivre autrement ?' })).toBeVisible()
  await expect(page.getByText('Facultatif', { exact: true })).toHaveCount(0)
  await page.getByLabel('Qu’aimeriez-vous vivre autrement ?').fill('   ')
  await continuer(page)
  await expect(page.getByText('cette réponse est nécessaire pour continuer', { exact: false })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Qu’aimeriez-vous vivre autrement ?' })).toBeVisible()
  await page.getByLabel('Qu’aimeriez-vous vivre autrement ?').fill('Ne plus rejouer la même histoire.')
  await continuer(page)
  await page.getByLabel('Votre nom').fill('Doe')
  await page.getByLabel('Votre adresse e-mail').fill('jane@example.com')
  await page.getByLabel('Votre numéro de téléphone').fill('06 12 34 56 78')
  await continuer(page)
  await expect(page.getByRole('heading', { name: 'Comment avez-vous découvert cet appel ?' })).toBeVisible()
  await continuer(page)
  await expect(page.getByText('Choisissez une réponse.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Comment avez-vous découvert cet appel ?' })).toBeVisible()
  await page.getByRole('radio', { name: 'une vidéo YouTube' }).click()
  await expect(page.getByRole('heading', { name: 'Choisissez le créneau de votre rendez-vous' })).toBeVisible()
  expect(j.reserver).toHaveLength(0)
})

// Plan du 16/11/2026, lot 2 : plus jamais YouCanBookMe, plus aucune donnée dans une adresse.
test('serveur injoignable : un message et l’adresse de contact, aucune autre page, rien dans l’adresse', async ({ page }) => {
  const j = await simuler(page, { creneaux: 'panne' })
  await ouvrir(page, '/rdv/?h3c=zRH7M')
  await jusquAuCreneau(page, { provenance: false, attendre: false })
  await expect(page.getByRole('heading', { name: 'La demande ne peut pas partir pour le moment' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('link', { name: 'cyrille@souverainauquotidien.com' })).toHaveAttribute('href', 'mailto:cyrille@souverainauquotidien.com')
  expect(j.ycbm).toHaveLength(0)
  expect(j.reserver).toHaveLength(0)
  expect(page.url()).not.toMatch(/Jane|Doe|example|0612|youcanbook/i)
  // Les réponses restent dans l'onglet : « Réessayer » recharge sans rien perdre.
  expect(await page.evaluate(() => sessionStorage.getItem('rdv.etat'))).toContain('Je rejoue le même scénario.')
})

test('drapeau éteint : le message tout de suite, jamais une autre page, l’adresse nettoyée', async ({ page }) => {
  const j = await simuler(page, {
    creneaux: { status: 503, body: { detail: { code: 'inactive', page: 'https://cyrillenovou-45mn.youcanbook.me/' } } },
  })
  await page.goto('/rdv/?h3c=abc&EMAIL=jane%40example.com')
  await expect(page.getByRole('heading', { name: 'La demande ne peut pas partir pour le moment' })).toBeVisible()
  expect(j.ycbm).toHaveLength(0)
  expect(page.url()).not.toContain('jane')
})

test('lien de Ficiel ou d’un email (prénom, nom, email, téléphone) : pré-remplis, retirés de l’adresse, case jamais cochée', async ({ page }) => {
  const j = await simuler(page)
  await ouvrir(page, '/rdv/?FNAME=Jane&LNAME=Doe&EMAIL=jane%40example.com&PHONE=%2B33612345678&h3c=fic01')
  await expect.poll(() => page.url()).not.toMatch(/Jane|Doe|jane|336/)
  expect(new URL(page.url()).searchParams.get('h3c')).toBe('fic01')
  // Prénom connu : l'écran du prénom est sauté (jamais de double saisie), « Retour » le rouvre, modifiable.
  await expect(page.getByRole('heading', { name: 'Quelle situation relationnelle souhaitez-vous travailler ?' })).toBeVisible()
  await expect(page.getByText('Merci, Jane.')).toBeVisible()
  await page.getByRole('button', { name: 'Retour' }).click()
  await expect(page.getByLabel('Quel est votre prénom ?')).toHaveValue('Jane')
  await continuer(page)
  await page.getByLabel('Quelle situation relationnelle souhaitez-vous travailler ?').fill('x')
  await continuer(page)
  await page.getByRole('radio', { name: 'Plus de 2 ans' }).click()
  await expect(page.getByRole('heading', { name: 'Qu’aimeriez-vous vivre autrement ?' })).toBeVisible()
  await page.getByLabel('Qu’aimeriez-vous vivre autrement ?').fill('Ne plus rejouer la même histoire.')
  await continuer(page)
  await expect(page.getByLabel('Votre nom')).toHaveValue('Doe')
  await expect(page.getByLabel('Votre adresse e-mail')).toHaveValue('jane@example.com')
  await expect(page.getByLabel('Votre numéro de téléphone')).toHaveValue('+33612345678')
  await expect(page.getByRole('checkbox')).not.toBeChecked()
  await continuer(page)
  await page.getByRole('radio', { name: '18:30' }).click()
  await page.getByRole('button', { name: 'Demander ce créneau' }).click()
  await expect(page.getByText('Votre demande est bien envoyée.', { exact: false })).toBeVisible()
  expect(j.reserver[0]).toMatchObject({ prenom: 'Jane', nom: 'Doe', email: 'jane@example.com', telephone: '+33612345678', sms_rappels: false, origine: 'fic01' })
  // La vue de page part du <head> avant l'application : elle ne doit porter aucune coordonnée.
  expect(j.vues.length).toBeGreaterThan(0)
  expect(j.vues.join(' ')).not.toMatch(/Jane|Doe|jane|336/)
})

test('provenance encore inconnue du serveur (422) : la demande repart sans elle, jamais bloquée', async ({ page }) => {
  const j = await simuler(page, {
    reserver: [{ status: 422, body: { detail: { code: 'champ_refuse', champ: 'provenance', message: 'Choisissez une réponse dans la liste.' } } }, { status: 200 }],
  })
  await ouvrir(page)
  await jusquAuCreneau(page, { provenance: false, attendre: false })
  await page.getByRole('radio', { name: 'une vidéo YouTube' }).click()
  await page.getByRole('radio', { name: '18:30' }).click()
  await page.getByRole('button', { name: 'Demander ce créneau' }).click()
  await expect(page.getByText('Votre demande est bien envoyée.', { exact: false })).toBeVisible()
  expect(j.reserver.map((c) => c.provenance)).toEqual(['une vidéo YouTube', ''])
  expect(j.reserver[1].cle).toBe(j.reserver[0].cle)
})

test('double clic : une seule demande envoyée', async ({ page }) => {
  const j = await simuler(page, { reserver: [{ status: 200, delai: 800 }] })
  await ouvrir(page)
  await jusquAuCreneau(page)
  await page.getByRole('radio', { name: '18:30' }).click()
  await page.getByRole('button', { name: 'Demander ce créneau' }).dblclick()
  await expect(page.getByText('Votre demande est bien envoyée.', { exact: false })).toBeVisible()
  expect(j.reserver).toHaveLength(1)
})

test('rechargement en cours de parcours et geste retour : rien n\'est perdu', async ({ page }) => {
  await simuler(page)
  await ouvrir(page)
  await page.getByLabel('Quel est votre prénom ?').fill('Jane')
  await continuer(page)
  await page.getByLabel('Quelle situation relationnelle souhaitez-vous travailler ?').fill('Ma situation')
  await continuer(page)
  await expect(page.getByRole('heading', { name: 'Depuis combien de temps cette difficulté est-elle présente ?' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Depuis combien de temps cette difficulté est-elle présente ?' })).toBeVisible()
  await page.goBack()
  await expect(page.getByLabel('Quelle situation relationnelle souhaitez-vous travailler ?')).toHaveValue('Ma situation')
  await page.goBack()
  await expect(page.getByLabel('Quel est votre prénom ?')).toHaveValue('Jane')
  await page.goBack() // l'accueil, jamais une sortie de la page
  await expect(page.getByTestId('cta-haut')).toBeVisible()
  await page.getByTestId('cta-haut').click() // prénom déjà donné : pas redemandé
  await expect(page.getByLabel('Quelle situation relationnelle souhaitez-vous travailler ?')).toHaveValue('Ma situation')
})

test('accueil : le bouton suit le titre, retour depuis le prénom revient à l’accueil, un compteur pour chacun (19/11/2026)', async ({ page }) => {
  const j = await simuler(page)
  await page.goto('/rdv/')
  await page.locator('#h3c-refuse').click({ timeout: 3000 }).catch(() => {})
  const haut = page.getByTestId('cta-haut')
  await expect(haut).toBeVisible()
  // Le premier bouton vient avant le premier paragraphe : visible sans défiler sur un téléphone.
  const avant = await haut.evaluate((b) => {
    const p = [...document.querySelectorAll('article p')].find((x) => x.textContent?.startsWith('Vous voulez aimer sans vous perdre'))
    return !!p && !!(b.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING)
  })
  expect(avant).toBe(true)
  await expect(page.getByText('Appel offert · 45 minutes · en visio sur Zoom')).toHaveCount(0)
  await expect.poll(() => j.jalons).toContain('rdv_arrivee')
  expect(j.jalons).not.toContain('rdv_prenom')
  await haut.click()
  await expect(page.getByRole('heading', { name: 'Quel est votre prénom ?' })).toBeVisible()
  await expect.poll(() => j.jalons).toContain('rdv_prenom')
  await page.getByLabel('Quel est votre prénom ?').fill('Jane')
  await page.goBack()
  await expect(haut).toBeVisible()
  await haut.click() // prénom donné avant le retour : pas redemandé
  await expect(page.getByText('Merci, Jane.')).toBeVisible()
  await page.getByRole('button', { name: 'Retour' }).click()
  await expect(page.getByLabel('Quel est votre prénom ?')).toHaveValue('Jane')
  expect(j.jalons.filter((x) => x === 'rdv_prenom')).toHaveLength(1) // une fois par visite
})

test('adresse du lien (?EMAIL=) : pré-remplie, modifiable, retirée de l\'adresse', async ({ page }) => {
  await simuler(page)
  await ouvrir(page, '/rdv/?EMAIL=jane%40example.com')
  await expect.poll(() => new URL(page.url()).searchParams.has('EMAIL')).toBe(false)
  await page.getByLabel('Quel est votre prénom ?').fill('Jane')
  await continuer(page)
  await page.getByLabel('Quelle situation relationnelle souhaitez-vous travailler ?').fill('x')
  await continuer(page)
  await page.getByRole('radio', { name: 'Plus de 2 ans' }).click()
  await expect(page.getByRole('heading', { name: 'Qu’aimeriez-vous vivre autrement ?' })).toBeVisible()
  await page.getByLabel('Qu’aimeriez-vous vivre autrement ?').fill('Ne plus rejouer la même histoire.')
  await continuer(page)
  await expect(page.getByLabel('Votre adresse e-mail')).toHaveValue('jane@example.com')
})

test('jeton de contact (?c=) : l\'adresse vient du serveur', async ({ page }) => {
  const j = await simuler(page, { email: 'connue@example.com' })
  await ouvrir(page, `/rdv/?c=h1.${'A'.repeat(40)}`)
  // L'arrivée appelle /api/rdv/email (deux fois en développement : StrictMode).
  await expect.poll(() => j.email.length).toBeGreaterThanOrEqual(1)
  expect(j.email[0].contact).toBe(`h1.${'A'.repeat(40)}`)
  await page.getByLabel('Quel est votre prénom ?').fill('Jane')
  await continuer(page)
  await page.getByLabel('Quelle situation relationnelle souhaitez-vous travailler ?').fill('x')
  await continuer(page)
  await page.getByRole('radio', { name: 'Plus de 2 ans' }).click()
  await expect(page.getByRole('heading', { name: 'Qu’aimeriez-vous vivre autrement ?' })).toBeVisible()
  await page.getByLabel('Qu’aimeriez-vous vivre autrement ?').fill('Ne plus rejouer la même histoire.')
  await continuer(page)
  await expect(page.getByLabel('Votre adresse e-mail')).toHaveValue('connue@example.com')
})

test.describe('Toronto, pendant la fenêtre du 25/10 au 01/11/2026 (5 h d\'écart)', () => {
  test.use({ timezoneId: 'America/Toronto' })
  test('heures écrites à Toronto, fuseau envoyé', async ({ page }) => {
    const j = await simuler(page, { creneaux: [ms('2026-10-30T17:30:00Z'), ms('2026-11-06T17:30:00Z')] })
    await ouvrir(page)
    await jusquAuCreneau(page)
    await expect(page.getByText('heure de Toronto')).toBeVisible()
    await expect(page.getByRole('radio', { name: '13:30' })).toBeVisible() // 30/10 : 18:30 à Paris
    await page.getByRole('tab', { name: /6 novembre/ }).click()
    await page.getByRole('radio', { name: '12:30' }).click() // 06/11 : 18:30 à Paris, 6 h d'écart
    await page.getByRole('button', { name: 'Demander ce créneau' }).click()
    await expect(page.getByText('vendredi 6 novembre à 12:30 (heure de Toronto)')).toBeVisible()
    expect(j.reserver[0]).toMatchObject({ fuseau: 'America/Toronto', creneau: ms('2026-11-06T17:30:00Z') })
  })
})

test.describe('Kolkata (UTC+5:30)', () => {
  test.use({ timezoneId: 'Asia/Kolkata' })
  test('le créneau de 20:00 à Paris tombe le lendemain à 00:30', async ({ page }) => {
    await simuler(page, { creneaux: [ms('2026-11-06T19:00:00Z')] })
    await ouvrir(page)
    await jusquAuCreneau(page)
    await expect(page.getByText('heure de Kolkata')).toBeVisible()
    await expect(page.getByRole('tab', { name: /7 novembre/ })).toBeVisible()
    await expect(page.getByRole('radio', { name: '00:30' })).toBeVisible()
  })
})

test.describe('appareil en UTC', () => {
  test.use({ timezoneId: 'UTC' })
  test('la page demande le fuseau, Paris en premier, puis change à la demande', async ({ page }) => {
    const j = await simuler(page)
    await ouvrir(page)
    await jusquAuCreneau(page, { attendre: false }) // l'écran du créneau commence par la question du fuseau
    await expect(page.getByRole('heading', { name: 'Dans quel fuseau horaire êtes-vous ?' })).toBeVisible()
    await page.getByRole('button', { name: 'Heure de Paris' }).click()
    await expect(page.getByRole('radio', { name: '18:30' })).toBeVisible()
    await page.getByRole('button', { name: 'Changer' }).click()
    await page.getByLabel('Chercher une ville').fill('vancouver')
    await page.getByRole('button', { name: /Vancouver/ }).first().click()
    await expect(page.getByText('heure de Vancouver')).toBeVisible()
    // Le navigateur fournit les règles de fuseau de sa version pour cet instant.
    const heureLocale = await page.evaluate((timestamp) => new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'America/Vancouver', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(timestamp), CRENEAUX[0])
    await page.getByRole('radio', { name: heureLocale, exact: true }).click()
    await page.getByRole('button', { name: 'Demander ce créneau' }).click()
    await expect(page.getByText('Votre demande est bien envoyée.', { exact: false })).toBeVisible()
    expect(j.reserver[0]).toMatchObject({ fuseau: 'America/Vancouver', creneau: CRENEAUX[0] })
  })
})

test('demande déjà en cours : dite à l\'écran des coordonnées, jamais au créneau (04/11/2026)', async ({ page }) => {
  const j = await simuler(page, { doublon: true })
  await ouvrir(page)
  await jusquAuCreneau(page, { provenance: false, attendre: false })
  await expect(page.getByText('Une demande est déjà enregistrée pour cette adresse e-mail.', { exact: false })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Vos coordonnées' })).toBeVisible()
  expect(j.verifier).toEqual([{ email: 'jane@example.com' }])
  expect(j.reserver).toHaveLength(0)
  // Une autre adresse : le message s'efface, la vérification repart.
  await page.getByLabel('Votre adresse e-mail').fill('autre@example.com')
  await expect(page.getByText('Une demande est déjà enregistrée', { exact: false })).toHaveCount(0)
})

test('coordonnées incomplètes : chaque message sous sa case (audit du 04/11/2026)', async ({ page }) => {
  await simuler(page)
  await ouvrir(page)
  await page.getByLabel('Quel est votre prénom ?').fill('Jane')
  await continuer(page)
  await page.getByLabel('Quelle situation relationnelle souhaitez-vous travailler ?').fill('Je rejoue le même scénario.')
  await continuer(page)
  await page.getByRole('radio', { name: 'Plus de 2 ans' }).click()
  await expect(page.getByRole('heading', { name: 'Qu’aimeriez-vous vivre autrement ?' })).toBeVisible()
  await page.getByLabel('Qu’aimeriez-vous vivre autrement ?').fill('Ne plus rejouer la même histoire.')
  await continuer(page)
  await page.getByLabel('Votre nom').fill('Doe')
  await continuer(page)
  await expect(page.locator('#email-erreur')).toBeVisible()
  await expect(page.locator('#telephone-erreur')).toBeVisible()
  await expect(page.locator('#nom-erreur')).toHaveCount(0)
  await expect(page.getByLabel('Votre adresse e-mail')).toHaveAttribute('aria-describedby', /email-erreur/)
})

test('écran du créneau : Retour revient à l\'écran précédent, « Modifier » ouvre les coordonnées (audit du 04/11/2026)', async ({ page }) => {
  await simuler(page)
  await ouvrir(page)
  await jusquAuCreneau(page)
  await page.getByRole('button', { name: 'Retour' }).click()
  await expect(page.getByRole('heading', { name: 'Comment avez-vous découvert cet appel ?' })).toBeVisible()
  await continuer(page)
  await expect(page.getByRole('heading', { name: 'Choisissez le créneau de votre rendez-vous' })).toBeVisible()
  await page.getByRole('button', { name: 'Ce n’est pas vous ? Modifier' }).click()
  await expect(page.getByRole('heading', { name: 'Vos coordonnées' })).toBeVisible()
  await expect(page.getByLabel('Votre adresse e-mail')).toHaveValue('jane@example.com')
})
