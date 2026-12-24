/* PiP in print. Use Sudak's actual order, including extra days and reading cards.
   Never scrape the visible lines of a shortened note or a checking exercise. */
(() => {
  'use strict';

  function selected() {
    const cards = new Map();
    for (const node of document.querySelectorAll('#allBox #sudakSortList > [data-v9-code]')) {
      const code = node.dataset.v9Code;
      if (code && !cards.has(code)) cards.set(code, node);
    }
    return cards;
  }

  // Manually installed lessons may still be in IndexedDB on first launch.
  async function prepare() {
    const profile = CURP;
    const pending = new Set();
    for (const code of Array.from(selected().keys()).flatMap(StudyReviews.sources)) {
      const pid = PKG_CODE[code];
      if (pid && !PKG_MEM[pid]) pending.add(pid);
    }
    await Promise.all(Array.from(pending, id => new Promise(resolve => pkgFiles(id, resolve))));
    if (CURP !== profile) throw new Error('Profile changed during PDF export.');
  }

  function wordCard(item, entry, source) {
    let term = entry.target.trim();
    const details = [];
    const add = text => {
      const line = typeof text === 'string' ? text.trim() : '';
      if (line && line !== term && !details.includes(line)) details.push(line);
    };
    // Keep compound names intact unless the course supplies the surname separately.
    if (item.sec === 'phil-people') {
      const aliases = entry.alt || [];
      const surname = aliases.find(name => term.endsWith(' ' + name));
      if (surname) {
        term = surname;
        add(entry.target);
      } else {
        add(aliases.find(name => name.includes(' ')));
      }
    }
    add(entry.ba || source?.ba);
    add(entry.translation);
    if (entry.etymology) {
      if (!details.length) add(v10Text(source?.clar));
      add(entry.etymology);
    } else {
      // Some early language lessons have an explanation in place of an origin.
      const explanation = v10Text(source?.explHtml);
      if (explanation) add(explanation);
      else if (!details.length) add(v10Text(source?.defHtml || source?.clar || source?.short));
      else if (item.sec === 'map' && source?.terms) add(v10Text(source.clar));
    }
    return {term, details};
  }

  function collect() {
    const cards = [];
    for (const [code, node] of selected()) {
      const item = v7Item(code);
      if (!item) continue;
      const subject = node.querySelector('.v11-section-name')?.textContent.trim() ||
        StudyMenu.title(item.secTitle) || 'Sudak';
      const entries = v10Entries(code).filter(entry => entry.target.trim());
      if (!entries.length) {
        const excerpt = node.querySelector('.s19-reading-text')?.textContent.trim() || item.desc;
        const term = item.title || code;
        cards.push({term, details: excerpt && excerpt !== term ? [excerpt] : [], subject, code});
        continue;
      }
      const originals = new Map();
      for (const source of StudyReviews.sources(code)) {
        const raw = PKG_MEM[PKG_CODE[source]]?.[source] || EMBED[source]?.textContent;
        originals.set(source,v10CFG(raw)?.words);
      }
      for (const entry of entries) {
        const id = entry.sourceId || entry.id;
        const word = originals.get(entry.sourceCode || code)?.[Number(id.slice(id.lastIndexOf(':') + 1))];
        const source = word?.target === entry.target ? word : null;
        cards.push({...wordCard(item, entry, source), subject, code});
      }
    }
    return cards;
  }

  window.SudakPDFCards = Object.freeze({prepare, collect});
})();
