/**
 * Labo typo, tout début de page (typo-debut.js, seulement quand le labo est actif) : remet la sélection en place
 * avant le premier affichage, y compris les fichiers déposés (IndexedDB de ce navigateur), et fait patienter
 * document.fonts.ready pour que les découpes SplitText se calent sur la bonne police.
 *
 * Fonction autonome : typo-debut.js l'écrit telle quelle dans la page. Tout doit rester à l'intérieur (ni import, ni
 * constante du module). Ce qu'elle laisse dans window.__typo est décrit dans scripts/typo-lab/boot.ts.
 */
export function amorcerLabo(instrumenter: () => void) {
  const ATTENTE_MAX_MS = 2500;
  const fonts = document.fonts as any;

  const lireRendu = (): { css?: string; familles?: string[] } => {
    try {
      return JSON.parse(localStorage.getItem('typo-rendu') || '{}');
    } catch {
      return {};
    }
  };
  const ajouterStyle = (id: string, css: string) => {
    const style = document.createElement('style');
    style.id = id;
    style.textContent = css;
    document.head.append(style);
    return style;
  };

  /* ---------- Fichiers déposés ---------- */
  const ouvrirBase = () =>
    new Promise<IDBDatabase>((resolve, reject) => {
      const demande = indexedDB.open('typo-labo', 1);
      demande.onupgradeneeded = () =>
        demande.result.createObjectStore('fichiers', { keyPath: 'id' });
      demande.onsuccess = () => resolve(demande.result);
      demande.onerror = () => reject(demande.error);
    });
  const lireFichiers = async (): Promise<any[]> => {
    const base = await ouvrirBase();
    return new Promise((resolve, reject) => {
      const demande = base.transaction('fichiers').objectStore('fichiers').getAll();
      demande.onsuccess = () => {
        base.close();
        resolve(demande.result);
      };
      demande.onerror = () => reject(demande.error);
    });
  };
  const polices = new Map<string, FontFace>();
  const retirerPolice = (id: string) => {
    if (polices.has(id)) fonts.delete(polices.get(id));
    polices.delete(id);
  };
  const ajouterPolices = (fichiers: any[]) =>
    Promise.all(
      fichiers.map(({ id, alias, donnees, graisse, italique }) => {
        retirerPolice(id);
        const police = new FontFace(alias, donnees, {
          weight: String(graisse),
          style: italique ? 'italic' : 'normal',
        });
        polices.set(id, police);
        fonts.add(police);
        return police.load();
      }),
    );

  /* ---------- Attente ---------- */
  const domLu = () =>
    new Promise<unknown>((resolve) => {
      if (document.readyState !== 'loading') resolve(undefined);
      else document.addEventListener('readystatechange', resolve, { once: true });
    });
  const feuillesChargees = async () => {
    await domLu();
    const feuilles = document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]');
    const enCours = Array.from(feuilles).filter(({ sheet }) => !sheet);
    await Promise.all(
      enCours.map(
        (feuille) =>
          new Promise((resolve) => {
            feuille.addEventListener('load', resolve);
            feuille.addEventListener('error', resolve);
          }),
      ),
    );
    instrumenter();
  };
  const fichiersPoses = () =>
    lireFichiers()
      .then(ajouterPolices)
      .catch((error) => console.warn('Labo typo : fichiers non relus', error));

  const rendu = lireRendu();
  const style = ajouterStyle('typo-labo-css', rendu.css || '');
  const pageMasquee = ajouterStyle('typo-attente', 'body{visibility:hidden}');
  const pret = Promise.race([
    Promise.all([
      feuillesChargees(),
      fichiersPoses(),
      ...(rendu.familles || []).map((famille) =>
        fonts.load(`400 20px "${famille}"`).catch(() => {}),
      ),
    ]),
    new Promise((resolve) => setTimeout(resolve, ATTENTE_MAX_MS)),
  ]).then(() => pageMasquee.remove());

  // tant que la sélection n'est pas prête, « les polices sont prêtes » attend aussi
  const ready = pret.then(() => {
    delete fonts.ready;
    return fonts.ready;
  });
  Object.defineProperty(fonts, 'ready', { configurable: true, get: () => ready });
  // styles ajoutés plus tard (serveur de développement)
  pret.then(() =>
    new MutationObserver(instrumenter).observe(document.head, { childList: true, subtree: true }),
  );
  // retour arrière : la sélection a pu changer
  addEventListener('pageshow', ({ persisted }) => {
    if (persisted) location.reload();
  });
  document.documentElement.dataset.typo = '';
  (window as any).__typo = {
    pret,
    style,
    ouvrirBase,
    lireFichiers,
    ajouterPolices,
    retirerPolice,
    instrumenter,
  };
}
