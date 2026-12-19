# Éditer les textes du site

Adresse : https://clementthirot.github.io/michel-valade/admin/

Tu modifies un texte, tu enregistres, et le site se republie tout seul en une à deux minutes. Pas besoin de Git.

## Première connexion : créer la clé d'accès GitHub

À faire une seule fois par navigateur. La clé est comme un mot de passe : ne la colle nulle part ailleurs que dans la page `/admin`, et surtout pas dans une conversation.

1. Ouvre https://github.com/settings/personal-access-tokens/new
2. Nom : « Textes du site ». Expiration : au choix (un an au plus, conseillé).
3. *Repository access* : **Only select repositories**, puis `michel-valade`.
4. *Permissions* → *Repository permissions* → **Contents : Read and write**. Rien d'autre à cocher.
5. Crée la clé, copie-la, puis colle-la dans `/admin` (connexion avec une clé d'accès).

La clé reste dans ton navigateur. Pour la retirer, déconnecte-toi de `/admin`, puis supprime-la dans https://github.com/settings/personal-access-tokens

## Mise en forme

| Tu écris | Résultat |
| --- | --- |
| `*Parlons-en.*` | mot mis en avant (plus d’italique sur le site depuis le 19/12 : le texte reste droit) |
| `[formulaire](/contact)` | lien vers une page du site |
| touche Entrée | retour à la ligne |

Les espaces insécables avant « : ; ! ? » sont posées automatiquement.

## Ce qui n'est pas dans l'éditeur

- Prix, taille des éditions et coloris : `src/data/catalog.ts`, car le paiement les lit aussi.
- Étapes du formulaire de commande : `src/pages/commande/`.
- Cotes dessinées sur le plan : `src/components/Plan.astro`.
- Photos et leur ordre : `src/data/pieces.ts`.

## Pour le développeur

- Textes : `src/textes/*.json`. Affichage : `riche()` et `net()` dans `src/lib/texte.ts`.
- Champs de l'éditeur : `public/admin/config.yml`. Une clé ajoutée dans un JSON doit y être ajoutée aussi.
- Avant de travailler en local après une modification en ligne : `git pull`.
- Sveltia CMS est chargé dans une version fixe avec son empreinte (`public/admin/index.html`), parce que la page reçoit une clé d'accès. Pour mettre à jour, changer les deux. Empreinte : `openssl dgst -sha384 -binary sveltia-cms.js | openssl base64 -A`
