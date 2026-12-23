export default {
  id: 'solitaire', title: 'Solitaire', icon: 'solitaire', css: false, size: [660, 480], minSize: [420, 340], single: true,
  mount(root, ctx) {
    const SUITS = ['♠', '♥', '♦', '♣'], RED = new Set(['♥', '♦']);
    const VALS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    root.style.cssText = 'display:flex;flex-direction:column;height:100%;background:#116e3a;color:#fff;padding:10px;gap:8px;overflow:auto';
    root.innerHTML = `<div style="display:flex;gap:8px;align-items:center"><button class="xp-btn xp-btn-primary" id="sl-new" type="button">Deal</button><span id="sl-st" style="font-size:11.5px">Click deck to draw · Click card to select &amp; move</span></div><div style="display:flex;gap:8px;align-items:center" id="sl-top"></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;flex:1" id="sl-tab"></div>`;
    let stock, waste, found, tab, sel = null;
    const mkCard = (c, onClick, isSel = false) => {
      const b = document.createElement('button'); b.type = 'button';
      if (!c) { b.style.cssText = 'width:68px;height:88px;border:2px dashed rgba(255,255,255,0.4);border-radius:6px;background:rgba(0,0,0,0.12);cursor:pointer;color:#e2e8f0;font-size:18px'; b.textContent = ''; b.onclick = onClick; return b; }
      if (!c.up) { b.style.cssText = 'width:68px;height:88px;border:2px solid #fff;border-radius:6px;background:repeating-linear-gradient(45deg,#1d4ed8,#1d4ed8 6px,#2563eb 6px,#2563eb 12px);cursor:pointer'; return b; }
      b.style.cssText = `width:68px;height:88px;border:2px solid ${isSel ? '#facc15' : '#cbd5e1'};border-radius:6px;background:#fff;color:${RED.has(c.s) ? '#dc2626' : '#111827'};font:bold 14px Tahoma,sans-serif;cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;padding:5px;text-align:left;box-shadow:0 2px 4px rgba(0,0,0,0.3)`;
      b.innerHTML = `<span>${VALS[c.v]}${c.s}</span><span style="align-self:flex-end;font-size:20px">${c.s}</span>`;
      b.onclick = onClick; return b;
    };
    const isRed = (c) => RED.has(c.s);
    function deal() {
      const deck = []; for (const s of SUITS) for (let v = 0; v < 13; v++) deck.push({ s, v, up: false });
      for (let i = deck.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [deck[i], deck[j]] = [deck[j], deck[i]]; }
      tab = Array.from({ length: 7 }, (_, i) => { const p = deck.splice(0, i + 1); p[p.length - 1].up = true; return p; });
      stock = deck; waste = []; found = [[], [], [], []]; sel = null; render();
    }
    function tryAutoFound(card, removeFn) {
      for (let i = 0; i < 4; i++) {
        const f = found[i];
        if ((!f.length && card.v === 0) || (f.length && f[f.length - 1].s === card.s && f[f.length - 1].v + 1 === card.v)) {
          removeFn(); f.push(card); ctx.sound('ding'); return true;
        }
      }
      return false;
    }
    function render() {
      const top = root.querySelector('#sl-top'), tb = root.querySelector('#sl-tab');
      top.textContent = ''; tb.textContent = '';
      const dk = mkCard(stock.length ? { up: false } : null, () => {
        if (stock.length) { const c = stock.pop(); c.up = true; waste.push(c); }
        else { while (waste.length) { const c = waste.pop(); c.up = false; stock.push(c); } }
        sel = null; ctx.sound('click'); render();
      });
      if (!stock.length) dk.textContent = '↻';
      top.append(dk);
      const wTop = waste[waste.length - 1];
      top.append(mkCard(wTop, () => {
        if (!wTop) return;
        if (sel?.src === 'waste') { if (!tryAutoFound(wTop, () => waste.pop())) sel = null; }
        else sel = { src: 'waste', cards: [wTop] };
        render();
      }, sel?.src === 'waste'));
      const sp = document.createElement('div'); sp.style.flex = '1'; top.append(sp);
      found.forEach((f, fi) => {
        const fc = f[f.length - 1];
        const b = mkCard(fc, () => {
          if (!sel || sel.cards.length !== 1) return;
          const c = sel.cards[0];
          if ((!f.length && c.v === 0) || (f.length && fc.s === c.s && fc.v + 1 === c.v)) {
            if (sel.src === 'waste') waste.pop(); else { tab[sel.src].pop(); const p = tab[sel.src]; if (p.length) p[p.length - 1].up = true; }
            f.push(c); sel = null; ctx.sound('ding'); render();
          }
        });
        if (!fc) b.textContent = SUITS[fi];
        top.append(b);
      });
      tab.forEach((pile, pi) => {
        const col = document.createElement('div'); col.style.cssText = 'position:relative;min-height:180px';
        if (!pile.length) {
          col.append(mkCard(null, () => {
            if (!sel || sel.cards[0].v !== 12) return;
            if (sel.src === 'waste') waste.pop(); else { tab[sel.src].splice(sel.idx); const p = tab[sel.src]; if (p.length) p[p.length - 1].up = true; }
            pile.push(...sel.cards); sel = null; render();
          }));
        }
        pile.forEach((c, ci) => {
          const el = mkCard(c, () => {
            if (!c.up) return;
            if (sel && sel.src !== pi) {
              const mv = sel.cards[0];
              if (mv.v === c.v - 1 && isRed(mv) !== isRed(c) && ci === pile.length - 1) {
                if (sel.src === 'waste') waste.pop(); else { tab[sel.src].splice(sel.idx); const p = tab[sel.src]; if (p.length) p[p.length - 1].up = true; }
                pile.push(...sel.cards); sel = null; ctx.sound('click'); return render();
              }
            }
            if (sel?.src === pi && sel.idx === ci && ci === pile.length - 1) {
              if (tryAutoFound(c, () => { pile.pop(); if (pile.length) pile[pile.length - 1].up = true; })) { sel = null; return render(); }
            }
            sel = { src: pi, idx: ci, cards: pile.slice(ci) }; render();
          }, sel?.src === pi && ci >= sel.idx);
          el.style.position = 'absolute'; el.style.top = (ci * 22) + 'px'; el.style.left = '0';
          col.append(el);
        });
        tb.append(col);
      });
      const total = found.reduce((a, f) => a + f.length, 0);
      ctx.setStatus(total === 52 ? 'YOU WIN!' : `Foundations: ${total}/52`);
    }
    root.querySelector('#sl-new').addEventListener('click', deal);
    deal();
  },
};
