## 2.5 · Outils autonomes
Installer Tool Factory 2.1 puis Voice Agent 2.5 sur un bureau OpenBot API 1.7. Choisir Relais Tool Factory et activer Tool Factory dans les réglages vocaux. Les indications de cette section remplacent les anciennes consignes de validation des profils et de reprise des demandes.

Demande la météo. Si la ville manque, donne uniquement son nom. Demande ensuite « Affiche-la comme une application » puis « Demain, avec des animations plus prononcées ». Le même outil évolue. La phrase « à voix haute cette fois » conserve les réglages. La carte propose le choix du jour et respecte la réduction de mouvement. Une ville ou un pays se précise oralement. Une question attend sa réponse au plus 90 secondes dans le même appel. La voix, le choix System 1 et les services externes peuvent consommer des crédits. Aucun appel au chat pour une consultation autonome ou sa reprise. Les prévisions nécessaires à un changement visuel sont réutilisables deux minutes pour le même lieu et la même date locale. Actualiser force une consultation.

Les calculs et les conversions passent directement par la mémoire de l’appel. La météo, la qualité de l’air et le taux unitaire peuvent être combinés. Les paramètres et l’historique de conversation restent hors du choix System 1. Le Relais comprend aussi l’inventaire et la navigation native. « Ouvre mes automatisations » prépare un bouton. Le geste et les confirmations de l’hôte restent obligatoires. Les neuf destinations autorisées ouvrent uniquement les pages du tableau de bord. Le sélecteur natif permet de choisir un détail sans fournir d’identifiant. Une commande incertaine ne repart jamais. Les opérations absentes peuvent nécessiter le Relais de conception. Seuls les noms d’opérations génériques sont acceptés pour produire une proposition locale. Un nouveau code reste inactif avant revue, essais et installation.

Install Tool Factory 2.1 first. With Tool Factory and its relay selected, speak the missing value only. Daily weather, air quality, unit rates and supported calculations run without a chat session. Ask for an app and then stronger animation to evolve the same tool. Use “this time only” for temporary changes. Native navigation requires a gesture. A newly drafted script needs review, testing and installation.

En mains libres, cinq reconnexions au maximum réutilisent le flux autorisé. Si le micro est perdu, lancer un nouvel appel pour l’autoriser. Une précision peut retirer la modale ou les animations. Si la présentation seule échoue, le résumé public reste disponible à la voix. Une navigation incertaine ne sera jamais répétée automatiquement.

## Historique des versions

## 2.4.8 · Modales React du relais

En mode classique, dis « Montre-moi la liste des planètes dans une modale ». Le relais prépare les données, puis Voice Agent appelle l’API OpenBot pour afficher le titre, la liste et la source. Dis « Ferme la carte » pour la fermer sans raccrocher. Pour une réponse orale, ajoute « sans modale ». Aucune nouvelle permission à configurer.

Si le relais demande une précision, réponds pendant le même appel. La destination est conservée pour le même sujet. Le diagnostic distingue la demande acceptée par OpenBot de la carte chargée par React. Quand la transmission est incertaine, Voice Agent garde la réponse orale et ne relance pas la tâche. Le compteur des nouveaux appels compte chaque réponse transcrite une seule fois. Les anciens appels gardent leurs chiffres.

In Classic, say “Show me the list of planets in a modal.” Voice Agent sends the relay’s display data to the OpenBot modal API. Say “Close the card” to keep talking or “Voice only” to skip the display. Same-topic clarifications retain the selected destination during the call. A receipt confirms the request. A separate diagnostic event records the React mount. New call logs count each transcribed reply once.

## 2.3.1 · Raccrocher et rester en veille

Dites « Termine l’appel ». La connexion vocale se ferme. Si la veille était activée, attendez le voyant vert avant de redire votre phrase de réveil. Aucun nouveau clic ni apprentissage nécessaire. Sans veille, le micro se coupe. « Couper le micro » arrête aussi la veille.

## 2.4.0 · Suivi par sujet

Les précisions et modifications reprennent le fil du relais pour le même sujet, y compris après une veille dans la même page ou bulle. Dites « commence un nouveau fil » pour repartir. La liaison expire après 30 minutes d’inactivité, au rechargement ou au redémarrage du serveur. Les fils existants restent disponibles. Si un fil est occupé ou inaccessible, la demande n’est pas rejouée automatiquement.

## 2.4.3 · Veille et cartes animées

Si la veille est déjà active, raccrocher ou perdre le service vocal conserve l’écoute locale. Attendez le voyant vert avant de répéter la phrase. « Couper le micro », une perte du micro ou de l’autorisation, le masquage de la bulle et la fermeture de la page arrêtent l’écoute. Pour une carte animée, dites « Montre-moi une carte animée ». Le relais demande la modale native avec une animation d’entrée et un trait animé, sauf si la réduction des mouvements est activée. Aucune exécution de code généré.

## 2.4.2 · Destination d’affichage

« Montre-moi » et « Show me » demandent par défaut une modale native OpenBot. Précisez « à voix haute seulement », « sans modale » ou « dans le navigateur » pour changer de destination. Les confirmations de sécurité restent obligatoires.

## 2.4.1 · Fermer la carte à la voix

Dites « Ferme la carte » ou « Ferme la modale ». Voice Agent peut aussi demander la fermeture de sa carte pour la remplacer. L’appel continue. Les confirmations OpenBot restent ouvertes. Si la carte est déconnectée, utilisez Fermer ou la croix.

## 2.3.5 · Modale indépendante de la bulle

Le serveur de Voice Agent demande la modale native à OpenBot. Une carte déjà préparée peut arriver après le raccrochage si le serveur reste actif. Le reçu indique que la demande a été acceptée, sans garantir que la fenêtre a été vue. En cas de doute, aucune deuxième ouverture automatique.

## 2.3.4 · Affichage dans OpenBot

En mode classique, demandez « Affiche-moi la liste des planètes ». La page et la bulle utilisent la même modale native. Le texte conserve les retours à la ligne dans la limite de 4 000 caractères du relais. Les précisions restent vocales et les confirmations sensibles conservent leur propre dialogue. Si la modale est indisponible, la voix reste utilisable.

## 2.3.3 · Précisions vocales

Si le relais manque d’une précision comme la ville ou la date, Voice Agent la demande à voix haute. Répondez pendant le même appel pour compléter la demande, ou dites « annule ». Les confirmations importantes restent sur le tableau de bord. Ne dictez jamais de secret.

## 2.3.2 · Sauvegarde automatique

Après deux essais concordants, le modèle acoustique est enregistré automatiquement dans ce navigateur, sans audio brut. Après rechargement, cliquez sur « Activer la veille ». OpenBot et le navigateur décident si une nouvelle autorisation est nécessaire. Après silence, la veille garde le micro ouvert si le délai est activé. Un arrêt manuel libère le micro. Pour recommencer, coupez le micro puis choisissez « Effacer l’apprentissage ». Un changement de phrase ou de fréquence du micro nécessite deux nouveaux essais. Le nouveau modèle remplace l’ancien après validation des deux essais. Si le stockage est indisponible, la veille reste temporaire. Le diagnostic n’enregistre rien.

## 2.2.0 · Consultation directe
Avec Tool Factory et son relais sélectionnés, activez le format dans Outils. Demandez la météo sans préciser la ville puis indiquez-la à la demande. Les prévisions quotidiennes en °C et l’indice européen de qualité de l’air utilisent Open-Meteo (ville publique et pays vers le géocodage GeoNames puis coordonnées vers Open-Meteo, données CAMS pour l’air, service gratuit réservé à l’usage non commercial). Le taux indicatif d’une unité utilise Frankfurter (deux codes de devises). Aucun texte libre de la question transmis à ces API. Les réponses directes et demandes de précision évitent le fil du relais. Une consultation non prise en charge, un format absent, une amélioration durable ou une source indisponible passent par le relais. Les précisions reposent sur le contexte de l’appel en cours.

## 2.1.0 · Bulle et veille automatique
Depuis la bulle et la vue principale, les cartes publiques s’ouvrent dans la modale native OpenBot grâce à la permission Modales. Sans cette fonction, la réponse orale reste disponible.
Dans Réglages → Retour en veille après silence, choisissez Jamais et enregistrez avant d’activer le mode mains libres. Si le micro est déjà en veille, désactivez-le puis réactivez-le. Le silence ne coupe plus l’appel. Raccrochez pour limiter les frais. Quand la veille est active, utilisez « Couper le micro » pour arrêter aussi l’écoute locale. Les limites du fournisseur restent applicables.

## 2.0.0 · Cartes vocales
Installer Tool Factory 2 puis Voice Agent 2. Activer Tool Factory et choisir Relais Tool Factory dans les réglages vocaux. Demander une carte météo pour une ville, puis « ajoute de la couleur et anime-la pour les prochaines fois ». Préciser « cette fois seulement » pour un aperçu. Dans Outils, actualiser et confirmer Activer ou Restaurer. Les cartes couvrent météo (1 à 7 jours), qualité de l’air, change et actualités. Les données sont recherchées à chaque demande. La bibliothèque ne garde que le sujet et le format. Les réservations expirent après 15 minutes. Les limites de calcul ci-dessous concernent les outils numériques.

# Voice Agent
Dans Apps → Voice Agent → Réglages, sélectionnez le service vocal. Laissez les autres menus à leur valeur par défaut pour commencer.

- xai utilise Grok Voice et Eve.
- openai utilise OpenAI Realtime et Marin. Le modèle mini est aussi disponible.
- Seuls les menus du service choisi s’appliquent. Le style règle la longueur des réponses. Le délai limite la durée des tâches confiées à OpenBot.

Enregistrez pour appliquer vos choix au prochain appel, ou annulez pour les abandonner. Paramètres → Extensions → Voice Agent est réservé aux clés API obtenues auprès de xAI ou OpenAI. Si la clé partagée du service manque, utilisez le coffre sécurisé (xai-api-key ou openai-api-key). Ne communiquez jamais la clé dans la conversation. Enregistrez puis rouvrez Voice Agent et vérifiez le service affiché avant de parler.

La langue est automatique. Les anciens textes personnalisés, agent de délégation, modèle libre et adresse de passerelle sont ignorés. Les connexions vont directement au fournisseur. L’ancienne clé xAI reste reconnue si elle est encore enregistrée.

### Mot de réveil expérimental
Dans Réglages, choisissez la phrase et le délai de silence. En mode classique, ouvrez la bulle rouge ou utilisez l’application. Activez la veille à un seul endroit et autorisez le micro. Gardez le silence pendant la mesure du bruit. Dites la phrase naturellement, puis attendez le message avant de la répéter. Si les essais restent différents, coupez le micro et réactivez la veille dans un endroit calme. Le système compare les sons, il ne vérifie ni les mots ni votre identité. Le modèle enregistré reste disponible après l’arrêt du micro. Vert indique la veille locale. Dites la phrase puis attendez le bleu avant de parler. Le silence ramène en veille. Coupez la veille pour libérer le micro avant de changer les réglages. Les changements d’une autre fenêtre prennent effet à la prochaine activation.
Une voix proche ou un bruit peut déclencher une conversation facturée et permettre des tâches. Réservez cette fonction à un lieu privé. Le navigateur peut bloquer le micro dans la bulle ou suspendre une page en arrière-plan. Dans ce cas, utilisez la page Voice Agent au premier plan. Fermer ou recharger la page nécessite une nouvelle activation.

### Application flottante
Dans Apps → Voice Agent → Réglages, choisissez « Toujours visible », « Visible uniquement en conversation » ou « Désactivée », puis enregistrez. Le premier choix conserve la bulle du mode classique. Le deuxième la montre pendant les appels connectés de l’application principale. Le troisième la masque même pendant un appel. Pour la rétablir, ouvrez les réglages depuis l’application principale.
Quitter le mode permanent coupe la veille et les appels lancés dans la bulle. Les appels de l’application principale restent indépendants. Pour éviter une écoute invisible, activez la veille dans l’application principale lorsque la bulle est masquée.

Installez Tool Factory 2.x avant Voice Agent. Ce prérequis reste obligatoire même si vous désactivez le routage vocal vers Tool Factory.

Réglages → Utiliser Tool Factory (Oui par défaut). Les conversions simples km vers m, kg vers g, h vers min et l vers ml peuvent passer directement par le plugin local. En cas d’indisponibilité, OpenBot prend le relais. Non évite cet appel et demande à l’agent délégué de ne pas consulter ou alimenter Tool Factory. Cette consigne ne révoque pas les droits de l’agent et ne change pas les conversations écrites.

Réglages → Persona. La liste est relue à chaque ouverture. Relais Tool Factory est proposé par défaut si le gestionnaire est disponible. Si un autre persona est déjà enregistré, sélectionnez le relais pour activer ce parcours. Assistant prend le relais si le choix disparaît ou si Tool Factory est désactivé pour son gestionnaire ou le relais. Les demandes liées réutilisent le même fil visible de Voice Agent. Les conversions locales évitent ce fil. Vérifiez le fil avant de réessayer si la réponse tarde. Une demande vocale ne vaut jamais confirmation d’une action sensible.


Avec le relais et Tool Factory 1.2, les conversions km en m, kg en g, h en min et l en ml et les quatre opérations binaires passent d’abord par les modèles actifs. Si nécessaire, le relais répond directement. Après livraison, le gestionnaire reçoit uniquement le type de calcul pour déposer un modèle dès la première réponse vérifiée ou reconstruire un modèle suspendu après erreur de calcul. Ce travail peut consommer des jetons. Dans Outils, actualisez, vérifiez la formule puis choisissez Activer pour la voix et confirmez. Les sources stockées ne sont jamais chargées. Si le lancement reste incertain, vérifiez le journal et le fil avant toute intervention manuelle. Les demandes hors catalogue restent déléguées sans création.

Relais Tool Factory a accès à toutes les compétences et à tous les serveurs MCP disponibles, présents et futurs. Les règles de confidentialité, de confirmation et les limites des missions vocales restent applicables.

La réduction de la bulle et le changement d’onglet conservent la session si le navigateur la maintient. Le micro peut rester actif et l’appel facturé. Une interruption du canal de présence pendant un appel dans la bulle est tolérée pendant 8 secondes. Masquer la bulle coupe son micro. Un rechargement complet du tableau de bord détruit la session audio.

## 2.4.4 · Réaffichage / Redisplay
« Rouvre la modale » redemande la dernière carte du relais pendant le même appel, pendant dix minutes au maximum. C’est un instantané. Pour actualiser les données, demande une nouvelle recherche.
“Show it again” requests the last relay card during the same call for up to ten minutes. Ask for a refresh to get new data.

## 2.4.5 · Diagnostic des outils / Tool diagnostics
Sous les appels, ouvre Diagnostic des outils, puis Actualiser. Sélectionne un numéro pour isoler un tour vocal. Le journal local conserve au plus 300 étapes et affiche les dernières 24 h. Il contient seulement des codes, des heures et un numéro aléatoire. Une demande acceptée ne prouve pas que la carte est chargée. Une trace absente peut aussi indiquer une perte réseau. Le journal ne connaît pas les décisions internes du modèle.
Under Calls, open Tool diagnostics and refresh. Select a number to filter one turn. Up to 300 local events, showing the last 24 hours. Only timestamps, codes and random references. Acceptance does not confirm rendering. Network failures can leave gaps. Model reasoning is unavailable.

## 2.4.6 · Suivi du relais / Relay follow-up
Après une précision, la lecture peut être répétée brièvement sans renvoyer la tâche. Le diagnostic distingue un envoi non confirmé, une demande introuvable, un autre tour et une réponse manquante.
After clarification, the relay can recheck the reply without resending the task. Diagnostics distinguish an unconfirmed post, missing request, intervening turn and absent answer.

Une correction orale explicite de carte publique remplace la recherche en cours dans le même appel et sur la même surface. La dernière correction attend la libération du fil. Un résultat déjà affiché ne peut pas être retiré rétroactivement. Une confirmation en attente suspend la reprise.

An explicit public card correction supersedes an in-flight lookup in the same call and surface. The latest correction waits for the thread to become available. Already displayed results cannot be recalled. Pending approvals block resumption.
