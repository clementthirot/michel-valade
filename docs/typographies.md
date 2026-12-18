# Typographies : essayer, choisir, adopter

## Essayer

1. Ouvrir n'importe quelle page du site avec `?typo` à la fin de l'adresse (`…/michel-valade/?typo`). Cela marche aussi en ligne. Le panneau suit de page en page dans cet onglet, jusqu'à la croix. Les visiteurs ne le voient pas.
2. Choisir ce qu'on règle : **Titres**, **Texte** ou **Petites capitales** (repères, cotes, légendes).
3. Choisir la police :
   - **Idées** : une courte liste ;
   - **Google** : taper le nom exact d'une Google Font ;
   - **Mes fichiers** : glisser les fichiers `.woff2`, `.woff`, `.ttf` ou `.otf` sur la page, toutes les graisses et les italiques d'un coup. Ils restent dans ce navigateur, rien n'est envoyé. Si une graisse est mal reconnue, la corriger dans la liste ;
   - **Installées** : une police déjà sur l'ordinateur.
4. Affiner : taille, interlettrage, interligne, graisse, italique des titres. La flèche ↺ revient à la valeur du site.
5. Comparer : **Avant / Après** (ou la touche **T**), et **+ Nouvel essai** pour garder plusieurs pistes (A, B, C…), à renommer librement.

Si un titre déjà animé se coupe mal après un changement, cliquer sur **Recharger la page** : tout se recale sur la nouvelle police.

## Exporter

**Copier ma sélection**, puis coller le texte dans un message, avec les fichiers de police qu'il cite. Le texte contient aussi le bloc prêt pour le code.

## Adopter

1. Pour une police en fichiers : les déposer dans `public/fonts/`, sous les mêmes noms. Préférer le `.woff2`, bien plus léger.
2. Dans `src/data/typo.ts`, remplacer `export const typo = {…}` par le bloc copié.
3. Vérifier l'accueil, une fiche, Les artisans et la commande, sur ordinateur et sur téléphone, puis publier.

C'est le seul fichier à changer : `Base.astro` en tire le chargement des polices et les variables `--serif`, `--sans`, `--mono`.

## Licence

Une police payante demande une licence **web** (« webfont »). La licence **bureau** (« desktop »), celle d'une police installée pour Figma ou InDesign, ne suffit en général pas, et une version d'essai non plus. Vérifier le nombre de pages vues et le domaine autorisés. Les fichiers de `public/fonts/` sont téléchargeables, et visibles dans le dépôt s'il est public : certaines licences l'interdisent.

## Limites

- Les réglages multiplient ou complètent les tailles de chaque page. Les textes dont la taille dépend de leur parent (en `em` ou en `%`) suivent l'échelle de ce parent.
- L'interligne ne change pas les rares textes qui n'en définissent pas et suivent celui du texte courant.
- Une police très large peut faire couper un mot ou passer le menu sur deux lignes : baisser la taille, ou demander une retouche de la page.
- Sans italique ou sans la graisse demandée, le navigateur les imite, moins bien que le dessin d'origine.
- Une fois publiés, les réglages (pas la police) ont besoin de JavaScript ; sans lui, les valeurs des pages s'appliquent.
- Les essais sont propres à un navigateur. Vider ses données les efface : copier la sélection pour la garder.
