// My Resume: disabled while under development — always shows a coming-soon message.
import { h, setupRoot, iconSVG } from './projects.kit.js';

export function buildPages(host) {
  host.textContent = '';
  return [];
}

export default {
  id: 'resume',
  title: 'My Resume',
  icon: 'resume',
  size: 'auto',
  width: 420,
  dialog: true,
  resizable: false,
  noMaximize: true,
  noMinimize: true,
  single: true,
  mount(root, ctx) {
    const bag = setupRoot(root);
    const btnProjects = h('button', { class: 'xp-btn', type: 'button', text: 'View Projects' });
    const btnOk = h('button', { class: 'xp-btn default', type: 'button', text: 'OK' });
    btnProjects.addEventListener('click', () => { ctx.close(); ctx.openApp('projects'); });
    btnOk.addEventListener('click', () => ctx.close());
    root.append(
      h('div', { class: 'kz-dialog' },
        h('div', { class: 'kz-dialog-msg' },
          h('span', { class: 'kz-dialog-ico', html: iconSVG('doc', 32) }),
          h('div', {},
            h('p', {}, h('b', { text: 'Resume coming soon — currently under development.' })),
            h('p', { class: 'kz-dialog-detail', text: 'In the meantime, feel free to explore My Projects or reach out through Contact Me.' }))),
        h('div', { class: 'kz-dialog-btns' }, btnProjects, btnOk)));
    setTimeout(() => btnOk.focus({ preventScroll: true }), 60);
    return { unmount() { bag.dispose(); } };
  },
};
