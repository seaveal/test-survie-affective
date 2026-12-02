export function BoutonAppel({ onClick }: { onClick?: () => void }) {
  return (
    <a
      onClick={onClick}
      href="https://h3c.fr/rdv-test"
      className="mt-6 block rounded-lg px-6 py-4 text-center text-base font-medium text-white shadow-md transition hover:scale-[1.02]"
      style={{ background: 'var(--h3c-accent-primaire)' }}
      data-testid="rdv-bouton"
    >
      Demander mon appel de 45 minutes
    </a>
  )
}
