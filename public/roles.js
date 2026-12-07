'use strict';
/* Fiches des rôles. Pour ajouter un rôle : une entrée ici + sa variante côté serveur (src/game.rs). */
const ROLES = {
  loup_garou: {
    nom: 'Loup-Garou', emoji: '🐺', camp: 'loups', couleur: '#c0392b', multiple: true,
    desc: "Chaque nuit, les loups se réveillent ensemble et choisissent un villageois à dévorer. Le jour, ils se font passer pour d'honnêtes villageois.",
    but: 'Dévorer tous les villageois.',
  },
  villageois: {
    nom: 'Wintonien', emoji: '🧑‍🌾', camp: 'village', couleur: '#c8a165', multiple: true, auto: true,
    desc: "Il n'a aucun pouvoir, sinon sa parole, son flair et son vote. C'est la force du nombre.",
    but: 'Démasquer et éliminer tous les loups.',
  },
  voyante: {
    nom: 'Voyante', emoji: '🔮', camp: 'village', couleur: '#8e6bd6',
    desc: 'Chaque nuit, elle sonde l\'âme d\'un joueur et découvre son véritable rôle.',
    but: 'Guider le village sans se faire repérer par les loups.',
  },
  sorciere: {
    nom: 'Sorcière', emoji: '🧪', camp: 'village', couleur: '#3fae6a',
    desc: 'Elle possède deux potions, utilisables une seule fois chacune : une potion de vie pour sauver la victime des loups, une potion de mort pour empoisonner quelqu\'un.',
    but: 'Aider le village à éliminer les loups.',
  },
  chasseur: {
    nom: 'Chasseur', emoji: '🏹', camp: 'village', couleur: '#b5793a',
    desc: 'Quand il meurt, de quelque manière que ce soit, il décoche une dernière flèche et emporte un joueur avec lui.',
    but: 'Éliminer les loups, même dans la mort.',
  },
  cupidon: {
    nom: 'Cupidon', emoji: '💘', camp: 'village', couleur: '#e05c8a',
    desc: "La première nuit, il désigne deux amoureux. Si l'un meurt, l'autre meurt de chagrin. Un loup et un villageois amoureux gagnent ensemble s'ils sont les derniers survivants.",
    but: 'Aider le village (et ses amoureux).',
  },
  petite_fille: {
    nom: 'Petite Fille', emoji: '👧', camp: 'village', couleur: '#f0a6c0',
    desc: 'Pendant le tour des loups, elle peut entrouvrir les yeux pour espionner leurs échanges et leurs cibles… au risque de se faire surprendre.',
    but: 'Démasquer les loups sans se faire dévorer.',
  },
  loup_blanc: {
    nom: 'Loup Blanc', emoji: '🤍', camp: 'solitaire', couleur: '#e8e2d2',
    desc: "Il se réveille avec la meute et chasse avec elle, mais il joue pour lui seul : une nuit sur deux, il peut égorger l'un des loups. Les autres loups le prennent pour l'un des leurs.",
    but: 'Être le dernier survivant du village.',
  },
  loup_noir: {
    nom: 'Loup Noir', emoji: '🖤', camp: 'loups', couleur: '#3a2f45',
    desc: "Le père de la meute. Il chasse avec les loups ; une seule fois dans la partie, il peut infecter leur victime au lieu de la tuer : elle survit… et devient secrètement un Loup-Garou.",
    but: 'Dévorer tous les villageois.',
  },
  enfant_sauvage: {
    nom: 'Enfant Sauvage', emoji: '🌿', camp: 'village', couleur: '#6b8a3a',
    desc: "La première nuit, il choisit un modèle parmi les joueurs. Tant que son modèle est en vie, il est du côté du village ; si son modèle meurt, il devient un Loup-Garou et rejoint la meute.",
    but: 'Aider le village… tant que son modèle vit.',
  },
  fossoyeur: {
    nom: 'Fossoyeur', emoji: '⚰️', camp: 'village', couleur: '#77706a',
    desc: "Quand il meurt, il creuse une dernière tombe : il désigne un joueur, et le village apprend qu'entre ce joueur et un autre tiré au sort, l'un est un loup et l'autre non.",
    but: 'Démasquer les loups, même depuis la tombe.',
  },
  garde: {
    nom: 'Garde', emoji: '🛡️', camp: 'village', couleur: '#5a6b7c',
    desc: "Chaque nuit, avant les loups, il veille sur un joueur (lui-même compris) : celui-ci ne peut pas être dévoré cette nuit-là. Jamais deux nuits de suite la même personne.",
    but: 'Protéger le village des crocs des loups.',
  },
  bouc_emissaire: {
    nom: 'Bouc Émissaire', emoji: '🐐', camp: 'village', couleur: '#8a7a5a',
    desc: "En cas d'égalité au vote du village, c'est lui qui est exécuté, à la place des ex-aequo (et avant même que le Maire ne tranche).",
    but: 'Aider le village… quitte à payer pour les autres.',
  },
  mentaliste: {
    nom: 'Mentaliste', emoji: '🧠', camp: 'village', couleur: '#3a5a9a',
    desc: "Pendant le vote, il sent si le joueur en tête des votes est du camp du village ou non, et peut ainsi faire basculer le vote.",
    but: 'Éviter que le village exécute un innocent.',
  },
  ange: {
    nom: 'Ange', emoji: '😇', camp: 'solitaire', couleur: '#e6d79a',
    desc: "Il veut quitter ce monde au plus vite : s'il est exécuté au premier vote du village, il gagne seul la partie. Sinon, il devient un simple villageois.",
    but: 'Se faire exécuter au premier vote.',
  },
  joueur_flute: {
    nom: 'Joueur de Flûte', emoji: '🪈', camp: 'solitaire', couleur: '#2a7a6e',
    desc: "Chaque nuit, il charme deux joueurs avec sa mélodie. Les charmés se reconnaissent entre eux. Il gagne seul dès que tous les survivants sont sous son charme.",
    but: 'Charmer tous les survivants.',
  },
  voleur: {
    nom: 'Voleur', emoji: '🃏', camp: 'village', couleur: '#7f8c8d',
    desc: "Deux cartes de plus sont mises au centre. La première nuit, il peut échanger sa carte avec l'une d'elles. Si ce sont deux loups, il doit en prendre un.",
    but: 'Celui de la carte qu\'il garde.',
  },
};
const ORDRE_ROLES = ['loup_garou', 'loup_noir', 'loup_blanc', 'villageois', 'voyante', 'sorciere', 'chasseur', 'cupidon', 'petite_fille', 'garde', 'enfant_sauvage', 'fossoyeur', 'bouc_emissaire', 'mentaliste', 'ange', 'joueur_flute', 'voleur'];

const PHASES = {
  lobby: { titre: 'Sur la place', texte: "Les villageois se rassemblent. L'hôte prépare la partie.", nuit: true },
  distribution: { titre: 'La distribution', texte: 'Chacun découvre sa carte en secret…', nuit: true },
  voleur: { titre: 'Nuit — le Voleur', texte: 'Le Voleur se réveille et peut échanger sa carte.', nuit: true },
  cupidon: { titre: 'Nuit — Cupidon', texte: 'Cupidon se réveille et désigne deux amoureux.', nuit: true },
  amoureux: { titre: 'Nuit — les Amoureux', texte: 'Les amoureux se réveillent et se reconnaissent…', nuit: true },
  voyante: { titre: 'Nuit — la Voyante', texte: "La Voyante se réveille et sonde l'âme d'un villageois.", nuit: true },
  loups: { titre: 'Nuit — les Loups-Garous', texte: 'Les Loups-Garous se réveillent et choisissent leur victime…', nuit: true },
  enfant_sauvage: { titre: "Nuit — l'Enfant Sauvage", texte: "L'Enfant Sauvage se réveille et choisit son modèle.", nuit: true },
  loup_noir: { titre: 'Nuit — le Loup Noir', texte: 'Le Loup Noir se réveille… mordra-t-il sans tuer ?', nuit: true },
  fossoyeur: { titre: 'Le Fossoyeur', texte: 'Le Fossoyeur, dans un dernier souffle, creuse une ultime tombe…', nuit: false },
  garde: { titre: 'Nuit — le Garde', texte: 'Le Garde se réveille et veille sur un villageois.', nuit: true },
  joueur_flute: { titre: 'Nuit — le Joueur de Flûte', texte: 'Une mélodie envoûtante s\'élève dans la nuit…', nuit: true },
  loup_blanc: { titre: 'Nuit — le Loup Blanc', texte: 'Le Loup Blanc se réveille… et regarde sa meute avec appétit.', nuit: true },
  sorciere: { titre: 'Nuit — la Sorcière', texte: 'La Sorcière se réveille et prépare ses potions.', nuit: true },
  aube: { titre: "L'aube", texte: 'Le jour se lève sur Winton…', nuit: false },
  chasseur: { titre: 'Le Chasseur', texte: 'Le Chasseur, dans un dernier souffle, bande son arc…', nuit: false },
  succession: { titre: 'Succession', texte: 'Le Maire mourant désigne son successeur.', nuit: false },
  election: { titre: 'Élection du Maire', texte: "Le village élit son Maire : sa voix comptera double, et il tranchera les égalités.", nuit: false },
  debat: { titre: 'Le débat', texte: 'Débattez ! Qui, parmi vous, cache un loup ?', nuit: false },
  vote: { titre: 'Le vote', texte: 'Qui sera exécuté ce soir ? Cliquez sur un villageois.', nuit: false },
  depouillement: { titre: 'Le dépouillement', texte: "On ouvre l'urne… les bulletins sont lus un à un.", nuit: false },
  departage: { titre: 'Égalité !', texte: 'Le Maire a le dernier mot : il désigne qui sera exécuté.', nuit: false },
  verdict: { titre: 'Le verdict', texte: 'Le village a rendu son jugement.', nuit: false },
  fin: { titre: 'Fin de la partie', texte: '', nuit: true },
};

const CAMPS = { loups: 'Camp des loups', village: 'Camp du village', solitaire: 'Seul contre tous' };
/** Se réveille avec la meute (le Loup Blanc aussi). */
const estLoup = (role) => role === 'loup_garou' || role === 'loup_blanc' || role === 'loup_noir';
