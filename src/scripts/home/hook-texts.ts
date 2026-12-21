// Entrée des textes de l'ouverture : les rôles, puis les deux textes au centre du ruban.
// Leur sortie est dans la timeline du scroll (scroll-timeline.ts).
import { gsap } from '../gsap';
import { queryAll } from '../dom';
import { followScroll, type ScrollFollower } from '../scroll-follow';
import { ribbonTexts, roles } from './elements';

const ROLES_VISIBLE = { from: 0.14, to: 0.36 };
const RIBBON_TEXTS_VISIBLE = { from: 0.44, to: 0.9 };

export class HookTexts {
  private rolesProgress = 0;
  private ribbonTextsProgress = 0;
  private followRoles: ScrollFollower;
  private followRibbonTexts: ScrollFollower[];

  constructor(leadWords: Element[]) {
    const [first, second] = queryAll('.tube-t', ribbonTexts);
    this.followRoles = followScroll(createRolesEntrance(leadWords), {
      from: 0.155,
      to: 0.265,
      seconds: 1.1,
    });
    this.followRibbonTexts = [
      followScroll(createRibbonTextEntrance(first), { from: 0.46, to: 0.51, seconds: 0.7 }),
      followScroll(createRibbonTextEntrance(second), { from: 0.67, to: 0.72, seconds: 0.7 }),
    ];
  }

  /** Scroll rapide : la page attend que les rôles soient apparus avant de les effacer, sauf si on est déjà loin. */
  shouldHold(progress: number, target: number) {
    return progress > 0.14 && progress <= 0.31 && target < 0.6 && this.rolesProgress < 1;
  }

  /**
   * Passé sa sortie, un bloc se cale d'un coup sur le scroll ; avant, il y va à vitesse limitée, et reste affiché en
   * remontant tant qu'il n'a pas fini de disparaître.
   */
  update(progress: number, dt: number) {
    this.rolesProgress = this.followRoles(progress, dt, progress >= ROLES_VISIBLE.to);
    this.ribbonTextsProgress = Math.max(
      ...this.followRibbonTexts.map((follow) =>
        follow(progress, dt, progress >= RIBBON_TEXTS_VISIBLE.to),
      ),
    );
    toggle(roles, ROLES_VISIBLE, progress, this.rolesProgress);
    toggle(ribbonTexts, RIBBON_TEXTS_VISIBLE, progress, this.ribbonTextsProgress);
  }
}

function toggle(
  el: HTMLElement,
  range: { from: number; to: number },
  progress: number,
  entrance: number,
) {
  const visible = (progress > range.from || entrance > 0) && progress < range.to;
  el.style.visibility = visible ? 'visible' : 'hidden';
}

const createRolesEntrance = (leadWords: Element[]) =>
  gsap
    .timeline({ paused: true })
    .fromTo(
      roles.querySelector('.eyebrow'),
      { opacity: 0, filter: 'blur(8px)', y: 18 },
      { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.03 },
      0,
    )
    .fromTo(
      leadWords,
      { opacity: 0, filter: 'blur(8px)', y: 10 },
      {
        opacity: 1,
        filter: 'blur(0px)',
        y: 0,
        duration: 0.03,
        stagger: 0.0035,
        ease: 'power1.out',
      },
      0.01,
    )
    .fromTo(
      queryAll('.role', roles),
      { opacity: 0, filter: 'blur(10px)', y: 30 },
      { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.04, stagger: 0.02, ease: 'power2.out' },
      0.05,
    );

const createRibbonTextEntrance = (text: Element) =>
  gsap.timeline({ paused: true }).fromTo(
    text.children,
    { opacity: 0, filter: 'blur(12px)', y: 24 },
    {
      opacity: 1,
      filter: 'blur(0px)',
      y: 0,
      duration: 0.04,
      stagger: 0.012,
      ease: 'power2.out',
    },
  );
