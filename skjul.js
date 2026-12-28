// Skjul og vis: knapp på hver del av panelene, og én knapp som skjuler alt. Valgene huskes på maskinen.
const DELER = ['tittel', 'vaer', 'bybanen', 'tog', 'gps', 'sentre', 'vei', 'stopp', 'flytil', 'buss'];
const NØKKEL = 'levende-vestland-skjult', rot = document.documentElement;
let skjult = new Set(); try { skjult = new Set(JSON.parse(localStorage.getItem(NØKKEL)) || []); } catch (e) {}
document.head.append(Object.assign(document.createElement('style'), { textContent: `
  ${DELER.map(d => `html.skjul-${d} [data-del="${d}"]`).join(', ')} { display: none !important; }
  [data-skjul] { display: flex; align-items: center; justify-content: space-between; gap: 10px; cursor: pointer; user-select: none; }
  [data-skjul]::after { content: 'Skjul ▾'; flex: none; font-size: 11px; font-weight: 600; letter-spacing: 0; text-transform: none; padding: 3px 8px; border-radius: 7px;
    background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.22); }
  ${DELER.map(d => `html.skjul-${d} [data-skjul="${d}"]::after`).join(', ')} { content: 'Vis ▸'; background: #2d7ff9; }
  #vaer [data-skjul] { justify-content: flex-end; flex-direction: row-reverse; }
  #skjulAlt { position: fixed; z-index: 3; left: 50%; bottom: 16px; transform: translateX(-50%); padding: 8px 9px; font-size: 12px; background: rgba(12,18,32,0.85); white-space: nowrap; }
  #fane #skjulAlt { position: static; transform: none; flex: 0 0 44px; padding: 10px 0; background: rgba(255,255,255,0.1); }
  html.skjul-alt .panel:not(#info):not(#nav):not(#fane):not(#start .panel):not(#skatt) { display: none !important; }
  html.skjul-alt #fane { left: auto; } html.skjul-alt #fane button:not(#skjulAlt) { display: none; }` }));
const bruk = () => { for (const d of DELER) rot.classList.toggle('skjul-' + d, skjult.has(d)); };
bruk();
document.addEventListener('click', e => {
  const h = e.target.closest('[data-skjul]'); if (!h || e.target.closest('a, select, input')) return;
  const d = h.dataset.skjul; if (!skjult.delete(d)) skjult.add(d);
  bruk(); try { localStorage.setItem(NØKKEL, JSON.stringify([...skjult])); } catch (e) {}
});
for (const h of document.querySelectorAll('[data-skjul]')) { h.tabIndex = 0; h.setAttribute('role', 'button'); }
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('[data-skjul]')) e.target.click(); });

const fane = document.getElementById('fane'), alt = document.createElement('button'); alt.id = 'skjulAlt';
const merk = () => { const av = rot.classList.contains('skjul-alt'); alt.textContent = fane ? (av ? '👁️' : '🙈') : av ? '👁️ Vis alt' : '🙈 Skjul alt'; alt.title = av ? 'Vis alt' : 'Skjul alt'; alt.setAttribute('aria-label', alt.title); };
alt.onclick = () => { if (rot.classList.toggle('skjul-alt')) document.getElementById('info').style.display = 'none'; merk(); alt.blur(); };
merk(); (fane || document.body).append(alt);
