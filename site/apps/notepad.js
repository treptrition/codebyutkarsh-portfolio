const KEY = 'ux.notepad.v1';
const DEFAULT_TXT = `Welcome to Utkarsh XP — Notepad
================================
Thanks for stepping into my dusk bedroom setup!

Quick highlights:
- B.Tech CSE @ JUIT Solan, Himachal Pradesh
- Smart India Hackathon 2026 — 1st Place (Internal Mid-Eval)
- IIT Delhi Tech Fest '25 — Future Tech Showcase Qualifier
- Photography & Editing: @pixel_boon

Try typing in the Start -> Run box:
  sunset   night   day   mines   pinball   hire

Feel free to write notes here — saved in your browser!`;

export default {
  id: 'notepad',
  title: 'Notepad — README.txt',
  icon: 'notepad',
  size: [560, 420],
  minSize: [300, 220],
  single: true,
  mount(root, ctx) {
    let saved = DEFAULT_TXT;
    try { saved = localStorage.getItem(KEY) ?? DEFAULT_TXT; } catch (_) {}
    root.innerHTML = `
      <div class="xp-menubar"><span>File</span><span>Edit</span><span>Format</span><span>Help</span></div>
      <div class="xp-toolbar">
        <button class="xp-btn" id="np-save" type="button">Save</button>
        <button class="xp-btn" id="np-dl" type="button">Download .txt</button>
        <button class="xp-btn" id="np-rst" type="button">Reset</button>
      </div>
      <textarea class="np-area" spellcheck="false"></textarea>
    `;
    const ta = root.querySelector('.np-area');
    ta.value = saved;
    const save = () => { try { localStorage.setItem(KEY, ta.value); } catch (_) {} ctx.setStatus(`Saved · ${ta.value.length} chars`); };
    ta.addEventListener('input', () => ctx.setStatus(`${ta.value.length} chars (unsaved)`));
    root.querySelector('#np-save').addEventListener('click', () => { save(); ctx.toast('Saved to localStorage!'); });
    root.querySelector('#np-dl').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([ta.value], { type: 'text/plain' }));
      a.download = 'utkarsh-notes.txt'; a.click();
    });
    root.querySelector('#np-rst').addEventListener('click', () => { ta.value = DEFAULT_TXT; save(); });
    ctx.setStatus(`${ta.value.length} chars`);
  },
};
