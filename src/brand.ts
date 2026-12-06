import groteskUrl from '@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff2?inline';
import type { ShotMode } from './scene/camera';

/** The mark: the lensed ring over the shadow, and the near side of the disk crossing in front. */
export const MARK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linecap="round">' +
  '<circle cx="16" cy="14.5" r="8" fill="#050506" stroke-width="2"/>' +
  '<path d="M2.5 17A13.5 4.2 0 0 0 29.5 17" stroke-width="2"/></svg>';

const SHOTS: ShotMode[] = ['tour', 'arc', 'limb'];

/**
 * Title bar, top-left: the mark and wordmark, then one tab per camera framing.
 * It wears the same glass as the other panels and hides together with them.
 */
export class Brand {
  private readonly tabs = new Map<ShotMode, HTMLButtonElement>();
  private current: ShotMode | null = null;
  private shown = true;

  constructor(
    private readonly host: HTMLElement,
    pick: (shot: ShotMode) => void,
  ) {
    // The wordmark's face travels inside the page: wallpaper hosts run offline.
    const face = new FontFace('Space Grotesk', `url(${groteskUrl}) format('woff2')`, { weight: '500' });
    document.fonts.add(face);
    void face.load().catch(() => undefined); // the fallback stack is close enough

    const logo = document.createElement('div');
    logo.className = 'logo';
    logo.innerHTML = `${MARK_SVG}<span class="word">space<b>live</b></span>`;
    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'Camera framing');
    for (const shot of SHOTS) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.textContent = shot;
      tab.addEventListener('click', () => {
        pick(shot);
        tab.blur(); // keep 1 / 2 / 0 / H working after a click
      });
      this.tabs.set(shot, tab);
      nav.append(tab);
    }
    host.append(logo, nav);
    host.hidden = false;

    if (!import.meta.env.DEV) {
      // On a wallpaper the bar and the observer card show only for a few seconds after the pointer moves.
      let timer = 0;
      const wake = (): void => {
        document.body.classList.remove('idle');
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          if (document.querySelector('#brand:hover, #probe:hover')) return wake();
          document.body.classList.add('idle');
        }, 3500);
      };
      window.addEventListener('pointermove', wake);
      window.addEventListener('pointerdown', wake);
      wake();
    }
  }

  setVisible(visible: boolean): void {
    if (visible === this.shown) return;
    this.shown = visible;
    this.host.hidden = !visible;
  }

  /** Marks the tab of the framing in use; cheap enough to call every frame. */
  sync(shot: ShotMode): void {
    if (shot === this.current) return;
    this.current = shot;
    for (const [name, tab] of this.tabs) tab.setAttribute('aria-pressed', String(name === shot));
  }
}
