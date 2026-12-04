# 🐺 La Nuit des Loups — loup-garou en ligne

Jeu de loup-garou pour jouer à plusieurs, hébergé sur le PC de l'hôte (même principe que La Taverne, le JDR).
Le jeu s'ouvre dans sa propre fenêtre. Les joueurs qui ont le launcher Winton cliquent sur « Rejoindre une partie » et collent le lien de l'hôte :
la partie s'ouvre aussi dans la fenêtre du jeu. Les autres (tablette, téléphone…) ouvrent simplement le lien dans leur navigateur.

Le village de Winton, vu d'un peu au-dessus, remplit tout l'écran : ruelles pavées, maisons à colombages jusqu'au rempart,
la mairie de Winton et son beffroi face à la grand-place, des tonneaux et charrettes dans les ruelles ; un panneau de bois à son nom, éclairé par une lanterne, se dresse à l'entrée. Il est intact au début ;
à chaque innocent qui meurt, une maison de plus prend feu, d'un côté puis de l'autre. La scène est entièrement animée
(flammes, fumée, braises, étoiles, brume, lucioles, yeux des loups dans la forêt, passage du jour à la nuit).
À la tombée de la nuit, chaque villageois rentre dormir dans sa maison (on clique alors sur la maison pour le désigner) ;
au matin, tous ressortent et reviennent sur la place.
Les joueurs se tiennent en cercle sur la place pavée, autour du vieux puits, entre les braseros et les étals du marché,
avec leur personnage qui respire, cligne des yeux et parle quand ils écrivent.

## Lancer une partie

1. Double-clique sur **`LoupGarou.exe`** (ou « Héberger la partie » dans Winton). La fenêtre du jeu s'ouvre.
2. Crée ton personnage : dans cette fenêtre, tu es reconnu comme hôte sans saisir de mot de passe.
3. Clique sur **🔗 Inviter** et envoie le lien aux joueurs. Chacun crée son personnage et rejoint la place du village.
4. Règle la partie dans le panneau **🔥 Préparation**, puis **🌙 Lancer la partie**.

Laisse la fenêtre du jeu ouverte pendant toute la partie : la fermer arrête le serveur.
Ton personnage et tes objectifs sont gardés dans `%APPDATA%\LoupGarou` : ils te suivent d'une partie à l'autre, même quand le lien change.
Pour rejoindre sans Winton : `LoupGarou.exe --rejoindre https://xxxx.trycloudflare.com`.
Un joueur qui recharge la page ou perd sa connexion retrouve sa place automatiquement.

## Jouer à distance

- **Internet** : au lancement, l'application ouvre un tunnel Cloudflare (gratuit, sans compte). Elle utilise
  `cloudflared.exe` placé à côté d'elle ; s'il manque, elle le télécharge une seule fois (~60 Mo).
  Le lien `https://xxxx.trycloudflare.com` s'affiche dans **🔗 Inviter**. Il change à chaque lancement.
- **Même Wi-Fi** : l'adresse « Réseau local » (ex. `http://192.168.1.20:3001`).
  Windows peut demander d'autoriser le programme dans le pare-feu : accepte pour les réseaux privés.

## Personnages

Le panneau de création range les choix en listes déroulantes, par catégorie (flèches ◀ ▶ pour les faire défiler) :

- **👤 Visage** : peau (dont verdâtre et bleutée), yeux, expression (souriant, malicieux, surpris, grognon, triste…),
  détail (taches de rousseur, cicatrice, cache-œil, lunettes, peinture de guerre…).
- **💇 Cheveux et barbe** : 14 coiffures (crête, afro, carré, couettes, tresses…), 14 couleurs, 8 barbes (favoris, collier, tressée…).
- **👕 Tenue** : 11 vêtements (gilet, haillons, pourpoint de noble, bure de moine, robe de mage, armure…), couleur, pantalon,
  15 couvre-chefs (tricorne, haut-de-forme, toque, couronne, casque à cornes, chaperon à plume…).
- **🎒 Équipement** : 17 objets en main (lanterne, torche et bougie qui éclairent la nuit, épée, arc, luth, chope, baguette…)
  et un compagnon animé (chat noir, chien, poule, crapaud, ou corbeau et chouette sur l'épaule).

Bouton 🎲 pour tirer au hasard.

**🏆 Objectifs** : 9 objectifs à accomplir au fil des parties (jouer 10 parties, gagner avec les loups,
mourir 8 fois, jouer 6 rôles différents, gagner en solitaire…). Chacun débloque un skin : manteau royal,
masque de loup, couronne de laurier, auréole, faux de la Mort, boule de cristal, feu follet, colombe, louveteau.
La progression est gardée par le navigateur du joueur, quel que soit l'hôte. Le personnage est retenu par le navigateur et se modifie à tout moment (**✏ Mon personnage**).

## Rôles

| | Rôle | Pouvoir |
|---|---|---|
| 🐺 | Loup-Garou | Chaque nuit, la meute choisit une victime (vote + discussion privée). |
| 🤍 | Loup Blanc | Chasse avec la meute, qui le croit des siens, mais joue seul : une nuit sur deux, il peut égorger un loup. Il gagne s'il est le dernier survivant. |
| 🧑‍🌾 | Wintonien | Aucun pouvoir : sa parole et son vote. Complète automatiquement le paquet. |
| 🔮 | Voyante | Chaque nuit, découvre le rôle d'un joueur. |
| 🧪 | Sorcière | Une potion de vie (sauver la victime des loups) et une potion de mort. |
| 🏹 | Chasseur | En mourant, emporte un joueur avec lui. |
| 💘 | Cupidon | La première nuit, lie deux amoureux : si l'un meurt, l'autre meurt de chagrin. |
| 👧 | Petite Fille | Peut espionner les loups (leurs messages anonymes et leurs cibles), au risque d'être repérée. |
| 🖤 | Loup Noir | Loup de la meute ; une fois par partie, il peut infecter la victime des loups au lieu de la tuer : elle devient Loup-Garou. |
| 🌿 | Enfant Sauvage | Choisit un modèle la première nuit ; si son modèle meurt, il devient Loup-Garou. |
| 🛡️ | Garde | Chaque nuit, protège un joueur des loups (jamais deux nuits de suite le même). |
| ⚰️ | Fossoyeur | En mourant, désigne un joueur : le village apprend qu'entre lui et un autre, l'un est un loup et l'autre non. |
| 🐐 | Bouc Émissaire | En cas d'égalité au vote, c'est lui qui est exécuté. |
| 🧠 | Mentaliste | Pendant le vote, sait si le joueur en tête est du camp du village ou non. |
| 😇 | Ange | Gagne seul s'il est exécuté au premier vote ; sinon, simple villageois. |
| 🪈 | Joueur de Flûte | Charme deux joueurs chaque nuit ; gagne seul quand tous les survivants sont charmés. |
| 🃏 | Voleur | Deux cartes de plus au centre ; la première nuit, il peut échanger la sienne. |
| 🎖 | Maire | (option) Élu le premier jour, sa voix compte double et il a le dernier mot en cas d'égalité au vote ; en mourant, il désigne son successeur. |

Les rôles sont **tirés au hasard** au lancement. Chacun voit se dérouler un parchemin scellé du cachet de cire
de son rôle, avec sa description et son but ; il clique sur **Ok !** et le parchemin part en fumée.
La nuit tombe dès que tout le monde a lu le sien (40 s au plus). Le rôle reste ensuite en bas à gauche
(clic pour relire son pouvoir, ou le flouter si tu joues en stream).

## Réglages de l'hôte

- **Composition** : nombre de loups, rôles spéciaux présents ; les Wintoniens complètent.
  Bouton **⚖ Composition conseillée** selon le nombre de joueurs.
- **Règles** : élection du Maire, révéler le rôle des morts, les morts voient tous les rôles,
  la Sorcière peut se sauver elle-même, l'hôte joue (sinon il anime et voit tout).
- **Durées** : temps par rôle la nuit, durée du débat, durée du vote, risque de la Petite Fille.
- Pendant la partie : **⏭ Passer** (étape suivante), **🏠 Arrêter** (retour sur la place), et ✕ pour renvoyer un joueur.

Les réglages sont gardés pour la prochaine fois (`data/reglages.json`).

## Déroulement

Nuit : Voleur, Cupidon, Amoureux et Enfant Sauvage (1re nuit), Voyante, Garde, Loups-Garous (+ Petite Fille), Loup Noir, Loup Blanc (une nuit sur deux), Sorcière, Joueur de Flûte.
Jour : annonce des morts, derniers mots du Chasseur ou du Maire, élection du Maire,
débat (chacun se promène librement en cliquant sur le sol ; le vote commence dès que tous les vivants sont assis sur un rondin autour du puits, ou à la fin du temps), vote (flèches visibles par tous), départage par le Maire en cas d'égalité, verdict.

Un rôle mort ou resté au centre est quand même « appelé » la nuit, pour une durée au hasard : impossible de deviner.
Tout est décidé par le serveur : chaque joueur ne reçoit que ce qu'il a le droit de savoir.

Discussions : 💬 Village (le jour), 🐺 Loups (la nuit, entre loups), 👻 Morts (entre fantômes), 👁 Espionnage (Petite Fille).
📜 Journal : les événements publics. 📓 Carnet : tes secrets (visions, potions, amoureux…).

## config.json

Créé à côté de l'exe au premier lancement :

```json
{ "port": 3001, "motDePasseHote": "lune", "tunnelCloudflare": true, "ouvrirNavigateur": true, "fenetreDeJeu": true }
```

Avec `"fenetreDeJeu": false`, l'ancien fonctionnement revient : une fenêtre noire affiche les adresses et le mot de passe,
et le jeu s'ouvre dans le navigateur. La fenêtre de jeu utilise WebView2 (fourni avec Windows 10 et 11) ;
s'il manque, le jeu se rabat tout seul sur le navigateur.

## Développement

Serveur en Rust (axum + WebSocket), interface en HTML/Canvas intégrée dans l'exe.

- `cargo run` : lance le serveur ; l'interface (`public/`) est relue à chaque chargement de page.
- `cargo build --release` : produit `target/release/LoupGarou.exe`, autonome (interface incluse).

Ajouter un rôle : une variante dans `Role` (`src/game.rs`) avec son nom, son étape dans la nuit (`NUIT`) si elle en a une,
son action dans `game_action` et ce qu'elle voit dans `action_for` ; côté interface, sa fiche dans `public/roles.js`, son cachet de cire dans `public/cachets.js`
et son panneau dans `rendreAction` (`public/app.js`).

## Publier une nouvelle version (Winton)

Le launcher **Winton** installe le jeu et le tient à jour depuis les releases de ce dépôt
(`GoldeneGame/Loup-Garou`) : bouton « Héberger la partie (hôte) » pour l'hôte, « Rejoindre une partie » pour les joueurs.

1. Fais tes modifications.
2. Écris un message de commit clair : c'est ce texte que Winton affiche dans la fenêtre « Nouveautés ».
3. `git push` sur `main`. La GitHub Action **Publier La Nuit des Loups** compile `LoupGarou.exe`
   et crée la release `v<version>-<numéro>`. Winton la détecte et propose la mise à jour.

Pour changer de numéro de version, modifie `version` dans `Cargo.toml`.
Les fichiers à côté de l'exe (`config.json`, `data/`, `cloudflared.exe`) ne sont jamais touchés par une mise à jour.
