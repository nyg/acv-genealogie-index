# Registres vaudois

Un index pour faciliter les recherches dans les registres d'état civil des Archives cantonales vaudoises (ACV) : https://nyg.github.io/acv-genealogie-index/

Le projet a trois fonctions :

1. trouver le registre à ouvrir pour un lieu, un événement et une date ;
2. aller directement au bon endroit du PDF, par exemple au répertoire ;
3. ouvrir le PDF à la page voulue sans le télécharger en entier, avec le sommaire du registre.

## Sommaire

- [1. Trouver le registre](#1-trouver-le-registre)
- [2. Aller au répertoire dans le PDF](#2-aller-au-répertoire-dans-le-pdf)
- [3. Ouvrir le PDF à la bonne page, sans le télécharger](#3-ouvrir-le-pdf-à-la-bonne-page-sans-le-télécharger)
  - [Installer le script](#installer-le-script)
  - [Utiliser le script](#utiliser-le-script)
- [État du projet](#état-du-projet)
- [Sources et licence](#sources-et-licence)
- [Développement](#développement)
  - [Ajouter des séries](#ajouter-des-séries)
  - [Pages des PDF](#pages-des-pdf)
  - [Tables de correspondance](#tables-de-correspondance)
  - [Ligne de commande](#ligne-de-commande)
  - [Données](#données)
  - [Tests](#tests)
  - [Statistiques de visite](#statistiques-de-visite)

## 1. Trouver le registre

Pour une paroisse ou une commune, un type d'événement et une date, l'index donne le registre à ouvrir. Par exemple, une naissance en 1800 à Aigle se trouve dans le registre Eb 3/4.

![Recherche d'une naissance en 1800 à Aigle : l'index indique le registre Eb 3/4 et les parties de son PDF](docs/images/recherche.png)

Pour un mariage, l'index donne aussi les registres de promesses de mariage (SB 268) des six mois précédents, car la publication précède le mariage. Les registres que l'inventaire signale comme non versés aux ACV (cotes « FANTOME ») apparaissent comme lacunes, pas comme registres à ouvrir.

## 2. Aller au répertoire dans le PDF

L'index analyse aussi le contenu des PDF. Pour Eb 3/4, il indique que le registre commence à la page 10 du PDF et que les deux répertoires commencent aux pages 477 et 530 : on peut donc se rendre directement au répertoire.

Une fois le nom trouvé dans le répertoire, il suffit de saisir dans « Page du registre » la page qu'il cite pour obtenir la page du PDF correspondante.

Pour l'état civil fédéral (SB 267), les pages sont déduites d'une règle, page du PDF = page du registre + 3, vérifiée sur 18 registres : l'index les marque « ≈ ». Les registres publiés seulement en partie (naissances après 1899, mariages après 1929, décès après 1959) n'ont ni répertoire dans le PDF ni page déduite.

Ce travail se fait registre par registre. Il couvre pour l'instant Ollon, Bex, Aigle, Ballaigues, Château-d'Oex, L'Étivaz, Gryon, Huémoz, Leysin, Lignerolle, Lutry, Ormont-Dessous, Ormont-Dessus, Rougemont, Cheseaux, La Sarraz, Noville, Villeneuve, Roche, Yvorne, Pully, Belmont-sur-Lausanne, Vevey, Bullet, Sainte-Croix, La Tour-de-Peilz, Oron, Le Mont-sur-Lausanne, Morrens, Prilly, Penthaz, Vufflens-la-Ville, Lausanne, Arzier, Genolier, Begnins, Aubonne (avec Lavigny), L'Abbaye, Le Lieu, Le Sentier et Le Brassus. Ailleurs, le PDF s'ouvre à sa première page.

## 3. Ouvrir le PDF à la bonne page, sans le télécharger

Les PDF de davel-vd.ch pèsent souvent plusieurs centaines de Mo, et le navigateur en télécharge l'essentiel avant d'afficher la page demandée. Le script d'aperçu ne lit que la page affichée (environ 1 Mo) : l'ouverture est très rapide, et le sommaire de l'index s'affiche à côté du PDF.

![Le registre Eb 3/4 ouvert à la page 477 du PDF, avec le sommaire du registre à gauche](docs/images/apercu.png)

### Installer le script

Le script fonctionne avec l'extension Tampermonkey, dans Chrome ou Firefox sur ordinateur.

Dans Chrome :

1. Installer [Tampermonkey pour Chrome](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo).
2. Dans `chrome://extensions`, ouvrir les détails de Tampermonkey et activer « Autoriser les scripts utilisateur » (« Allow User Scripts »). Avant Chrome 138, activer plutôt le « Mode développeur », en haut à droite de cette page.
3. Ouvrir https://nyg.github.io/acv-genealogie-index/apercu.user.js et cliquer sur « Installer ».
4. Recharger le site de l'index.

Dans Firefox :

1. Installer [Tampermonkey pour Firefox](https://addons.mozilla.org/fr/firefox/addon/tampermonkey/).
2. Ouvrir https://nyg.github.io/acv-genealogie-index/apercu.user.js et cliquer sur « Installer ».
3. Recharger le site de l'index.

Tampermonkey met ensuite le script à jour tout seul.

### Utiliser le script

Les liens « PDF p. » de l'index ouvrent la fiche du registre sur davel-vd.ch avec la page demandée par-dessus, et « Feuilleter le PDF » s'ajoute aux liens de chaque registre. Sur davel-vd.ch, chaque fiche qui a un PDF reçoit aussi un bouton « Feuilleter le PDF page par page ». Le script tourne sur davel-vd.ch, car ce site n'autorise pas les autres, dont celui de l'index, à lire ses PDF.

Le script fonctionne aussi sur le catalogue du [Staatsarchiv Zürich](https://suche.staatsarchiv.djiktzh.ch/) : chaque fiche qui a un PDF reçoit un bouton « PDF seitenweise durchblättern ». Les pages de ces PDF sont au format JPEG 2000, que les navigateurs n'affichent pas : le script charge donc [pdf.js](https://mozilla.github.io/pdf.js/) depuis jsDelivr pour les décoder. Il n'y a pas de sommaire pour ces PDF, et l'aperçu s'y affiche en allemand.

| Commande | Effet |
| --- | --- |
| ← et → | changer de page (les pages voisines sont chargées à l'avance) |
| −10 et +10, ou Maj + ← et Maj + → | reculer ou avancer de 10 pages |
| clic sur la page | agrandir à la largeur de l'écran |
| + et − | régler le zoom |
| R | faire pivoter la page |
| ☰ ou S | afficher ou masquer le sommaire |
| Échap | fermer l'aperçu |

« PDF entier » ouvre le fichier complet à la même page. Pour les registres dont les pages sont reliées au PDF, le sommaire liste les parties du registre, « Registre p. » mène à la page citée par le répertoire, et la barre indique la partie et la page du registre affichées.

## État du projet

L'index n'est pas complet : les paroisses et arrondissements sont ajoutés progressivement. La page [Avancement](https://nyg.github.io/acv-genealogie-index/avancement.html) montre, district par district, les lieux déjà indexés et les registres dont les pages du PDF sont relevées. Si certaines communes sont prioritaires pour vous, ou pour tout retour, [ouvrez une issue](https://github.com/nyg/acv-genealogie-index/issues).

Le projet est réalisé avec l'IA (Claude) et il est open source.

## Sources et licence

- [davel-vd.ch](https://davel-vd.ch) : registres numérisés, avec PDF. Registres paroissiaux (Eb, 1562-1821), état civil cantonal (Ed, 1821-1875), état civil fédéral par arrondissement (SB 267, dès 1876).
- [davel.vd.ch](https://davel.vd.ch) : inventaire général, sans PDF. Promesses de mariage (SB 268), événements hors arrondissement (SB 269), pièces justificatives (Ec, SB 23, SB 115, SB 324).
- Tables de correspondance des ACV, communes et localités vers paroisses (jusqu'en 1875) et vers arrondissements d'état civil (1876-1960).
- [Répertoire officiel des communes de Suisse](https://www.agvchapp.bfs.admin.ch/fr/communes/query) de l'OFS, état au 1er janvier 2000 : le district de chaque commune, pour la page d'avancement.

Les données sont publiées par les ACV sous licence [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr) ; les données dérivées de ce dépôt (`data/`, `docs/index.html`, `docs/avancement.html`, `docs/images/`) le sont aussi. Le répertoire des communes de l'OFS est en utilisation libre, avec indication de la source.

## Développement

### Ajouter des séries

La marche à suivre complète, pour un agent, est dans `.claude/skills/acv-scraping/SKILL.md`. En résumé :

```bash
python3 scraper/plan.py davel-vd --fonds eb --match "ollon|huemoz"
```

Coller dans la console de davel-vd.ch le contenu de `scraper/davel_vd.js`, puis les appels affichés par `plan.py` (`acv.enqueue(...)`, puis `acv.exportSeries(...)` une fois le lot terminé). Pour davel.vd.ch, même chose avec `plan.py davel --fonds "SB 268"` et `scraper/davel_scopearchiv.js`.

Enregistrer l'export avec `python3 scraper/save_export.py <fichier> [davel|davel-index]`, puis :

```bash
scripts/check.sh
```

### Pages des PDF

La marche à suivre pour ajouter des registres à `data/manual/pdf-pages.json` est dans `.claude/skills/acv-pdf-pages/SKILL.md`. Les PDF n'ont pas de texte : les numéros de page se lisent sur les images.

Les registres SB 267 sans entrée dans ce fichier reçoivent la règle « page + 3 » de `build/pdf_pages.py` ; une entrée la remplace pour un registre lu sur les images.

### Tables de correspondance

```bash
curl -O https://www.vd.ch/fileadmin/user_upload/themes/etat_droit/archives_cantonales/Fichiers-PDF/doc-etat-civil_correspondance_communes-paroisses.pdf
curl -O https://www.vd.ch/fileadmin/user_upload/themes/etat_droit/archives_cantonales/Fichiers-PDF/doc-etat-civil_correspondance_communes-arrondissements.pdf
uv run --with pdfplumber scraper/parse_correspondence.py
```

Les deux PDF vont dans `data/raw/vd-ch/`.

Le texte de ces PDF vient d'une reconnaissance de caractères imparfaite. À la construction, le nom écrit devant « [N] » dans la table des paroisses prend le nom de la paroisse N quand il en est une version abîmée (« VëvèyT[132] » devient « Vevey [132] »). `python3 build/report.py` liste les noms qui restent différents ; ils se corrigent dans `data/manual/communes-paroisses-corrections.json`. Une commune que la table des arrondissements nomme autrement que celle des paroisses (« Oron » pour Oron-la-Ville) prend son nom dans `data/manual/communes-arrondissements-corrections.json`, pour qu'une recherche trouve la paroisse et l'arrondissement.

Une paroisse que la table des paroisses cite avec des années n'est proposée que pour ces années : « Villeneuve [136] 1845-1863 », « sauf 1846-1863 Rossinière [117] », ou « Noville [90], puis Roche [114 bis] 1776-1837 » (Noville jusqu'en 1776). La note de la série peut ajouter des années (« Annexe : Roche (1582-1821) »), mais ne restreint pas un rattachement que la table donne sans années. Une période abîmée par la reconnaissance de caractères laisse le rattachement valable pour toutes les dates ; elle se corrige dans `data/manual/communes-paroisses-corrections.json`.

### Ligne de commande

`cli/acv.mjs` fait les mêmes recherches que le site, depuis un terminal, avec le même code et les mêmes données (`docs/index.html`, à reconstruire avec `build/build.py`). `--json` donne un résultat structuré, pour un script ou un agent.

```bash
node cli/acv.mjs chercher Ollon naissance 1787
```

```bash
node cli/acv.mjs chercher Ollon deces 1760 --page 177 --json
```

```bash
node cli/acv.mjs page "Eb 92/2" 466
```

```bash
node cli/acv.mjs lieux chesi
```

`chercher` prend un lieu, un acte (`naissance`, `mariage`, `deces`, `catechumenes`, `autre`, `tous`) et une date facultative aux formats du site ; `--page` y ajoute la page du PDF pour une page citée par le répertoire. `page` convertit une page du registre en page du PDF, et `lieux` liste les lieux connus qui correspondent à un texte. Une erreur de saisie (lieu, acte ou date inconnus) sort avec le code 2.

### Données

`build/build.py` écrit les mêmes données dans `docs/index.html`, `docs/data.json` (pour un script qui les réutilise) et `data/acv.sqlite` (non versée), avec leur date de génération (`generatedAt`, table `meta` dans la base). Quand les données n'ont pas changé, une nouvelle construction garde la date de `docs/data.json`, et `docs/` reste identique. `python3 build/freshness.py` échoue quand `data/acv.sqlite` est plus ancienne que `docs/index.html`.

Il écrit aussi la page d'avancement, `docs/avancement.html`, à partir de `site/avancement.html` (`build/progress.py`). Une paroisse ou un arrondissement y compte dans le district de 1803-2007 de la commune de son siège, d'après `data/raw/ofs/communes-vd.json` (`python3 scraper/ofs_communes.py` le télécharge à nouveau). Quand le nom du lieu n'est pas celui d'une commune de 2000 (Le Sentier, Huémoz), `data/manual/lieux-communes.json` donne la commune de son siège ; sans elle, la construction s'arrête. `site/theme.css` porte les couleurs et les styles communs aux deux pages.

Les hooks git de `scripts/hooks/` relancent `build/build.py` après un commit, un `git pull`, un rebase ou un changement de branche : `data/acv.sqlite` n'est ainsi jamais plus ancienne que le dernier commit. Ils s'activent une fois par clone (les worktrees en héritent) :

```bash
git config core.hooksPath scripts/hooks
```

Sans eux, ou après un `git reset`, qui n'appelle aucun hook, relancer `python3 build/build.py` à la main.

### Tests

`scripts/check.sh` lance `build/build.py`, `build/freshness.py`, `uvx pytest -q tests`, `node tests/site_smoke.mjs`, `node tests/cli.mjs`, `node tests/pdf_probe.mjs` et `node tests/apercu.mjs`. Le test de fumée exécute le script du site sur des recherches réelles (lieu, acte, date) et vérifie que la bonne cote ressort, et que les pages du registre tombent sur la bonne page du PDF.

### Statistiques de visite

Les visites du site sont comptées par [GoatCounter](https://www.goatcounter.com), sans cookie. `docs/count.js` est une copie non modifiée de l'un des fichiers `count.vN.js` numérotés de GoatCounter, que le workflow `Update GoatCounter script` remplace chaque mois par le plus récent au moyen d'une pull request. Il est servi par le site lui-même, et `site/template.html` lui donne l'adresse du Worker Cloudflare de `worker/` : les bloqueurs qui listent les domaines de GoatCounter ne voient ainsi aucune requête vers eux. Le Worker n'accepte que `POST /hit` depuis `https://nyg.github.io` et transmet la visite à l'API de GoatCounter avec l'adresse IP, le navigateur et la langue du visiteur.

```bash
cd worker
pnpm install

# le jeton d'API GoatCounter, jamais versé (worker/.dev.vars pour un essai local)
pnpm wrangler secret put GOATCOUNTER_TOKEN

pnpm run deploy
```
