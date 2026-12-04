// Textes de la page /rdv/. Source : compte rendu de Cowork du 03/11/2026, partie B
// (99-Meta/Communications/DG/Inbox/2026-11-03_06h16_reponse-mission_etude-tunnel-apply-sta.md),
// décisions D2 à D13 du PLAN. Vouvoiement, lexique de la Règle 12, une demande et non un
// rendez-vous acquis. Les libellés des questions 2 et 3 et l'aide des réponses libres sont
// ceux du formulaire en service (QUESTIONS_VENTE).

export const AIDE_LIBRE = 'Quelques mots suffisent. Vous n’avez pas à tout raconter.'

export const T = {
  entete: 'Rendez-vous offert',
  enteteDetail: '45 minutes · en visio sur Zoom',
  // Durée alignée sur 45 minutes (décision Cyrille du 07/11/2026). Pitch issu de la page
  // YouCanBookMe historique de 30 minutes (page publique relue le
  // 03/11/2026 à 23h30), demande de Cyrille du même soir. « ou au téléphone » retiré le 04/11
  // (l'appel est en visio, décision de Cyrille). Une phrase en est retirée :
  // « Vous me racontez ce qui se rejoue dans vos relations, et je nomme le mécanisme avec des
  // mots simples », formule rejetée par Cyrille le 03/11 au matin.
  pitch: [
    'Cet appel de quarante-cinq minutes, en visio, est offert à toute personne qui retrouve la même histoire d’une relation à l’autre.',
    'Si l’un de mes accompagnements vous convient, je vous le présente.',
    'Vous repartez avec une lecture claire de votre situation. L’appel vous donne une lecture claire de votre situation et, si vous souhaitez poursuivre, la méthode H3C vous aide ensuite à recevoir par le corps ce qui vous a manqué enfant. Prévoyez un endroit où vous pouvez parler librement.',
  ],
  continuer: 'Continuer',
  passer: 'Passer cette question',
  retour: 'Retour',
  prenom: { question: 'Quel est votre prénom ?', exemple: 'Mon prénom', aide: 'Quelques questions courtes, environ trois minutes, puis vous choisissez votre créneau.' },
  merci: (p: string) => `Merci, ${p}.`,
  situation: { question: 'Quelle situation relationnelle souhaitez-vous travailler ?', aide: AIDE_LIBRE, exemple: 'Ma situation, en quelques mots' },
  anciennete: { question: 'Depuis combien de temps cette difficulté est-elle présente ?' },
  objectif: { question: 'Qu’aimeriez-vous vivre autrement ?', aide: AIDE_LIBRE, exemple: 'Ce que j’aimerais vivre autrement' },
  coordonnees: {
    question: 'Vos coordonnées',
    nom: 'Votre nom',
    nomExemple: 'Mon nom',
    email: 'Votre adresse e-mail',
    emailExemple: 'Mon adresse e-mail',
    emailAide: 'C’est là que vous recevrez la réponse à votre demande.',
    telephone: 'Votre numéro de téléphone',
    telephoneExemple: 'Mon numéro de téléphone',
    telephoneAide: 'Pour vous joindre si la visio se coupe.',
    // Plan 100 k€ du 16/11/2026, lot 2 (2) et lot 2 bis (porte 1) : la case couvre les rappels, le lien
    // de l'appel et les trois vidéos, par SMS ou WhatsApp. Jamais cochée d'avance.
    sms: 'Recevoir sur ce numéro, par SMS ou WhatsApp, les rappels du rendez-vous, le lien de l’appel et trois vidéos pour le préparer',
    smsAide: 'Sans cette case, tout vous arrive par e-mail.',
    linkedin: 'Votre profil LinkedIn (facultatif)',
    linkedinExemple: 'linkedin.com/in/…',
  },
  provenance: { question: 'Comment avez-vous découvert cet appel ?' },
  creneau: {
    titre: 'Choisissez le créneau de votre rendez-vous',
    pour: 'Pour :',
    modifier: 'Ce n’est pas vous ? Modifier',
    heures: 'Heures affichées :',
    changer: 'Changer',
    chargement: 'Chargement des créneaux…',
    aucun: 'Aucun créneau n’est libre pour le moment. Revenez dans quelques heures : de nouveaux créneaux s’ouvrent chaque jour.',
    bouton: 'Demander ce créneau',
    envoi: 'Envoi de votre demande…',
    sous: 'Votre demande n’est confirmée qu’après la réponse de Cyrille, sous 24 heures.',
    pris: 'Ce créneau vient d’être pris. Choisissez-en un autre : vos réponses sont gardées.',
    dejaDemande:
      'Une demande est déjà enregistrée pour cette adresse e-mail. L’e-mail reçu après cette demande contient les liens pour la reprogrammer ou l’annuler. Vous ne le trouvez pas ? Écrivez à cyrille@souverainauquotidien.com.',
  },
  fuseau: {
    question: 'Dans quel fuseau horaire êtes-vous ?',
    aide: 'Les heures des créneaux seront écrites dans ce fuseau.',
    paris: 'Heure de Paris',
    chercher: 'Chercher une ville',
    chercherExemple: 'Ma ville',
    chercherAide: 'Par exemple : Montréal, Bruxelles, La Réunion.',
    aucun: 'Aucun fuseau ne correspond à cette recherche.',
  },
  confirmation: {
    temoignage: 'Jean-Luc, témoignage vidéo après son séminaire.',
    bandeau: 'Votre demande est bien envoyée. Elle ne sera confirmée qu’après la réponse de Cyrille, sous 24 heures.',
    creneau: 'Créneau demandé :',
    titre: 'Voici ce qui se passe maintenant',
    son: 'Lancer avec le son',
    // Ce qui part réellement (relevé YouCanBookMe du 03/11 à 16h45) : l'accusé « Votre demande
    // de rendez-vous — je vous réponds sous 24 h » tout de suite, puis, si Cyrille valide, l'email
    // d'acceptation avec le lien Zoom (YouCanBookMe, puis A1 de tsa-api). Pas d'autre email entre.
    etapes: [
      ['Maintenant', 'Un e-mail vous confirme que votre demande est bien reçue.'],
      ['Sous 24 heures', 'La réponse de Cyrille, par e-mail. S’il valide le créneau, cet e-mail vous donne le lien de la visio Zoom.'],
    ] as [string, string][],
    // Porte WhatsApp vers le 06, la personne ayant réservé (plan unique du 16/11/2026, lot 2 bis, porte 1).
    whatsapp: 'Une question d’ici l’appel ?',
    rienTitre: 'Vous ne recevez rien ?',
    rien: 'Regardez d’abord dans vos courriers indésirables. Toujours rien 24 heures après votre demande ? Écrivez à',
  },
  // Plus jamais YouCanBookMe, plus aucune donnée dans une adresse (plan du 16/11/2026, lot 2) :
  // quand le serveur ne répond pas, un message et l'adresse de contact, les réponses restent dans l'onglet.
  repli: {
    titre: 'La demande ne peut pas partir pour le moment',
    texte: 'Le service des rendez-vous ne répond pas. Vos réponses sont gardées sur cette page : revenez dans quelques minutes, ou écrivez à Cyrille à',
    reessayer: 'Réessayer',
  },
} as const

// Avertissement de la Règle 12, texte canonique (CLAUDE.md), décision D7.
export const AVERTISSEMENT =
  'Régénération est un programme de coaching. Il ne constitue pas un soin médical, ni une psychothérapie. Il ne se substitue pas à un suivi par un professionnel de santé habilité (médecin, psychiatre, psychologue, psychothérapeute inscrit au registre national des psychothérapeutes). Cyrille Novou est coach : il ne fait pas usage du titre de psychothérapeute, encadré par l’article 52 de la loi n° 2004-806 du 9 août 2004. Si vous traversez une situation nécessitant un accompagnement médical (idées suicidaires, dépression sévère, troubles psychiatriques actifs, addictions sévères), consultez un professionnel de santé ou appelez le 3114 (numéro national de prévention du suicide, gratuit, 24/7).'
