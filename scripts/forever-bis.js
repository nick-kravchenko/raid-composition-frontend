/*
 * Builds public/bis/forever/*.json from Wowhead's WoW Forever class guides.
 *
 * Wowhead turns scripted requests away, so this runs in a browser: open any page on
 * https://www.wowhead.com/forever, paste this file into the developer console and wait for
 * "copied". The clipboard then holds { "<spec file>": BisEntry[] }; write each list out with
 *   wl-paste | node scripts/write-bis.mjs forever
 *
 * Each guide's "Talents & Builds" page links its best-in-slot page. That page has one table per
 * slot, headed "Best in Slot <slot> for <spec>", whose rows are ranked BiS, Great, Good, Option.
 * Summary tables, phase overviews and the crafted lists without a Rank column are skipped.
 */
(async () => {
  const GUIDES = {
    'druid/balance/talent-builds-pve-dps': 'druid-balance',
    'druid/feral/talent-builds-pve-dps': 'druid-cat',
    'druid/feral/talent-builds-pve-tank': 'druid-bear',
    'druid/restoration/talent-builds-pve-healer': 'druid-restoration',
    'hunter/beast-mastery/talent-builds-pve-dps': 'hunter-bm',
    'hunter/marksmanship/talent-builds-pve-dps': 'hunter-mm',
    'hunter/survival/talent-builds-pve-dps': 'hunter-survival',
    'mage/arcane/talent-builds-pve-dps': 'mage-arcane',
    'mage/fire/talent-builds-pve-dps': 'mage-fire',
    'mage/frost/talent-builds-pve-dps': 'mage-frost',
    'paladin/protection/talent-builds-pve-tank': 'paladin-protection',
    'paladin/holy/talent-builds-pve-healer': 'paladin-holy',
    'paladin/retribution/talent-builds-pve-dps': 'paladin-retribution',
    'priest/shadow/talent-builds-pve-dps': 'priest-shadow',
    'priest/holy/talent-builds-pve-healer': 'priest-holy',
    'priest/discipline/talent-builds-pve-healer': 'priest-discipline',
    'rogue/assassination/talent-builds-pve-dps': 'rogue-assassination',
    'rogue/combat/talent-builds-pve-dps': 'rogue-combat',
    'rogue/subtlety/talent-builds-pve-dps': 'rogue-subtlety',
    'shaman/elemental/talent-builds-pve-dps': 'shaman-elemental',
    'shaman/enhancement/talent-builds-pve-dps': 'shaman-enhancement',
    'shaman/restoration/talent-builds-pve-healer': 'shaman-restoration',
    'warlock/affliction/talent-builds-pve-dps': 'warlock-affliction',
    'warlock/demonology/talent-builds-pve-dps': 'warlock-demonology',
    'warlock/destruction/overview-pve-dps': 'warlock-destruction',
    'warrior/arms/talent-builds-pve-dps': 'warrior-arms',
    'warrior/fury/talent-builds-pve-dps': 'warrior-fury',
    'warrior/protection/talent-builds-pve-tank': 'warrior-protection',
  };
  // Table heading, after "Best in Slot", to the sheet's slots; a pair takes the first two rows.
  const SLOTS = [
    [/^Head\b/, ['head']],
    [/^Shoulder/, ['shoulders']],
    [/^Back/, ['back']],
    [/^Chest/, ['chest']],
    [/^Wrist/, ['wrists']],
    [/^Hand/, ['hands']],
    [/^Waist/, ['waist']],
    [/^Leg/, ['legs']],
    [/^Feet/, ['feet']],
    [/^Neck/, ['neck']],
    [/^Rings?\b|^Ring Jewelry/, ['ring1', 'ring2']],
    [/^Trinkets?/, ['trinket1', 'trinket2']],
    [/^Two-Handed/, ['mainhand2h']],
    [/^(One-Handed|Main-Hand|Non-Dagger Main-Hand|Weapons)/, ['mainhand']],
    [/^(Offhands|Off-Hands|Shields)/, ['offhand']],
    [/^(Ranged Weapons?|Wands)/, ['ranged']],
    [/^(Idols|Librams|Totems)/, ['relic']],
  ];
  const page = async (url) =>
    new DOMParser().parseFromString(await (await fetch(url)).text(), 'text/html');

  const lists = {};
  for (const [guide, file] of Object.entries(GUIDES)) {
    const [cls, spec] = guide.split('/');
    const raw = await (await fetch(`/forever/guide/classes/${guide}`)).text();
    const links = [
      ...new Set(
        (
          raw.match(
            /\\?\/forever\\?\/guide\\?\/classes\\?\/[a-z-]+\\?\/[a-z-]+\\?\/bis-gear[a-z-]*/g,
          ) ?? []
        ).map((url) => url.replace(/\\/g, '')),
      ),
    ].filter((url) => url.includes(`/${cls}/${spec}/`));
    const tank = guide.endsWith('-tank');
    const url = links.find((u) => (tank ? u.endsWith('-tank') : !u.endsWith('-tank'))) ?? links[0];
    if (!url) continue;

    const doc = await page(url);
    const headings = [...doc.querySelectorAll('h2,h3,h4')];
    const entries = [];
    const taken = new Set();
    for (const table of doc.querySelectorAll('table')) {
      if (!/^\s*Rank/.test(table.rows[0]?.textContent ?? '')) continue;
      const heading = headings
        .filter((h) => h.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING)
        .pop();
      const title = (heading?.textContent ?? '').trim().replace(/^Best in (Slot )?/i, '');
      const slots = SLOTS.find(([pattern]) => pattern.test(title))?.[1];
      if (!slots || slots.some((slot) => taken.has(slot))) continue;
      const rows = [...table.rows]
        .slice(1)
        .map((row) => {
          const link = row.querySelector('a[href*="item="]');
          const id = Number(link?.getAttribute('href').match(/item=(\d+)/)?.[1]);
          return id
            ? {
                id,
                name: link.textContent.trim(),
                source: (row.cells[2]?.textContent ?? '').trim().replace(/\s+/g, ' '),
              }
            : null;
        })
        .filter(Boolean);
      if (rows.length === 0) continue;
      slots.forEach((slot) => taken.add(slot));
      const alts = rows.slice(slots.length).map(({ id, name }) => ({ id, name, source: '' }));
      slots.forEach((slot, i) => {
        if (rows[i]) entries.push({ slot, item: rows[i], ...(alts.length ? { alts } : {}) });
      });
    }
    if (entries.length > 0) lists[file] = entries;
  }
  await navigator.clipboard.writeText(JSON.stringify(lists));
  console.log('copied', Object.keys(lists).length, 'lists');
  return Object.keys(lists).length;
})();
