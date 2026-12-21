// Le panneau du labo, isolé des styles du site dans un shadow DOM.
import css from './panel.css?raw';
import html from './panel.html?raw';

export const hote = document.createElement('div');
hote.id = 'typo-labo';
hote.setAttribute('data-lenis-prevent', '');
hote.style.cssText = 'all:initial;position:fixed;z-index:2147483000;right:8px;bottom:8px;';

export const racine = hote.attachShadow({ mode: 'open' });
racine.innerHTML = `<style>${css}</style>${html}`;

/** Un élément du panneau, par son id (voir panel.html). */
export const champ = <T extends HTMLElement = HTMLElement>(id: string) =>
  racine.getElementById(id) as T;

export const boutonsDeSource = [...racine.querySelectorAll<HTMLElement>('#sources button')];

export const dire = (message: string) => {
  champ('msg').textContent = message;
};
