# Projets, notes et actions — widget Grist V1

Ce widget Grist réunit le suivi des projets, les comptes rendus et les actions. Les libellés de la hiérarchie sont configurables sur trois niveaux.

## Vérifier le mapping après une mise à jour

Le mapping est propre à chaque instance du widget dans Grist. Si vous passez de l’URL de prévisualisation à l’URL principale dans la même instance, vérifiez les sélections existantes dans **Mapping** avant de les enregistrer. Une nouvelle instance peut nécessiter de renseigner ces choix de nouveau. L’installation des tables s’effectue sur demande depuis **Mapping**.

| Où vérifier | Champs attendus |
| --- | --- |
| **Équipe** | Sélectionner la table de collaborateurs et mapper **Nom**, **Prénom**, **E-mail** et **Service**. |
| **Projets, chantiers, tâches, actions et réunions** | Mapper **Responsable** sur une référence vers l’équipe. **Responsable externe**, lorsqu’il est utilisé, reste en texte libre. |
| **Notes et réunions** | **Titre** pour le titre affiché, **Nom** pour le titre libre, **Instance**, **Date** et **Contenu**. **Participants internes** vers une liste de références à l’équipe et **Participants externes** vers une colonne Texte. |
| **Notes et réunions · renvois** | **Points reportés** sur une liste de références vers **Points**. |
| **Points de discussion** | Table **Points**, avec **Titre** et **Contenu** modifiables, **NoteOrigine** vers les réunions, **Projets**, **Chantiers** et **Tâches** vers les tables respectives. **Décision** et **Ordre** sont facultatifs. |
| **Actions** | **Commentaire** Texte modifiable pour `@`, **Projet**, **Chantier**, **Tâche**, **NoteOrigine** et **PointOrigine**. Au moins un des trois champs de rattachement doit être une liste de références pour le modèle à liens multiples et les mentions. |

Un ancien champ **Participants** est repris selon son type si le champ correspondant n’a pas déjà été configuré. Les anciennes colonnes complémentaires d’actions sont disponibles dans Grist pour transférer leurs valeurs vers les champs habituels. Les colonnes `ACL_Reunions` et `ACL_Lecteurs`, si vous configurez des restrictions de lecture, sont utilisées par les règles d’accès de Grist et ne font pas partie du mapping du widget.

## Préparer et activer les droits d’accès

Après avoir enregistré le mapping, le propriétaire du document peut ouvrir **Mapping → Préparer ou activer les droits…**. **Préparer les formules** crée `ACL_Reunions` dans les points et `ACL_Lecteurs` dans les réunions, points et actions. La provenance, les responsables et les participants déterminent les lecteurs. Un renvoi ajoute les participants de la réunion destinataire aux lecteurs du point et des actions qui en découlent.

**Activer les restrictions** vérifie l’annuaire et installe les règles Grist. Chaque ligne de l’annuaire doit avoir une adresse de compte Grist unique. Les collaborateurs concernés peuvent lire les lignes qui leur sont attribuées. Les collaborateurs ayant le rôle Éditeur peuvent créer des réunions, points et actions, et modifier les lignes auxquelles ils ont accès. Le propriétaire conserve la suppression sur ces tables, la gestion de la structure du document, les identités de l’annuaire, les changements de responsables de la hiérarchie et les renvois de points. Cette dernière restriction empêche l’ajout d’un point non visible à une réunion pour en obtenir l’accès. La lecture des projets, chantiers et tâches suit les droits de partage ordinaires du document.

L’assistant préserve les règles déjà configurées qui pilotent ce périmètre et les partages publics de formulaires. Lorsqu’il en trouve, la configuration se poursuit dans **Règles d’accès** de Grist. Après activation, **Voir en tant que** permet au propriétaire de contrôler les vues d’un participant, d’un responsable et d’un collaborateur non concerné.

## Notes de réunion avec `@`

Prérequis : table Points distincte de la table des réunions ; mapping de Points.Titre et Points.Contenu vers des colonnes Texte modifiables, et de Points.NoteOrigine vers la réunion source. Pour les associations, mapper Projets, Chantiers et Taches vers des références ou listes de références de leurs tables respectives. Une référence simple accepte un seul lien de ce niveau : retirer son étiquette avant d’en choisir un autre ; une liste permet plusieurs liens. Les liens par codes Texte sont aussi acceptés lorsque les codes cibles sont uniques et mappés. Decision et Ordre sont facultatifs. La saisie `@` seule ne nécessite aucun champ de continuité.

En mode Édition d’une réunion :

1. Saisir un paragraphe dans Contenu. Une ligne vide sépare deux paragraphes ; les retours simples restent à l’intérieur d’un paragraphe.
2. Taper `@` puis quelques lettres. Le menu recherche dans les titres, codes et chemins des projets, chantiers et tâches chargés et non archivés/transformés, sans distinction de casse ni d’accents. Les filtres de la liste ne limitent pas cette recherche, comme pour les sélecteurs des formulaires. Les données accessibles restent celles autorisées par Grist. Le menu limite les propositions à 12 objets et invite à préciser une recherche plus large. Aucune lecture ni écriture réseau n’est déclenchée par la recherche.
3. Choisir un résultat au clic, au toucher ou au clavier. Le libellé choisi reste dans le texte sous forme `@[Objet]` et le curseur revient à la suite du texte. Cliquer sur la mention pour la remplacer ou la retirer. Échap ferme les suggestions. Une adresse e-mail n’ouvre pas le menu.
4. Continuer à écrire dans les notes générales. À l’enregistrement, chaque paragraphe marqué devient un seul point avec les rattachements choisis. Son titre vient de la ligne du premier marqueur `@` ou `#` qui prépare le point. Le contenu reprend le paragraphe entier jusqu’à la prochaine ligne vide. **Transformer le paragraphe en point** permet aussi de préparer un bloc explicitement et d’ajuster son titre ou sa décision avant l’enregistrement.
5. Dans un bloc, les mentions ajoutent des associations à ce point. Retirer une mention dans le texte retire son association du brouillon. Un nouveau bloc peut être remis dans les notes générales avec ses textes. Les mentions encore présentes y restent disponibles.

6. **Enregistrer** écrit la réunion et les points modifiés dans une même transaction Grist. Un nouveau bloc crée une ligne Points ; modifier un point existant ou lui ajouter une mention conserve sa ligne. Pour une réunion nouvelle, la création de la réunion et de ses points est groupée. Les colonnes calculées et les champs non mappés ne sont pas écrits. Les autres champs d’un point restent accessibles depuis son formulaire individuel.

Les points déjà liés à une réunion apparaissent dans son éditeur en blocs. Dans le formulaire individuel d’un point, `@` ajoute des références à ce même point ; il ne crée pas de deuxième ligne. Seuls les rattachements explicitement choisis sont ajoutés : les ancêtres ne sont pas imposés, afin de conserver les associations entre plusieurs projets. Un point sans lien explicite peut toujours apparaître dans un contexte hérité de sa réunion dans la popup Suivi, selon le comportement existant ; les liens de la réunion ne sont pas recopiés dans le point.

Les brouillons locaux versionnés conservent aussi l’identité des blocs, les textes et les associations. Les anciens brouillons de texte restent proposés. Rien n’est enregistré dans Grist avant Enregistrer. Une reprise incompatible avec un mapping modifié reste consultable et copiable, mais ne s’applique pas automatiquement. Pour sécuriser les créations groupées après une coupure, le stockage local doit être disponible ; sinon la saisie reste ouverte et l’enregistrement structuré est bloqué avec une explication. Annuler conserve le brouillon. Les autres dates et sélections du formulaire restent à vérifier lors d’une récupération.

Une tentative d’enregistrement est conservée avant son envoi. Après une réponse réseau perdue, une nouvelle tentative vérifie les lignes déjà présentes au lieu de créer des doublons. Si une collision ou un changement concurrent empêche de confirmer l’état, aucune ligne n’est écrasée : conserver les textes et vérifier les points dans Grist avant de reprendre. Les changements concurrents des champs modifiés et le déplacement d’un point vers une autre réunion sont contrôlés ; ses actions conservent leur provenance cohérente. Ce contrôle avant écriture ne constitue pas un verrou collaboratif entre utilisateurs.

Ne sont **pas** inclus : autosave dans Grist, reprise automatique des réunions récurrentes, création d’action depuis un paragraphe ou transformation automatique des anciennes notes. Les identifiants locaux et les identifiants Grist préparent cette continuité sans l’activer.

Vérifications dédiées avec API Grist simulée : `python -m http.server 8766 --bind 127.0.0.1`, puis `node tests/meeting-mentions.cjs` et `node tests/meeting-mentions-ux.cjs`. Les parcours couvrent PC, tablette, téléphone, références natives et codes Texte, récupération, permissions, conflits et erreurs réseau.

Une page d’accueil rassemble trois vues : **Projets**, **Notes et réunions**, **À faire**. La hiérarchie est Projet → Chantier → Tâche. Les notes restent du texte multiligne dans les tables Grist. Les actions peuvent être autonomes, issues d’une note et/ou rattachées à un élément du projet.

## Essayer

Publier les fichiers à la racine de `main` sur GitHub Pages (Settings → Pages → Deploy from a branch). Dans Grist, créer un widget personnalisé utilisant l’URL publiée de `index.html` et lui accorder **l’accès complet au document**. L’accès effectif en écriture reste soumis aux permissions Grist.

Pour démarrer un suivi neuf, ouvrez **Mapping → Installer les tables du suivi… → Créer les tables**. L’assistant crée huit tables vides (Projets, Chantiers, Taches, Notes, Points, Actions, Collaborateurs et Instances), configure leurs champs et références, installe les formules de droits (`ACL_Reunions` et `ACL_Lecteurs`) et les repères de titre et de date de réunion dans Points et Actions, puis enregistre le mapping du widget et de la timeline. Pour activer les restrictions, renseignez les adresses des collaborateurs puis utilisez **Mapping → Préparer ou activer les droits…**. Dans un document existant, ce même assistant permet aussi de préparer les formules. Grist applique les permissions du document à cette opération.

Le mapping masque les boutons de configuration du titre et de la date des réunions et des valeurs par défaut lorsque leurs formules sont déjà en place. Les assistants d’identification et de gestion des droits restent accessibles pour configurer l’annuaire et activer les restrictions.

Si vos données sont déjà structurées, poursuivez dans **Mapping**. Le bouton **Utiliser mes tables** ferme l’assistant et permet de revenir à cette configuration. En cas de collision de nom, l’assistant vous propose cette même voie.

1. Vérifiez les tables et champs détectés. Les noms et libellés servent à proposer les correspondances. Les tables renommées se sélectionnent manuellement.
2. Cliquez sur **Enregistrer le mapping**. La configuration est enregistrée dans les options du widget.
3. Sélectionnez une ligne pour consulter ses détails ou créer les objets associés. **Actualiser** recharge les données de Grist.

Pour un aperçu indépendant de Grist : servir le dossier avec `python -m http.server 8765`, puis ouvrir `index.html?demo=1` sur ce serveur. Cette démonstration contient des données fictives et reste en lecture seule. Ne pas ouvrir directement le fichier depuis le disque.

Dans le formulaire réunion, **Créer une instance…** est proposé en premier dans la liste Instance, en création comme en modification. Le champ Instance doit référencer une table dédiée et afficher sa colonne **Titre** (Texte modifiable). La création enregistre immédiatement l’instance puis la sélectionne, sans enregistrer la réunion. Dans le **Mapping général → Instances**, configurez les colonnes Titre (Texte), Membres internes (Liste de références vers Collaborateurs), Membres externes (Texte), Responsable (Référence vers Collaborateurs) et Archive (Booléen). La table est celle référencée par Réunions → Instance ; les noms de colonnes sont libres. Utilisez le bouton commun **Enregistrer le mapping**. Les réglages déjà enregistrés dans l’ancienne vue sont conservés. Depuis **Réunions → Gérer les instances**, gérez ensuite les membres et l’archivage ; activez le mode Édition pour enregistrer les instances.

Les nouvelles réunions copient les membres de l’instance dans leurs participants. Ajuster une séance ne modifie pas l’instance, et modifier une instance ne change pas les réunions déjà créées. Après une saisie manuelle, changer d’instance demande si les participants doivent être remplacés. Les instances archivées restent dans l’historique et peuvent être restaurées depuis la gestion. En création, le sélecteur montre les instances actives dont le compte Grist est membre ou responsable. **Tout afficher**, dans la liste, donne accès aux autres instances actives autorisées par Grist. Sans identification configurée, utilisez cette case ; l’identité utilise le même mécanisme que Me concernant, y compris Voir en tant que.

La barre principale rassemble recherche et filtres sur une ligne. **Filtres** ouvre les critères par niveau et les critères déplacés sur les écrans plus étroits ; **Trier** affiche les critères en cours ; **Affichage** regroupe Archivés et Terminés / annulés. Ces panneaux flottants ne décalent pas les cartes. Le bouton × efface les filtres. Sur téléphone, ces commandes restent dans le panneau Filtres existant. Les commandes en tête de liste restent visibles pendant le défilement, comme celles de la fiche. Le message technique de chargement et le nombre de lignes ne sont plus affichés ; les avertissements et erreurs utiles restent visibles.

## Prise de notes dans une fenêtre autonome

Dans le formulaire de création ou modification d’une réunion, cliquez sur l’icône d’agrandissement du champ de notes, puis sur **Fenêtre autonome**. Le navigateur ouvre une fenêtre séparée (ou un onglet selon ses réglages), avec une grande zone de saisie et les commandes **Enregistrer**, **Plein écran** et **Fermer**. Autorisez les fenêtres surgissantes pour le widget si le navigateur les bloque ; dans ce cas, le formulaire d’origine et sa saisie restent intacts.

La saisie et les brouillons `@`, `#`, `!todo` déjà préparés sont transférés. Le formulaire d’origine se libère après confirmation du brouillon local dans la nouvelle fenêtre. Vous pouvez alors naviguer et modifier d’autres éléments dans le widget, y compris dans Table/Timeline, tout en prenant vos notes. Rouvrir la même réunion en modification ramène à sa fenêtre existante pour éviter deux éditeurs concurrents.

**Enregistrer** écrit dans Grist et laisse la fenêtre ouverte pour poursuivre la séance. La création d’une nouvelle réunion reste dans le brouillon jusqu’au premier enregistrement ; son titre peut aussi être saisi dans la fenêtre autonome. Le transfert seul n’écrit pas de réunion, point ou action dans Grist et ne nécessite aucun nouveau mapping. Les contrôles de concurrence et la reprise après une réponse réseau perdue restent appliqués.

Gardez le widget Grist d’origine ouvert pour enregistrer. S’il est fermé ou rechargé, la fenêtre reste utilisable pour écrire et conserve son brouillon local, mais sa connexion Grist est perdue. Pour reprendre, rouvrez la même réunion en édition dans le widget et utilisez **Reprendre le brouillon** ; pour une réunion qui n’a jamais été enregistrée, rouvrez sa création. Vérifiez les dates et rattachements lors d’une récupération. Fermer une fenêtre avec des modifications non enregistrées demande confirmation et conserve le brouillon sur ce navigateur.

## Mapping et liens

Le propriétaire du document peut ouvrir **Mapping** dans le suivi et dans Table / Timeline. Ce bouton et le raccourci de gestion des instances sont masqués pour les autres comptes. Grist applique séparément ses droits de lecture et de modification aux données.

Chaque objet doit utiliser une table distincte. Seul Titre est requis pour créer une ligne ; les parents doivent être mappés pour construire l’arbre. Tous les champs des CSV proposés sont configurables.

Les liens acceptent :

- les vraies colonnes **Référence** / **Liste de références** Grist ;
- les codes métier des CSV, si la colonne **Code** est mappée dans la table cible. Les listes de codes sont séparées par des virgules.

Les codes doivent être uniques et stables dans chaque table. Le formulaire propose un code libre pour les nouvelles lignes et protège le code des lignes existantes. Les colonnes de formule sont lisibles et exclues des formulaires d’écriture. Les colonnes Texte des CSV restent utilisables. Les champs Responsable et Participants internes peuvent aussi utiliser des références Grist.

Une action liée à une tâche retrouve automatiquement son chantier et son projet à l’enregistrement ; une action liée à un chantier retrouve son projet. Aucun pourcentage du projet n’est recalculé en terminant une action. Avancement utilise une valeur de 0 à 1 (0,5 = 50 %). Les échéances libres restent du texte et les filtres de retard utilisent seulement DateFin. Sans date précise, aucune date n’est supposée.

Les notes et actions associées sont affichées depuis le projet, le chantier ou la tâche ; les actions permettent aussi de retrouver leur note d’origine. Une note peut référencer plusieurs chantiers ou tâches.

## Timeline conservée

`timeline.html` conserve la table et la timeline d’origine, le redimensionnement des panneaux et leur mapping interne. La page principale enregistre également les trois niveaux du mapping dans les options existantes (`directMapping`). Pour naviguer vers la timeline depuis la V1, les parents Projet et Chantier doivent être de vraies références Grist. Avec de simples codes CSV, la V1 fonctionne mais demande de convertir ces colonnes avant d’utiliser la timeline.

Un lien permet de revenir à la page principale. Les champs supplémentaires configurés dans l’ancien mapping restent conservés.

## Validation et limites

Lancer le serveur avec `python -m http.server 8766 --bind 127.0.0.1`, puis `node tests/workspace.cjs`. Cette commande exécute des parcours navigateur avec Playwright et Chromium, sur un serveur local lancé dans le dossier. Playwright doit être installé dans l’environnement ; le test utilise `/usr/bin/chromium`. L’API Grist est simulée : ces tests couvrent les codes CSV, références natives, colonnes renommées, sauvegarde du mapping, édition des notes, création d’actions, filtres, protection des formules et erreurs d’accès.

Une connexion à un vrai document Grist reste à vérifier lors de l’essai utilisateur. La V1 ne crée pas de tables/colonnes, ne supprime pas de données et ne traite pas la matrice « Avancement par dimension ». Les notes ne disposent pas d’un éditeur enrichi. La timeline reste une page séparée. Il n’y a pas encore de gestion des conflits entre deux éditeurs simultanés.

## Édition dans le détail

Le bouton **Modifier** transforme directement les informations affichées en champs préremplis dans le panneau de détail. **Enregistrer** applique les modifications ; **Annuler** restitue la lecture sans écrire dans Grist. Les autres champs et rattachements restent accessibles dans une section dépliable. Les créations utilisent encore un formulaire séparé.

Le brouillon reste visible en cas d’erreur et lors des rafraîchissements. Dans le formulaire intégré, il faut enregistrer ou annuler avant de changer de vue ou d’élément. La fenêtre autonome de prise de notes permet de poursuivre la saisie séparément pendant cette navigation. Les colonnes calculées restent protégées et seules les valeurs modifiées sont envoyées (avec normalisation des parents d’une action).

## Plier les niveaux et déplacer des sous-éléments

Le bouton **Édition** est désactivé à l’ouverture. En lecture, les flèches et les boutons **Tout plier / Tout déplier** restent accessibles ; les créations, modifications et déplacements sont bloqués.

- **Projets** : chaque projet contient ses chantiers, leurs tâches et les actions rattachées au niveau le plus précis.
- **Notes et réunions** : les réunions les plus récentes apparaissent en premier. Chaque note peut se déplier pour afficher ses actions.
- **À faire** : les actions sont affichées dans une seule liste, de la date de fin la plus récente à la plus ancienne. Sans date de fin, la date de début sert au tri. Chaque carte indique son projet. Le bouton **Suivi** regroupe les actions par projet et les trie par dernière activité, heure comprise. Les groupes contenant une activité datée suivent l’ordre de leur action la plus récente. Les actions sans horodatage suivent l’ordre décroissant des identifiants de ligne.

Dans ces deux vues, les cartes sans date apparaissent en bas. À date égale, le tri utilise l’horodatage de création ou de dernière modification le plus récent parmi ceux disponibles dans Grist, puis l’identifiant de ligne décroissant. Les colonnes Grist usuelles telles que **Created at** et **Last updated at** sont reconnues automatiquement, de même que les libellés **Date de création** et **Date de modification**.
- Dans le panneau droit, les éléments dépendants et les actions des notes associées sont dépliables (repliés par défaut). Les liens vers les parents restent des liens simples.

En mode Édition, glisser un chantier sur un projet, une tâche sur un chantier, ou une action à rattachement unique sur un projet, chantier, tâche ou réunion. Pour une action à rattachements multiples, la flèche ouvre le formulaire pour modifier les liens. La cible compatible est mise en évidence. Le bouton **Déplacer** fournit la même opération au clavier ou sur écran tactile. Un déplacement est enregistré immédiatement, sans passer par le bouton Enregistrer du formulaire.

Changer le parent d’un chantier ou d’une tâche conserve ses descendants. Les rattachements redondants des actions dans le modèle à parent unique sont actualisés dans la même opération Grist. Les liens explicites d’une action à rattachements multiples sont conservés. Déplacer une action sur une réunion change seulement sa réunion d’origine : son lien au projet est conservé. La destination **Sans rattachement au projet** conserve aussi la réunion d’origine. Aucun réordonnancement manuel entre frères n’est ajouté.

Un chantier peut relever de plusieurs projets et une tâche de plusieurs chantiers. Pour activer cette possibilité dans un document existant, mappez **Chantier → Projet** et **Tâche → Chantier** sur des colonnes Grist **Liste de références** vers leurs tables parentes. La flèche de rattachement ouvre alors le formulaire à choix multiples. À l’enregistrement, le widget affiche la liste des parents à confirmer si le rattachement a changé et comporte plusieurs parents. Dans **Projets** et dans **Table/Timeline**, chaque branche affiche la même ligne Grist. Une modification depuis l’une de ses apparitions se répercute sur les autres. Le retrait de tous les parents demande aussi une confirmation. Pour supprimer un élément partagé, réduisez d’abord ses rattachements à un seul parent.

Le dernier choix du bouton de déplacement, **Aucun rattachement**, détache le chantier de son projet ou la tâche de son chantier. Pour une action, il retire les liens Projet, Chantier, Tâche, NoteOrigine et PointOrigine. Une confirmation permet d’annuler avant toute écriture. Les descendants restent liés à l’élément détaché ; les rattachements redondants des actions sont actualisés. Les éléments détachés restent accessibles parmi les éléments sans parent reconnu ou les actions sans rattachement au projet.

Les parents calculés ou les champs de liaison non mappés peuvent empêcher un déplacement ; le widget affiche alors l’explication. Les droits Grist restent applicables. Un refus d’écriture conserve le parent d’origine. Le pliage est indépendant dans chaque volet et reste conservé pendant la navigation de la session (réinitialisé au rechargement).

## Défilement et repères visuels

La liste et le détail disposent de défilements verticaux indépendants dans la hauteur disponible du widget. Sur petit écran, les deux volets sont empilés et restent défilables séparément. Le mapping possède aussi une hauteur limitée avec son propre défilement. Chaque volet peut recevoir le focus au clavier.

Une bordure et un fond discret distinguent les projets (bleu), chantiers (ocre), tâches (vert bleuté), actions (mauve) et notes (gris bleuté). La palette s’inspire d’Okabe–Ito ; les libellés de type et l’indentation permettent également de reconnaître les niveaux sans distinguer les couleurs. Les contrastes du texte et des bordures sur leurs fonds sont vérifiés (respectivement ≥ 4,5:1 et ≥ 3:1).

## Revenir à l’endroit précédent

Les boutons **Retour** et **Suivant**, en haut du panneau de détail, parcourent l’historique de navigation du widget. Cliquer sur un élément ouvre son détail en haut du panneau ; revenir restaure la sélection précédente, les positions de défilement des deux volets, les niveaux pliés/dépliés, la vue et ses filtres. Les clics dans la liste et dans le détail, ainsi que les changements d’onglet, alimentent cet historique.

Une nouvelle navigation après un retour remplace la branche « Suivant ». Les commandes restent bloquées tant qu’un formulaire n’a pas été enregistré ou annulé. Cet historique conserve jusqu’à 100 étapes pendant la session, ne modifie aucune donnée Grist et se réinitialise au rechargement du widget. Il ne sert pas à annuler les modifications de données.

## Modifier les rattachements dans le panneau droit

En mode Édition, **Modifier** transforme directement les rattachements affichés en listes de sélection, y compris ceux encore vides. Les actions proposent Projet, Chantier, Tâche et Note / réunion d’origine ; les chantiers proposent leur Projet, les tâches leur Chantier, et les notes leurs associations à un projet, des chantiers et des tâches. Les champs doivent être mappés et non calculés pour être modifiables. Les autres champs facultatifs restent dans « Autres champs ».

Choisir une tâche renseigne immédiatement son chantier et son projet. Changer de chantier ou de projet retire les rattachements inférieurs devenus incompatibles. Les choix ne sont écrits dans Grist qu’avec **Enregistrer** ; **Annuler** conserve les anciens liens. Changer le parent d’une tâche ou d’un chantier actualise également les rattachements redondants des actions dépendantes dans la même sauvegarde. Les notes peuvent sélectionner plusieurs chantiers ou tâches.

## Réunions et points de discussion transversaux

Une réunion reste une ligne de Notes avec sa date, ses participants et son texte général. La table facultative **Points** ajoute des sujets ordonnés : titre, contenu, décision, réunion d’origine, plusieurs projets/chantiers/tâches. Dans « Notes et réunions », la réunion se déplie en points puis en actions. Un projet, chantier ou tâche affiche les points qui le concernent ; ouvrir un point donne accès à ses notes et à la réunion complète.

Chaque action peut avoir une référence **PointOrigine**, en plus de NoteOrigine. Le point détermine sa réunion d’origine, mais ne choisit pas arbitrairement un projet parmi plusieurs. Ses rattachements opérationnels restent facultatifs et indépendants. Réaffecter un point à une réunion met à jour la réunion d’origine de ses actions. Déplacer une action vers une autre réunion retire un lien au point devenu incompatible.

Cette évolution est compatible avec les documents sans table Points. Pour l’activer, suivre [imports/README.md](imports/README.md), importer [Points.csv](imports/Points.csv), ajouter Actions.PointOrigine et enregistrer le mapping. Aucun document Grist n’est modifié automatiquement par la mise à jour du widget.

## Faire évoluer un travail

En mode Édition, une action peut devenir une tâche et une tâche devenir un chantier. Le bouton **Faire évoluer en…** ouvre un aperçu : parent choisi, champs repris ou non repris, actions et notes/points à réaffecter. La confirmation crée la destination, conserve la filiation et marque l’origine Transforme, hors du suivi actif. Le statut d’exécution de l’origine n’est pas changé en Fait.

Les liens d’origine restent consultables, mais ne sont pas éditables par le formulaire normal. Les notes/points gardent l’accès aux actions transformées. Une tâche transformée en chantier rejoint le projet choisi ; elle ne devient pas un chantier imbriqué dans son ancien chantier. Aucun pourcentage d’avancement n’est inventé.

Avant utilisation, ajouter et mapper les quatre colonnes décrites dans [imports/TRANSFORMATIONS.md](imports/TRANSFORMATIONS.md). Le widget ne crée pas ces colonnes automatiquement. Les listes actives du widget filtrent les origines ; pour les vues Grist natives, appliquer aussi le filtre Transforme=false si nécessaire.

## Archivage et suppression

En mode Édition, les cartes de dépendants disposant de la réaffectation et de la poubelle présentent une grille de quatre boutons : déplacement et suppression en première ligne, **Avancement (%)** et **Statut** en seconde ligne. La même grille est disponible dans le panneau gauche sur les projets, chantiers, tâches et actions actifs, sans devoir sélectionner ni ouvrir l’item. Le déplacement d’un projet est désactivé ; les réunions et points ne reçoivent pas ces commandes opérationnelles. La grille conserve la largeur des deux boutons et occupe la hauteur de la carte, avec quatre boutons de mêmes dimensions. Avancement propose 0 %, 25 %, 50 %, 75 % et 100 %, avec conversion selon la base de stockage mappée. Statut propose les choix Grist du champ, ou les valeurs déjà présentes à ce niveau pour un champ Texte, avec possibilité de vider le statut. Le choix enregistre directement la valeur sans ouvrir l’item ; Annuler ou Échap ne modifie rien. Les champs non mappés, calculés ou de type incompatible sont désactivés. Les droits Grist et les changements concurrents restent contrôlés. Vérifications : `node tests/quick-card-actions.cjs` et `node tests/left-card-actions.cjs`.

La suppression depuis la liste vise toujours la carte du bouton, indépendamment de la sélection du détail. La vérification s’applique de la même façon dans la liste, la fiche et **Me concernant**. Si le widget identifie un parent direct unique, ses références peuvent être retirées avec la ligne. L’aperçu et la confirmation restent obligatoires, et aucune suppression en cascade n’est effectuée.

Les commandes **Archiver…**, **Restaurer…** et **Supprimer…** sont accessibles dans le détail en mode Édition. L’archivage nécessite une colonne de données booléenne Archive dans chaque table concernée ; la suppression peut être utilisée sans cette colonne. Les données archivées sont conservées et retrouvables avec **Afficher les archivés**. Les parents archivés restent visibles comme contexte de leurs dépendants actifs.

La suppression est bloquée lorsqu’un autre élément référence encore la ligne, ou lorsqu’une tâche ou un chantier a plusieurs parents directs. L’aperçu liste les liens à réaffecter et exige une confirmation explicite. Voir [les consignes détaillées](imports/ARCHIVAGE_SUPPRESSION.md).

Depuis le parent, le bouton **poubelle** rouge, à côté de la flèche de déplacement d’un dépendant en mode Édition, ouvre le même aperçu de suppression définitive. Si seul ce parent référence l’élément, la suppression est autorisée après confirmation : ses références de données sont retirées dans la même opération que la suppression, et ses formules inverses sont laissées au recalcul de Grist. Toute référence provenant d’un autre élément (y compris un descendant) bloque toujours la suppression. Les liens et le rattachement au parent sont vérifiés de nouveau à la confirmation ; le parent reste sélectionné après la suppression. La commande **Supprimer…** du détail applique la même exception pour un parent direct unique.

Vérification dédiée : `node tests/dependent-removal.cjs` (serveur local sur le port 8766), couvrant les codes CSV et références natives, les liens inverses de données et calculés, les blocages, les annulations et les détachements sur PC, tablette et téléphone.

## Réunions associées à un élément

La section **Notes et réunions associées** réunit les liens directs, les réunions d’origine des points concernant l’élément (même sans action), et celles des actions rattachées. Une réunion apparaît une seule fois, avec ses raisons d’association : lien direct, point(s) ou action(s). Les liens hérités de la hiérarchie sont également signalés.

Dans cette section, le dépliage n’affiche que les points et actions expliquant l’association à l’élément courant. Cliquer sur la réunion ouvre son compte rendu complet. Ces associations sont calculées depuis les liens existants, sans nouvelle colonne ni duplication de note. Les réunions archivées restent soumises au filtre d’affichage des archives.

## Filtres natifs, références et configuration des libellés

Les filtres natifs Grist transmis par `onRecords` s’appliquent désormais à la table source rattachée au widget lorsqu’elle correspond à une table mappée. Le widget conserve les ancêtres nécessaires à la lecture de la hiérarchie et limite les descendants liés. Un résultat Grist vide reste vide. Les filtres d’autres vues Grist non rattachées au widget ne sont pas transmis par cette API ; si la table source n’est pas mappée, un message l’indique.

Les champs Référence / Liste de références utilisent la colonne d’affichage configurée dans Grist (`visibleCol`, ou la colonne d’affichage calculée lorsqu’elle est disponible). Cela s’applique aux titres, responsables, métadonnées, sélections et filtres. Les valeurs enregistrées restent des identifiants Grist. Un champ référence sans colonne d’affichage configurée conserve l’affichage par ID choisi dans Grist. Les tables nécessaires à la résolution doivent être accessibles à l’utilisateur.

Le mapping enregistré, même incomplet, est conservé tel quel : rouvrir Mapping ou recharger le widget ne remplit plus les champs laissés vides. **Détecter les champs manquants** est une commande explicite ; elle peut remplir les cases vides, mais conserve les correspondances déjà choisies. Le tout premier démarrage sans configuration propose toujours une détection initiale.

Dans Mapping, **Nom du niveau / type** permet par exemple de nommer Projets « Sous-projet » et Chantiers « Jalons / Livrables ». Chaque champ peut également recevoir un libellé personnalisé. Ces noms sont enregistrés dans les options de cette instance du widget ; les tables et colonnes Grist ne sont pas renommées.

**DateFin** est une date précise, utilisée pour le calendrier et le calcul des retards. **Echeance** est un texte libre pour des indications comme « avant le Codir ». Ce ne sont pas deux dates de fin ; l’un des deux peut rester non mappé. Leurs libellés par défaut précisent désormais cette différence.

Le volet dépliable **Filtres par niveau** permet de choisir un type, n’importe quelle colonne de sa table (même non mappée) et une valeur « contient ». **Ajouter le filtre** permet de cumuler des critères sur plusieurs niveaux ; les critères sur un même niveau doivent être satisfaits par une même ligne. Les filtres utilisent les libellés des références et se combinent aux contrôles rapides ainsi qu’aux filtres natifs Grist. Les pastilles permettent de retirer un critère ; **Tout effacer** retire les filtres avancés. Ils sont conservés dans l’historique de navigation de la session.

Modifier, Faire évoluer, Archiver et Supprimer sont regroupés dans une même barre d’actions (avec retour à la ligne sur les écrans étroits). Le lien de navigation est nommé **Vue Table/Timeline**. Dans Notes et réunions, les trois niveaux Réunion → Point → Action utilisent les accents bleu / ocre / vert bleuté ; À faire reprend les couleurs de la hiérarchie Projets. Les libellés et l’indentation restent disponibles sans dépendre des couleurs.

## Largeur des volets et cartes enrichies

Sur écran large, faire glisser la séparation verticale entre la liste et le détail pour régler leurs largeurs. La séparation est accessible au clavier : flèches gauche/droite, Maj pour un pas plus grand, Début/Fin pour les limites. Un double-clic restaure la répartition initiale. La largeur est enregistrée dans les options de cette instance du widget (`workspacePaneLayoutV1`), indépendamment du mapping et des données. Des largeurs minimales évitent de rendre un volet inutilisable. Sur petit écran, la séparation est masquée et les volets restent empilés et défilables indépendamment.

Les cartes du volet gauche affichent les champs mappés lorsqu’ils sont renseignés : début et fin, échéance libre, nature, avancement en pourcentage et barre (y compris 0 %), et un court aperçu du point d’étape, commentaire ou contenu. Les réunions peuvent également afficher les participants. Les aperçus sont limités à 160 caractères et visuellement à une ligne ; le contenu complet reste dans le détail. Les valeurs restent du texte échappé. Les pourcentages utilisent toujours les valeurs Grist de 0 à 1.

Le sélecteur de projets se limite désormais aux projets concernés par les filtres natifs de la table Grist rattachée au widget. Les ancêtres pertinents sont inclus lorsque le filtre porte sur des tâches ou des actions. Si aucun projet n’est concerné, seul « Tous » reste proposé. Une sélection qui sort du périmètre du filtre natif est réinitialisée. Les choix Responsable et Statut suivent aussi ce périmètre.

## Reprise après veille et cartes compactes

Le widget redemande la vue filtrée native avec `viewApi.fetchSelectedTable` au démarrage, au retour au premier plan, au rétablissement du réseau et avec **Actualiser**. Une erreur temporaire ne supprime plus le dernier périmètre connu : il reste appliqué, y compris lorsqu’il ne contient aucune ligne. Si aucun périmètre n’a encore pu être récupéré, le widget attend la connexion au lieu d’afficher toutes les lignes. Les réponses de synchronisation devenues obsolètes sont ignorées. L’API `onRecords` reste utilisée pour les changements transmis par Grist ; les environnements sans méthode de lecture directe de la vue conservent leur dernier filtre en cas d’erreur.

Les cartes regroupent les informations renseignées sous forme **Champ : valeur ; Champ : valeur**, avec retour à la ligne selon la largeur disponible. Les noms personnalisés restent utilisés. Le titre et le type partagent une ligne dans la liste ; les dates, responsable, statut et avancement sont compacts, avec une petite barre de progression en ligne. Les aperçus et les valeurs longues sont tronqués à 160 caractères pour cet affichage ; le détail et les tables gardent leurs valeurs complètes. Le nom et la date de la réunion d’origine restent affichés sur les points de discussion.

## Sélection multiple et liste des valeurs

Les filtres rapides Projet, Responsable et Statut utilisent le même sélecteur que les formulaires de création et de modification : une barre **Choisir ou rechercher…**, une flèche et une liste de résultats. Cliquez dans la barre ou tapez quelques lettres pour réduire les options (sans distinction de casse ni d’accents), puis cliquez sur les choix souhaités. Les flèches déplacent la sélection active et Entrée la valide ; Échap, Tab ou un clic extérieur ferme la liste. La recherche ne retire pas les choix déjà cochés. À la fermeture, le champ affiche les libellés sélectionnés séparés par un point-virgule ; **Tous** retire la restriction du filtre. Les choix d’un même filtre sont combinés par **OU** ; les différents filtres par **ET**. Le filtre Responsable propose les personnes présentes aux différents niveaux de la vue, avec les libellés des références. Pour une liste de responsables, choisir une personne suffit à retrouver les lignes où elle figure. Sur téléphone, les listes sont déroulantes comme dans les formulaires et ne décalent pas les filtres suivants.

Dans **Projets**, le filtre **Responsable** présente d’abord les projets concernés, puis les chantiers, les tâches et les actions rattachées. Les parents restent affichés pour situer les résultats. Les cartes correspondant au filtre sont surlignées, et les branches s’ouvrent à la sélection. Les notes, réunions et points associés restent consultables dans la fiche.

Dans **Filtres par niveau**, **Contient** ouvre une liste déroulante de valeurs avec cases à cocher. Saisir quelques lettres réduit les choix proposés ; les valeurs ne sont plus affichées dans un bloc sous le filtre. Plusieurs valeurs d’un même critère sont combinées avec OU. Sans case cochée, la saisie garde son filtrage textuel « contient ». Les champs sans valeur proposent « (Vide) ». Les valeurs sont calculées dans le périmètre natif Grist courant et utilisent les libellés des références, pas les identifiants.

**Combiner les filtres** choisit ET (tous les critères) ou OU (au moins un critère) pour l’ensemble des filtres par niveau. En mode ET, plusieurs critères sur un même niveau doivent correspondre à la même ligne ; les règles entre niveaux utilisent les rattachements. Ces combinaisons ne désactivent pas les filtres principaux, l’archivage ni le périmètre Grist applicable à la vue.

Les critères ajoutés, l’opérateur ET/OU et le critère en cours de saisie sont enregistrés dans la configuration Grist de cette instance du widget et restaurés au rechargement. **Tout effacer** mémorise aussi la suppression. L’historique de navigation conserve les critères et leur combinaison. La liste est utilisable au clavier et au toucher ; elle se ferme avec Échap ou en quittant le champ.

## Responsable externe et champs supplémentaires

Les quatre niveaux Projets, Chantiers, Taches et Actions proposent un champ ResponsableDiPSi, affiché « Responsable externe », en plus de Responsable. Chaque niveau permet d’ajouter des colonnes existantes comme champs supplémentaires dans le mapping. Voir [les consignes](imports/CHAMPS_SUPPLEMENTAIRES.md) pour préparer ces colonnes et les associer. Aucune colonne n’est créée automatiquement.

La fiche de suivi regroupe l’avancement et les niveaux parents dans l’encadré des propriétés. Pour réaffecter un chantier ou une tâche, utilisez la commande de déplacement. Après les boutons d’ajout, la fiche présente les **Éléments dépendants**, ouverts par défaut au seul niveau directement inférieur, puis les **Actions associées** et les **Réunions et points de discussion**, repliés à l’ouverture. Dépliez un point pour lire ses notes et sa décision. L’état des sections est conservé pendant la navigation et les retours de la session.

Les éléments **Terminé** et **Annulé** sont masqués par défaut. Cochez **Afficher terminés et annulés** dans les filtres du suivi, dans **Éléments dépendants**, dans **Me concernant** ou dans le menu **Affichage** des timelines. Un parent clos reste visible lorsqu’il donne le chemin d’un élément ouvert. Les éléments clos sortent des retards et de **Mes prochaines échéances**.

Vérification du masquage et des couleurs par défaut sur PC, tablette et téléphone : `node tests/completed-dependents.cjs` (serveur local sur le port 8766).

## Rattachements dépendants pendant la saisie

En création comme en modification, le choix d’un projet limite les chantiers et tâches proposés à ce projet ; le choix d’un chantier limite les tâches à ce chantier. Sans parent sélectionné, la liste reste ouverte. Choisir un chantier renseigne son projet, et choisir une tâche renseigne son chantier et son projet, lorsque ces champs sont mappés et modifiables. Changer de parent retire les sélections inférieures incompatibles. Les liens existants restent visibles à l’ouverture, même s’ils sont incohérents, afin de pouvoir les vérifier sans les effacer silencieusement.

Pour les points de discussion, plusieurs projets ou chantiers sélectionnés ouvrent les options de l’ensemble de ces parents. Les parents déduits s’ajoutent aux choix multiples. Une note peut garder plusieurs chantiers de projets différents : son champ Projet unique n’est rempli automatiquement que si les rattachements désignent un seul projet. Pour élargir une liste, effacez le parent ou ajoutez les parents souhaités. Les colonnes calculées restent protégées ; aucun changement n’est écrit avant **Enregistrer**.

## Avancement des quatre niveaux

Projets, Chantiers, Tâches et Actions disposent chacun d’un champ **Avancement** facultatif à mapper. Dans le mapping, la case **Sur base 1** détermine l’unité propre à ce niveau : cochée, `0,1` ou `0.1` représente **10 %** ; décochée, la même valeur représente **0,1 %** (`10` représente alors 10 %). La base 1 reste la valeur par défaut pour préserver les configurations existantes. Changer cette option réinterprète les valeurs ; cela ne réécrit pas la table.

Si la colonne manque, activez Édition puis utilisez **Créer la colonne Avancement** dans le mapping du niveau concerné. Le widget crée une colonne de données numérique modifiable ; enregistrez ensuite le mapping. Une colonne existante peut être sélectionnée directement, y compris une formule en lecture seule.

La saisie accepte le point et la virgule, de 0 à 1 ou de 0 à 100 selon la base. Les cartes et le détail conservent les pourcentages décimaux. Le choix est transmis à la Vue Table/Timeline ; celle-ci édite les pourcentages affichés et les convertit dans l’unité de la colonne. Une transformation Action → Tâche ou Tâche → Chantier conserve le pourcentage lorsque les bases diffèrent et que le champ est compatible.

## Timeline du projet dans le suivi

Dans la vue générale, le sélecteur de projets permet de filtrer plusieurs sous-projets à la fois. Il s’applique aux modes **Table**, **Timeline** et **Côte à côte**. Avec **Tout afficher**, les trois modes couvrent l’ensemble des projets. La recherche dans le sélecteur fonctionne comme dans le suivi. En mode **Timeline**, le même tableau affiche uniquement la colonne des titres, qui reste redimensionnable.

Dans le suivi, **Archiver** est proposé sur les projets. L’option **Archiver aussi les sous-éléments de ce projet** inclut les chantiers, tâches et actions rattachés exclusivement à sa hiérarchie. Les éléments partagés et les rattachements restent disponibles. Lors de la restauration du projet, une option permet de restaurer ensemble les sous-éléments archivés qui restent exclusivement rattachés au projet. Elle inclut aussi ceux archivés avant le projet.

Les timelines générale et projet utilisent le **Statut** comme critère de couleur par défaut. Le sélecteur de couleur permet toujours de choisir un autre critère ; les choix déjà enregistrés sont conservés.

**Table / Timeline** reprend la navigation du suivi. Les modes **Côte à côte**, **Table** et **Timeline** utilisent une commande **Édition** commune. Dans le mode combiné sur écran large, les lignes de la table et du calendrier sont alignées et défilent ensemble. Sélectionner une tâche partagée souligne ses apparitions dans les deux volets. Le menu **Affichage** regroupe le tri, la couleur, les colonnes et les **Niveaux affichés**. Masquer un niveau conserve les descendants des niveaux cochés. **Masquer les libellés** et **Afficher les libellés** s’appliquent aux barres et aux jalons. Les barres ont une épaisseur uniforme et les jalons gardent leur forme de losange. Sur écran tactile, un appui court ouvre les propriétés et un appui long prépare le déplacement ou le redimensionnement.

La barre du haut présente les mêmes vues et commandes dans le suivi et la timeline. Dans la table et la liste de la timeline, un retrait léger et les repères **N1**, **N2** et **N3** indiquent le niveau. Les actions affichées dans la timeline d’un projet portent le repère **N4**. Le nom défini dans le mapping est visible au survol du repère.

Pour régler la largeur de la colonne de titre, faites glisser la poignée au bord droit de son en-tête ou sélectionnez-la au clavier et utilisez les flèches gauche et droite. Le widget mémorise la largeur choisie. Les autres colonnes occupent la place disponible et gardent la largeur nécessaire à leur en-tête et à leur contenu. Si le tableau dépasse la largeur du volet, faites-le défiler horizontalement.

Le bouton **Timeline du projet**, à côté de **Retour** et **Suivant**, reste accessible pendant le défilement. Depuis un projet, un chantier ou une tâche, il ouvre la fenêtre du projet complet. Une action apparaît sous l’élément auquel elle est rattachée. Son carré est centré sur sa date de fin ou, si elle est vide, sur sa date de début. Les éléments sans date restent visibles dans la table.

La fenêtre projet s’ouvre en mode **Timeline**. Choisissez **Côte à côte** ou **Table** pour afficher les autres dispositions. Le bouton **Édition** de la fenêtre est indépendant du suivi principal. Activez-le pour modifier les titres, dates, statuts, responsables et avancements. Les changements sont enregistrés dans les lignes Grist d’origine et répercutés dans le suivi. Les formules et droits Grist restent protégés. Pour créer, supprimer ou réaffecter un élément depuis le projet, utilisez la vue **Projets**. La fermeture conserve la sélection et rétablit la position des deux volets. Les réglages de la fenêtre sont séparés de ceux de la timeline principale.

## Rechercher dans les listes de saisie

En création et en modification dans le suivi, les listes de choix utilisent un seul champ **Choisir ou rechercher…**. Cliquez pour afficher les options ou tapez quelques lettres pour ne garder que les libellés contenant ce texte, sans distinction de casse ni d’accents. Les résultats respectent les projets et chantiers sélectionnés. Choisissez un résultat par clic, ou avec les flèches puis Entrée. Échap ou un clic extérieur ferme la liste en conservant la sélection.

Les listes multiples affichent les choix cochés ; un clic coche ou décoche une option. À la fermeture, le champ affiche les libellés sélectionnés. Rechercher ou saisir un texte libre ne modifie aucun rattachement : seul un choix dans la liste change la sélection, et **Enregistrer** valide les données.

## Présentation téléphone

Sur un écran tactile dont le petit côté mesure moins de 600 pixels CSS, et lorsque le widget dispose au plus de 1000 pixels de largeur, une présentation compacte s’active. La taille de l’écran physique en pixels CSS est utilisée en plus de la largeur du widget : un volet PC étroit ou une tablette de 600 pixels et plus conserve l’interface habituelle. Le mode téléphone reste actif en paysage.

Le téléphone démarre sur **Actions**, avec ajout d’action en haut de liste. Le menu déroulant permet de choisir **Projets**, **Chantiers**, **Notes et réunions**, **À faire** ou **Me concernant**. Sur les vues de suivi, il partage la ligne avec **Filtres**, **Effacer** et **Édition**. La recherche reste visible sous la navigation, à la place du message d’actualisation. **Filtres** rassemble les filtres rapides Projet, Responsable et Statut sur une ligne, puis les filtres avancés. Le contrôle Afficher les archivés est masqué sur téléphone ; les erreurs restent visibles. Le titre général, Mapping, Actualiser et le lien vers la vue Table/Timeline générale sont masqués. La timeline projet est également masquée sur téléphone. Le bouton **Suivi** reste accessible dans **Notes et réunions**, avec une popup adaptée au téléphone. Le petit bouton **Édition** conserve le contrôle des modifications.

La liste occupe seule l’écran. Ouvrir un élément affiche uniquement le détail, avec une bande cliquable à gauche pour revenir à la liste et retrouver son défilement. Une modification en cours doit être enregistrée ou annulée avant ce retour. Les formulaires de création occupent la largeur disponible, avec saisie adaptée au tactile et commandes Enregistrer/Annuler regroupées. Ces règles sont limitées au mode téléphone ; les vues PC et tablette conservent leur présentation et leur fonctionnement.

## Responsable par défaut à la création

L’API publique du widget ne fournit pas l’identité de l’utilisateur connecté. L’affectation peut être confiée à une formule d’initialisation Grist sur la colonne de données Responsable : `user.Name` pour une colonne Texte, ou `Collaborateurs.lookupOne(Email=user.Email)` pour une référence (en adaptant les noms réels de table et de colonne). La formule doit s’appliquer aux nouvelles lignes, pas aux modifications ultérieures.

Le widget laisse Grist calculer cette valeur lorsqu’un nouvel élément est enregistré sans responsable choisi. Un responsable explicitement sélectionné reste prioritaire ; la modification d’un élément existant ne réaffecte pas son responsable. Ce mécanisme attribue la valeur à l’enregistrement : il ne permet pas d’afficher l’identité dans le formulaire avant sa création.

Dans **Filtres par niveau**, seuls les champs mappés pour le niveau sélectionné sont proposés, y compris les champs supplémentaires et les colonnes calculées mappées. Les libellés personnalisés sont repris. Retirer un champ du mapping retire également les filtres actifs qui utilisaient ce champ.

À l’ouverture, les branches du panneau gauche démarrent repliées dans chaque vue, sur téléphone, tablette et PC. Le pliage/dépliage manuel et les boutons Tout plier/Tout déplier restent disponibles. Les choix sont conservés pendant la session et l’historique de navigation ; un rechargement démarre de nouveau replié. Vérification dédiée : `node tests/initial-fold.cjs` (serveur local sur le port 8766).

## Tri hiérarchique commun

Le volet de suivi (**Filtres → Tri**), la table et la timeline proposent deux réglages : **Projets** (titre par défaut) et **Niveaux inférieurs** (date de fin croissante par défaut). Les autres critères sont la date de début, le titre, la priorité lorsqu’elle est mappée et l’ordre manuel. Le tri s’applique aux frères, sans séparer les éléments de leurs parents. Sans date propre, un parent utilise la dernière date de fin / première date de début de ses descendants actifs. Les dates absentes viennent en dernier ; les égalités de fin utilisent le début puis le titre. Le tri ne modifie aucune date ni relation.

Les choix sont mémorisés dans l’option Grist `hierarchySortV1`, commune au suivi et à sa fenêtre Table/Timeline. Les options des instances de widgets distinctes restent propres à chaque instance. Le widget dual autonome permet de mapper Priorité et Ordre manuel dans le mapping interne. L’avancement propose explicitement les bases 1, 100 ou le comportement automatique historique.

Le dépôt d’origine `potentini/dev_grist_3_level_dual_widget` utilise le même moteur `widget.js` et `hierarchy-sort.js`. Pour reporter les évolutions à venir : `python scripts/export-dual-widget.py /chemin/vers/dev_grist_3_level_dual_widget`. Le script génère les fichiers autonomes sans le pont spécifique à la fenêtre du suivi ; les changements sont ensuite à vérifier, committer et publier dans le dépôt cible. Vérification croisée : `node tests/hierarchy-sort.cjs`, avec les serveurs locaux du suivi sur 8766 et du dual sur 8767.

La recherche du suivi ouvre temporairement les branches du panneau gauche qui contiennent des résultats, même si elles étaient repliées. Le pliage de la recherche est indépendant : effacer la recherche rétablit le pliage précédent. Les résultats sans correspondance ne sont pas conservés comme cibles de déplacement en mode Édition. Vérification dédiée : `node tests/search-reveal.cjs`.

La feuille partagée `form-theme.css` impose un texte foncé sur fond blanc dans les champs natifs et les listes de choix, en mode jour comme en mode nuit, y compris le texte de saisie automatique des navigateurs WebKit. Elle doit être publiée avec les fichiers du widget.

En mode Modification, les champs mappés sont affichés même lorsqu’ils sont vides, à leur emplacement habituel. La section Autres champs est ouverte par défaut. Les champs calculés et les champs protégés restent visibles en lecture seule ; ils ne sont pas réécrits par le formulaire. L’affichage hors modification conserve ses règles de masquage des champs vides.

## Cadrage et navigation de la timeline

Le zoom **Tout** est proposé par défaut : il couvre la première et la dernière date du périmètre sélectionné, avec une marge de 5 % de cet intervalle de chaque côté (arrondie au jour supérieur, au minimum un jour). Les autres zooms couvrent respectivement **7 jours**, **4 semaines**, **3 mois (91 jours)** et **1 an (365 jours)**. Chaque période annoncée tient intégralement dans la largeur du panneau, même après redimensionnement.

Changer de zoom ou cliquer **Aujourd’hui** place la date du jour à environ 25 % de la période (arrondi au jour) : un quart vers le passé, trois quarts vers le futur. Cela reste vrai quand les données sont entièrement passées ou futures. Dans le zoom Tout, Aujourd’hui rétablit le cadrage des données avec ses marges. Les flèches et Aujourd’hui restent regroupés sur une seule ligne. Les anciens cadrages sont migrés vers Tout lors du premier chargement de cette version ; les choix suivants sont mémorisés.

## Commandes tactiles de la timeline

Avec **Édition autorisée**, un appui court sur une barre ouvre la fenêtre de modification des données. Un appui long (environ une demi-seconde) active cette seule barre : elle est entourée de bleu et ses poignées de début/fin apparaissent. Glisser ensuite le centre déplace les dates en conservant la durée ; glisser une poignée ajuste une seule date. Les jalons se déplacent aussi. Un nouvel appui long sur la barre active, ou un appui court/long sur un autre élément ou en dehors de la timeline, désactive cette sélection. Les mêmes gestes fonctionnent dans la timeline générale, la timeline projet et le dual widget original. La souris conserve ses commandes habituelles.

Les boutons **↶ / ↷** annulent ou rétablissent les mises à jour de dates et de champs faites dans cette vue Table/Timeline. Cet historique local (100 modifications maximum) est remis à zéro au rechargement, à la fermeture de la timeline projet, ou après une création/suppression. Il ne couvre pas les créations/suppressions ni les modifications effectuées dans le panneau de suivi ou une autre vue Grist. Une nouvelle modification efface les possibilités de rétablissement. Si les champs concernés ont changé entre-temps, l’annulation est refusée pour préserver ces changements.

Annuler le geste (ou Échap) rétablit l’affichage sans enregistrer. Les dates calculées, les périodes agrégées sans dates propres et les éléments sans colonnes sources éditables restent protégés. En lecture seule, les barres permettent le défilement tactile et aucune date n’est modifiée. Les confirmations n’interceptent pas les appuis.

Les boutons natifs et dialogues utilisent également des couleurs explicites, indépendantes du thème système. Les commandes colorées conservent un texte contrasté ; les libellés intérieurs de timeline choisissent noir ou blanc selon la couleur de la barre, avec un fond stable sous le texte pendant l’affichage de l’avancement. `tests/control-contrast.cjs` dans le dépôt de suivi vérifie les boutons et textes sur fonds propres, les dialogues et l’éditeur de timeline en mode clair et sombre.

Les évolutions discutées et reportées sont conservées dans la [feuille de route](ROADMAP.md).

Sur téléphone, les timelines générale et projet sont masquées, en portrait comme en paysage. La vue **Notes et réunions** et sa popup **Suivi** sont accessibles depuis le menu mobile. Les timelines PC et tablette restent disponibles.

Sur téléphone uniquement, les formulaires de création et de modification utilisent des espacements verticaux réduits et des zones de texte moins hautes à l’ouverture (toujours redimensionnables). La saisie reste en 16 px et les champs simples conservent une hauteur minimale de 36 px. Les formulaires PC et tablette ne sont pas modifiés.

Le nom métier « Notes et réunions » peut être mappé vers une table nommée autrement, par exemple Sujets. Les mappings mémorisent l’identifiant interne stable de la table pour suivre ses renommages sans réinitialiser les champs. Un ancien mapping déjà cassé, sans identifiant enregistré, doit être réaffecté explicitement dans Mapping ; une destination introuvable reste affichée au lieu d’être effacée. Les erreurs d’enregistrement indiquent aussi la table réellement ciblée.

Le suivi des renommages s’applique aussi aux colonnes mappées. Avant une écriture, une colonne mappée introuvable est signalée avec son champ logique et sa table, sans perdre le brouillon. Une référence vers une table supprimée est signalée sans bloquer le chargement des autres réunions ; le type de la colonne concernée doit être corrigé dans Grist. Les filtres existants restent appliqués aux réunions créées directement dans les tables.

Après un enregistrement, le widget relit le périmètre Grist puis recharge les données. Quand Grist renvoie l’identifiant créé, le nouvel élément est sélectionné et ses ancêtres sont dépliés si les filtres l’autorisent ; sinon, un message explique qu’il a été enregistré mais reste masqué. Cliquer une vue, même déjà active, recharge les données pour retrouver les ajouts faits directement dans les tables. Dans Notes et réunions, un compteur distingue les réunions chargées de celles affichées lorsque certaines sont masquées. Les filtres ne sont pas désactivés automatiquement.

Lorsque la vue source Grist contient toutes les lignes de sa table, elle n’impose aucun rattachement aux réunions ni aux autres éléments transverses. Dans le suivi de projets, un périmètre réduit (y compris zéro ligne visible dans une table non vide) continue à filtrer les éléments associés. Dans Notes et réunions, le compteur explique séparément les exclusions dues au périmètre Grist, aux états archivés/transformés et aux filtres ou à la recherche du widget.

La liste générale Notes et réunions est indépendante du périmètre Grist provenant de Projets, Chantiers ou Tâches, même réduit. Les réunions et leurs points ne sont pas des descendants de cette hiérarchie ; les actions présentées dans cette vue restent également lisibles dans leur contexte de réunion. Ce périmètre continue à filtrer le suivi de projets. Les filtres Grist directement appliqués aux réunions et les filtres choisis explicitement dans le widget restent respectés.

Dans la vue générale À faire, les filtres Grist de la hiérarchie Projets/Chantiers/Tâches laissent accessibles les actions autonomes et celles liées à des projets hors de la sélection Grist. La vue Projets conserve son filtrage contextuel. Les filtres Grist directement appliqués à Actions et les filtres du widget restent pris en compte.

Les notifications de configuration Grist ne réinitialisent plus un mapping en cours de saisie après renommage. Les sauvegardes d’options du widget (mapping, largeur des volets, tri et synchronisation de la timeline) sont sérialisées. Une révision du mapping empêche une ancienne notification de remplacer une sauvegarde plus récente. Le démarrage lit explicitement le mapping enregistré avant toute détection ; l’enregistrement capture également les libellés et cases à cocher dont l’événement de changement est encore en attente. Les champs volontairement non mappés sont conservés.

## Équipe et responsables

Dans **Mapping → Équipe**, sélectionnez la table existante et associez **Nom**, **Prénom**, **E-mail** et **Service**. Le widget détecte les noms courants, dont Équipe et Collaborateurs, et conserve ce mapping entre les sessions. Le prénom s’affiche sur les fiches. Dans les sélecteurs, une recherche peut porter sur le prénom, le nom ou le service. Les homonymes sont distingués dans les listes et le filtre Responsable.

Pour les projets, chantiers, tâches, actions, notes et réunions, mappez **Responsable** sur une colonne **Référence vers Équipe**. Le champ **Responsable externe** reste en texte libre. Les champs Responsable déjà textuels continuent à fonctionner. Le widget ne convertit pas les données, ne crée pas de membres et conserve les valeurs que Grist initialise à la création.

L’e-mail est mappé pour un futur rapprochement avec l’utilisateur connecté. Les vues « Mes… » restent décrites dans la [feuille de route](ROADMAP.md).

## Rattacher une action à plusieurs éléments

Dans la table **Actions**, configurez les champs habituels **Projet**, **Chantier** et **Tâche** selon le nombre de liens souhaité. Une **Liste de références** vers la table correspondante accepte plusieurs liens. Une référence simple en accepte un seul. Dès qu’un de ces champs est une liste de références, le widget traite les trois niveaux comme des rattachements indépendants, à la manière des points de discussion.

Une action garde une seule ligne Grist. Elle apparaît dans ses différentes branches et dans **Actions associées** sur les éléments concernés. Lorsqu’un projet ou un chantier est déjà couvert par un rattachement plus précis dans la même branche, la carte apparaît au niveau le plus précis. Le filtre Projet tient compte de tous les rattachements.

Dans le **Commentaire**, tapez `@` et choisissez un élément. **Enregistrer** ajoute le lien à la même action. Le commentaire doit être mappé sur une colonne Texte modifiable, ou sur une colonne Any contenant du texte. Les liens peuvent aussi être ajoutés ou retirés dans les sélecteurs du formulaire. La flèche de la carte ouvre ce formulaire dans le mode multirattachement. Supprimer l’action depuis sa fiche supprime la ligne commune à toutes ses branches.

Si vous avez utilisé les anciennes colonnes complémentaires dans le preview, reportez leurs valeurs dans **Projet**, **Chantier** ou **Tâche**, en conservant aussi les liens déjà présents. Le widget lit désormais ces trois champs. Les anciennes colonnes et leurs données restent disponibles dans Grist pour ce transfert.

## Renvoyer un point vers une réunion

Dans la table des réunions, ajouter une colonne **PointsReportes** de type **Liste de références**, vers la table **Points**. Dans le widget, vérifier son association au champ **Points reportés** du mapping des réunions. Cette colonne est facultative lorsque les renvois ne sont pas utilisés.

En mode **Édition**, ouvrir un point enregistré ou sa réunion et cliquer sur **Renvoyer vers une réunion…**. Rechercher une réunion existante, ou cliquer sur **Créer une réunion destinataire…**. Le formulaire de création présélectionne le point et, si elle existe, l’instance d’origine. Pour une réunion ponctuelle, effacer l’instance et renseigner le titre libre. Le point est associé à la nouvelle réunion à l’enregistrement.

Dans l’éditeur d’une réunion, tapez aussi **`#` suivi de quelques lettres** pour chercher une réunion existante par titre, instance, date ou code. La réunion choisie reste dans le texte sous forme `#[Réunion]`. Dans les notes générales, les mentions `@` et `#` du même paragraphe s’appliquent au même point. Dans les échanges d’un bloc, le renvoi concerne ce point. Cliquer sur une mention pour la remplacer ou la retirer. La réunion d’origine et les points reportés sont enregistrés en une seule opération au bouton **Enregistrer**.

Les raccourcis `@` et `#` excluent les éléments terminés ou annulés des suggestions. Les résultats de `@` suivent la hiérarchie projet, chantier, tâche. Le menu `#` propose en premier **Instance à venir…**, puis les réunions datées d’aujourd’hui ou d’une date ultérieure, regroupées par instance. Dans **Instance à venir…**, choisissez une instance mappée pour reprendre une séance à venir, retrouver un brouillon sans date ou préparer une nouvelle séance avec une date facultative. Une séance préparée reste dans le brouillon de la prise de notes et peut servir de destination à plusieurs paragraphes.

Le récapitulatif **Renvois à enregistrer** affiche les destinations et indique **Sans rattachement direct** pour un point sans `@`. **Ajouter un rattachement** permet de le préciser depuis ce récapitulatif. À l’enregistrement, les nouvelles séances et leurs points à traiter sont écrits ensemble. Avec les restrictions du suivi, le propriétaire enregistre le renvoi et les participants de la séance destinataire peuvent accéder au point et à ses actions.

### Créer une action dans les notes avec `!todo`

Tapez par exemple « Relancer le prestataire !todo », puis choisissez **Créer une action**. Le titre proposé vient de la ligne du marqueur. Le paragraphe entier fournit le commentaire de l’action et reste dans les notes. Cliquez ou touchez le marqueur `![Action]` pour ouvrir directement les réglages du brouillon. Selon le mapping, vous pouvez rechercher un autre responsable dans **Équipe** et choisir une **Date de fin**, au calendrier ou avec **Aujourd’hui**, **Demain** et **Dans une semaine**. Le marqueur indique le responsable et la date après validation dans le brouillon. Un paragraphe peut préparer plusieurs actions avec plusieurs marqueurs `!todo`. À l’enregistrement, elle rejoint **À faire** avec sa réunion d’origine et avec son point si le texte fait partie d’un point ou si le même paragraphe utilise `@` ou `#`. Le brouillon local conserve les mentions et les choix jusqu’à l’enregistrement.

Mappez **Actions.Titre** et **Actions.NoteOrigine** pour disposer du raccourci. **Actions.PointOrigine** est requis pour conserver le point d’origine, **Actions.Commentaire** reçoit le texte du paragraphe lorsqu’il est modifiable et **Actions.DateFin** active le champ Échéance.

### Valeurs par défaut du compte Grist

L’installation des tables du suivi configure Grist pour utiliser le compte auteur de la création. Dans un document existant, enregistrez le mapping de la table **Équipe** et de sa colonne **E-mail** ainsi que les références **Actions → Responsable** et **Réunions → Participants internes** vers Équipe. Puis cliquez sur **Mapping → Activer les valeurs par défaut du compte Grist** avec un compte habilité à modifier les colonnes. Le bouton conserve les formules existantes et signale les colonnes à vérifier.

À l’enregistrement, Grist affecte la personne connectée comme responsable de la nouvelle action si le champ est laissé sur la valeur par défaut. Dans une liste de participants internes, Grist l’ajoute aux invités sélectionnés, y compris pour une réunion préparée depuis `#`. Une référence simple peut contenir un seul participant, et un choix explicite la remplit. Le rapprochement nécessite une seule ligne d’Équipe correspondant à l’adresse du compte Grist. Les modifications ultérieures conservent les choix enregistrés.

La réunion destinataire et le suivi affichent le point reporté. Ouvrir le point donne accès à sa réunion d’origine, à ses échanges, à ses décisions et à ses actions. Un même point reste une seule ligne et peut être lié à plusieurs réunions. Pour retirer un renvoi, enlever le point du champ **Points reportés** de la réunion destinataire et enregistrer. Le renvoi manuel peut servir de base à la reprise automatique par instance.

## Participants aux réunions

Dans **Mapping → Notes et réunions**, mappez **Participants internes** vers une liste de références de la table **Équipe** et **Participants externes** vers une colonne Texte. Les deux champs s’affichent dans la fiche et dans **Suivi** et sont inclus dans sa recherche.

Quand l’ancien champ **Participants** est mappé, le widget reprend son mapping selon le type de la colonne. Une référence va dans les participants internes et une colonne Texte dans les participants externes. Les nouveaux champs déjà configurés gardent la priorité. Cette reprise laisse les colonnes et leurs valeurs en place dans Grist.

## Suivi des notes et réunions

Les formulaires de réunion placent **Instance** avant **Date**, puis **Titre de la réunion (si pas une instance)**, en création comme en modification. Le titre libre possède son propre mapping **Nom**, affiché **Titre de la réunion (si pas une instance)** : le relier à la colonne Texte de saisie libre (par exemple Nom). Conserver le mapping **Titre** sur la colonne calculée ; elle reste en lecture seule et sert au titre affiché de la réunion. Ces deux mappings sont distincts. Les champs supplémentaires mappés sont également éditables selon leur type et les droits Grist. Dans la barre supérieure PC/tablette, **Table/Timeline** rejoint les boutons de navigation ; un séparateur distingue les vues des commandes Édition, Mapping et Actualiser. L’accès aux timelines reste masqué sur téléphone.

### Créer une instance depuis une réunion

Sous **Instance**, cliquez sur **Créer une instance…**, saisissez un nom et cliquez sur **Enregistrer l’instance**. Le widget sélectionne la nouvelle instance et conserve le formulaire de réunion. Un nom déjà présent et unique est sélectionné. L’instance est enregistrée immédiatement dans Grist, même si vous annulez ensuite la réunion.

Cette commande utilise la table dédiée ciblée par le champ **Instance**. Le champ doit être une référence Grist vers cette table, dont le libellé affiché est une colonne Texte modifiable. Pour un champ Instance en texte libre, saisissez directement le nom dans la réunion.

### Travailler depuis le widget quand les vues de tables sont masquées

Masquer les vues dans la navigation permet de privilégier le widget. Ses commandes appliquent les droits Grist de l’utilisateur sur les tables et les colonnes concernées. Un masquage dans le menu peut coexister avec des droits de lecture et d’écriture sur les données.

| Opération | Droits Grist à prévoir |
| --- | --- |
| Choisir ou créer une instance | Lecture (`R`) dans la table des instances et création (`C`) pour **Créer une instance**. |
| Créer ou modifier une réunion, un point ou une action | Lecture des données autorisées, création (`C`) ou modification (`U`) des champs nécessaires. Un enregistrement avec `@` qui crée un point nécessite aussi `C` sur Points. |
| Renvoyer un point | Modification (`U`) de **Points reportés** dans la réunion destinataire. Réserver ce droit aux personnes autorisées à partager le point. |
| Gérer l’annuaire, les participants et les responsables | Attribuer ces opérations aux personnes habilitées, car ces données peuvent déterminer les droits de lecture. |

Les projets, chantiers, tâches, réunions, points et actions ont déjà des formulaires dans le widget. Pour éviter un retour aux tables, les prochains besoins à examiner sont la correction du nom d’une instance, l’ajout de membres à l’équipe par les administrateurs et les autres listes nécessaires à la saisie. Les choix de permission et les champs à saisir dépendent du rôle métier de chaque personne.

### Brouillons locaux des textes

En création et en modification d’une réunion ou d’un point, les champs Texte modifiables **Titre**, **Nom** (titre libre de réunion), **Contenu** et, pour un point, **Decision**, sont conservés localement pendant la saisie. L’indicateur précise que le brouillon est stocké sur ce navigateur et n’est pas enregistré dans Grist. Aucun enregistrement automatique dans Grist n’est déclenché : **Enregistrer** reste nécessaire.

Après un rechargement ou une fermeture, rouvrir le même élément en édition pour voir les brouillons retrouvés, leur date et un aperçu des textes. Choisir **Reprendre le brouillon** ou **Supprimer ce brouillon** ; aucune reprise n’est automatique. Pour une nouvelle réunion, rouvrir sa création ; pour un nouveau point, repartir de la même réunion de rattachement. Seuls les textes sont repris : vérifier les dates, participants et rattachements avant d’enregistrer. Si le mapping a changé, l’aperçu reste copiable mais une reprise incompatible est désactivée.

**Annuler** ou Échap ferme la saisie et conserve son brouillon. Un enregistrement réussi efface le brouillon de cette saisie et celui qui a été repris ; les autres brouillons indépendants restent disponibles. Un refus d’écriture ou un texte modifié entre-temps dans Grist conserve le brouillon et affiche une erreur, sans écraser la modification distante. Les brouillons sont séparés par document, table, élément et session de saisie ; ils ne sont pas synchronisés entre appareils ou profils de navigateur. Effacer les données du navigateur supprime également les brouillons. Un stockage plein ou inaccessible est signalé explicitement : la saisie reste possible, mais il faut alors copier les textes avant de quitter. Les formules ne sont jamais reprises dans un champ modifiable.

Vérification : `node tests/local-note-drafts.cjs` (serveur local sur 8766). Le module `local-note-drafts.js` ne réalise aucune écriture Grist.

### Consultation par projet ou instance

Le bouton **Suivi**, uniquement dans la barre de la liste **Notes et réunions**, ouvre une popup de consultation. Aucun champ supplémentaire ni changement de table n’est nécessaire.

À l’enregistrement d’un rattachement direct d’une note, d’un point ou d’une action, le widget complète les parents qu’il peut retrouver dans les colonnes modifiables déjà mappées. Une liste de références reçoit tous les parents de la tâche ou du chantier. Une référence simple vide est remplie lorsqu’un seul parent est possible. Le suivi par projet déduit aussi les parents des rattachements existants en lecture, y compris si certaines colonnes parentes sont vides.

- **Par projet**, sélectionné à l’ouverture, présente les notes associées au projet et les points qui le concernent. **Tous les projets** inclut les points et notes sans rattachement. Chaque réunion affiche son titre et sa date lorsqu’ils sont disponibles. Les détails et l’ouverture de la réunion suivent les droits Grist.
- **Par instance**, choisissez une instance (texte, choix ou référence Grist), puis consultez ses réunions par dernière activité et les points regroupés par projet. **Sans instance** permet de retrouver les réunions ponctuelles.
- Les liens des points vers des chantiers ou tâches sont remontés vers leurs projets. Un point ayant ses propres rattachements les conserve ; un point sans rattachement peut hériter du contexte de sa réunion, avec une mention explicite.
- Les choix Instance et Projet proposent une recherche. La recherche des échanges, l’ordre et l’inclusion des archivés sont propres à la popup. Les réunions et, dans chaque groupe, leurs points sont triés par dernière activité, heure comprise. Le menu **Activité** inverse l’ordre. Le tri utilise le dernier horodatage de création ou de modification disponible dans Grist, par exemple **Created at** ou **Last updated at**. Sans horodatage, le suivi utilise la date de réunion pour les réunions et l’identifiant de ligne pour les points. Les points sans réunion retrouvée peuvent être consultés par leur propre projet.
- Les compteurs portent sur les réunions et points distincts, même lorsqu’un élément lié à plusieurs projets apparaît dans plusieurs groupes. **Ouvrir la réunion / le point** utilise la navigation existante. Fermer conserve la sélection et le défilement de la liste et du détail.

La popup est en lecture seule : elle ne crée ni ne modifie les notes, points ou rattachements. Elle ne met pas en œuvre la reprise automatique des sujets récurrents, qui reste dans la feuille de route. Ses styles et contrôles sont isolés dans `meeting-followup.css` et `meeting-followup.js`.

## Me concernant

Dans la barre de navigation, ouvrez **Me concernant**. Si votre compte Grist est reconnu, le widget affiche votre nom automatiquement. Sinon, choisissez votre nom dans l’annuaire **Équipe**. Le choix manuel est conservé pendant la session du document. Pour identifier les responsables des éléments, mappez les colonnes **Responsable** en références vers **Équipe**.

Pour activer l’identification automatique dans votre document, ouvrez **Mapping**, vérifiez la table **Équipe** et le champ **E-mail**, enregistrez le mapping, puis choisissez **Configurer l’identification dans Me concernant…** avec le compte propriétaire. L’assistant crée `Suivi_Identite`, une table de références vers Équipe, et ses règles d’accès spécifiques. Renseignez des adresses de compte uniques. La colonne calculée **Email** suit les changements dans Équipe. Pour un collaborateur ajouté après l’installation, le propriétaire doit ajouter une ligne dans `Suivi_Identite` avec sa référence **Collaborateur**. La lecture de cette table est limitée à la ligne correspondant au compte actif, y compris pour le propriétaire. Conservez les lignes vides de contrôle. Le propriétaire choisit le collaborateur à afficher et retrouve son profil avec l’option **Moi**. Si la table a été installée avant cette option, relancez **Configurer l’identification dans Me concernant…** depuis **Mapping** pour mettre à jour ses règles. Le choix du collaborateur change le périmètre affiché selon les droits du compte connecté.

Avec **Règles d’accès → Voir en tant que**, testez deux collaborateurs et un compte qui n’a pas de correspondance. Les deux premiers doivent voir leur nom et leur périmètre, le dernier le choix manuel. Revenez ensuite à votre propre compte. Les autres tables et règles de l’annuaire restent utilisables comme avant.

**Échéances** distingue les éléments qui vous sont attribués de ceux à suivre dans votre périmètre, en commençant par les retards. **Projets** montre les éléments dont vous êtes responsable et leurs ramifications. Si vous êtes responsable d’une tâche isolée, ses parents apparaissent comme chemin de rattachement. **Réunions et points** montre les réunions dont vous êtes responsable ou qui sont rattachées à votre périmètre, ainsi que les points concernés. Un point pertinent issu d’une autre réunion apparaît avec sa provenance. La participation seule ne suffit pas à inclure une réunion. **Actions** montre vos actions et les actions rattachées à votre périmètre.

Dépliez une carte de **Me concernant** pour voir son responsable, ses niveaux supérieurs ainsi que son statut et son avancement quand ils sont renseignés. En mode **Édition**, les boutons **Statut** et **Avancement** permettent de modifier directement les champs mappés et modifiables. Sur téléphone, **À moi** et **Mon périmètre** alternent les deux listes d’échéances.

En mode **Édition**, **Supprimer** ouvre la confirmation de suppression directement depuis une carte concernée. Le widget vérifie ses liens avant toute suppression.

Après **Ouvrir la fiche** depuis **Me concernant**, **Retour à Me concernant** retrouve l’onglet, le groupe d’échéances, les cartes dépliées et la position de défilement. Sur téléphone, la flèche de retour ramène au même endroit.

### Titres et dates des réunions dans le suivi

Avec le compte propriétaire, enregistrez le mapping des réunions, des points et des actions, puis ouvrez **Mapping → Afficher le titre et la date via les points et actions… → Configurer dans Grist**. La formule ajoute aux points et actions le titre et la date de leur réunion d’origine. Ces informations sont visibles aux lecteurs des points et actions. Les notes générales, les participants et l’ouverture de la réunion restent soumis aux droits Grist.

Dans **Notes et réunions → Suivi**, **Projet** est sélectionné à l’ouverture. Choisissez **Tous les projets** pour retrouver aussi les points accessibles sans projet. Ils restent regroupés par réunion d’origine, avec son titre et sa date, même lorsque son compte rendu est protégé. Le suivi par **Instance** reste disponible.

### Table commune Statuts

Mappez le champ **Statut** de chaque projet, chantier, tâche et action sur sa colonne de référence vers la table **Statuts**. Le widget reconnaît les colonnes **Code**, **Libellé**, **Catégorie**, **Couleur** et **Ordre** d’après leur nom ou leur libellé. **Catégorie** vaut **Ouvert**, **Terminé** ou **Annulé**. Le bouton **Statut** présente les références dans l’ordre défini. Les cartes affichent le libellé en texte simple. La colonne **Couleur** s’applique aux barres et jalons lorsque la timeline est colorée par statut. Les anciens statuts Texte et Choix restent pris en charge.


### Agrandir et conserver les éléments issus des notes

Une icône **Agrandir la prise de notes**, en haut à droite du champ, ouvre un éditeur occupant une grande partie de l’écran. **Réduire** revient au formulaire avec la saisie conservée. **Enregistrer** valide la réunion et les éléments préparés.

Les paragraphes devenus des points restent visibles dans les notes de la réunion sous forme de blocs liés. En modification, le bloc **Échanges du point** met à jour le point existant. Les actions créées avec `!todo` restent accessibles par un lien, avec leur commentaire en lecture seule. La fiche de l’action permet de la modifier.

Les liens sont conservés dans le texte Grist sous la forme `[[point:123]]` ou `[[action:456]]`. Le widget affiche le contenu courant des lignes accessibles correspondantes. Les anciens points retrouvent un lien lors du prochain enregistrement de leur réunion depuis cet éditeur.
