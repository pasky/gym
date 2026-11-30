'use strict';
// Playful comparisons for the visit recap. Pure: numbers in, strings (HTML-safe, no user data) out.
// Weights/heights are rounded popular figures; the point is delight, not a physics exam.
window.FUN = (() => {
  // seeded RNG so a visit's recap stays the same when you come back to it (🎲 rerolls)
  const hash = s => { let x = 2166136261; for (const c of String(s)) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return x >>> 0; };
  const rng = seed => { let a = hash(seed); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const shuffle = (r, arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const count = n => {
    if (n >= 1e12) return `${+(n / 1e12).toPrecision(3)} trillion`;
    if (n >= 1e9) return `${+(n / 1e9).toPrecision(3)} billion`;
    if (n >= 1e6) return `${+(n / 1e6).toPrecision(3)} million`;
    if (n >= 100) return Math.round(n).toLocaleString('en');
    if (n >= 10) return String(Math.round(n));
    return String(+n.toFixed(1));
  };
  const kg = n => n >= 1e6 ? `${+(n / 1e6).toPrecision(3)} kt` : n >= 1e4 ? `${+(n / 1000).toPrecision(3)} t` : `${Math.round(n).toLocaleString('en')} kg`;
  const meters = m => m >= 1e4 ? `${+(m / 1000).toPrecision(3)} km` : m >= 1000 ? `${+(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`;
  const span = s => s >= 86400 ? `${+(s / 86400).toFixed(1)} days` : s >= 3600 ? `${+(s / 3600).toFixed(1)} h` : s >= 60 ? `${Math.round(s / 60)} min` : `${Math.round(s)} s`;

  // [emoji, singular, plural, kg]
  const BIG = [
    ['🐘', 'African elephant', 'African elephants', 6000], ['🦛', 'hippo', 'hippos', 1500], ['🦏', 'white rhino', 'white rhinos', 2300],
    ['🦒', 'giraffe', 'giraffes', 1200], ['🐻‍❄️', 'polar bear', 'polar bears', 450], ['🦍', 'silverback gorilla', 'silverback gorillas', 160],
    ['🐄', 'dairy cow', 'dairy cows', 700], ['🦬', 'bison', 'bison', 900], ['🦈', 'great white shark', 'great white sharks', 1100],
    ['🐋', 'humpback whale', 'humpback whales', 30000], ['🦖', 'T. rex', 'T. rexes', 8000], ['🦣', 'woolly mammoth', 'woolly mammoths', 6000],
    ['🐊', 'saltwater crocodile', 'saltwater crocodiles', 500], ['🦭', 'walrus', 'walruses', 1200], ['🐼', 'giant panda', 'giant pandas', 100],
    ['🦫', 'capybara', 'capybaras', 50], ['🐧', 'emperor penguin', 'emperor penguins', 30], ['🐕', 'golden retriever', 'golden retrievers', 30],
    ['🎹', 'concert grand piano', 'concert grand pianos', 480], ['🚗', 'Škoda Octavia', 'Škoda Octavias', 1350], ['🏎️', '2026 Formula 1 car', '2026 Formula 1 cars', 768],
    ['🛻', 'Tesla Cybertruck', 'Tesla Cybertrucks', 3100], ['🚋', 'Prague T3 tram', 'Prague T3 trams', 16000], ['🚌', 'London double-decker', 'London double-deckers', 12000],
    ['🗿', "Michelangelo's David", "Michelangelo's Davids", 5560], ['🪨', 'Rosetta Stone', 'Rosetta Stones', 760], ['🔔', 'Big Ben (just the bell)', 'Big Ben bells', 13700],
    ['🍺', '50 L keg of Pilsner', '50 L kegs of Pilsner', 63], ['🧀', 'wheel of Parmigiano', 'wheels of Parmigiano', 40], ['🤼', 'sumo wrestler', 'sumo wrestlers', 150],
    ['📦', 'empty shipping container', 'empty shipping containers', 2300], ['🌕', "pile of all the Moon rock Apollo brought back", "piles of all the Apollo Moon rock", 382],
    // tech
    ['🖥️', 'ENIAC', 'ENIACs', 27000], ['🧮', 'Cray-1 supercomputer', 'Cray-1 supercomputers', 5500], ['💽', 'IBM 350 RAMAC (a whole 3.75 MB disk)', 'IBM 350 RAMAC disks (3.75 MB each)', 1000],
    ['🗄️', 'fully loaded 42U server rack', 'fully loaded 42U server racks', 900], ['🤖', 'NVIDIA DGX H100', 'NVIDIA DGX H100s', 130],
    ['🌑', 'Apollo Guidance Computer', 'Apollo Guidance Computers', 32], ['🛸', 'Voyager 1 probe', 'Voyager 1 probes', 825], ['🔴', 'Perseverance Mars rover', 'Perseverance Mars rovers', 1025],
    ['📡', 'Sputnik 1', 'Sputnik 1s', 84], ['🔭', 'Hubble Space Telescope', 'Hubble Space Telescopes', 11100],
  ];
  // small things: counts get absurd fast
  const TINY = [
    ['🐻', 'gummy bears', 0.0023], ['🍚', 'grains of rice', 0.000025], ['🧱', 'LEGO 2×4 bricks', 0.0023], ['🎾', 'tennis balls', 0.058],
    ['🍌', 'bananas', 0.12], ['🥐', 'croissants', 0.06], ['📎', 'paperclips', 0.001], ['🪙', '1 Kč coins', 0.0036], ['🍺', 'half-litres of Pilsner', 0.52],
    ['🍓', 'Raspberry Pi 4s', 0.046], ['💾', '3.5" floppy disks', 0.02], ['📱', 'iPhones', 0.17], ['💻', 'MacBook Airs', 1.24],
    ['⌨️', 'IBM Model M keyboards', 2.2], ['🐈', 'house cats', 4.5], ['🦥', 'sloths', 5], ['🥚', 'eggs', 0.06], ['🧠', 'human brains', 1.4],
  ];
  // lifetime tonnage milestones (sorted)
  const LADDER = [
    ['🐼', 'a giant panda', 100], ['🤖', 'an NVIDIA DGX H100', 130], ['🌕', 'all the Moon rock Apollo brought back', 382], ['🎹', 'a concert grand piano', 480],
    ['🪨', 'the Rosetta Stone', 760], ['🛸', 'Voyager 1', 825], ['💽', 'an IBM 350 RAMAC disk', 1000], ['🚗', 'a Škoda Octavia', 1350], ['🦏', 'a white rhino', 2300],
    ['🛻', 'a Tesla Cybertruck', 3100], ['🧮', 'a Cray-1 supercomputer', 5500], ['🗿', "Michelangelo's David", 5560], ['🐘', 'an African elephant', 6000],
    ['🦖', 'a T. rex', 8000], ['🔭', 'the Hubble Space Telescope', 11100], ['🔔', 'the Big Ben bell', 13700], ['🚋', 'a Prague T3 tram', 16000],
    ['🖥️', 'ENIAC', 27000], ['🐋', 'a humpback whale', 30000], ['✈️', 'an (empty) Boeing 737', 41000], ['🚀', 'a Space Shuttle orbiter', 78000],
    ['🐳', 'a blue whale', 150000], ['🗽', 'the Statue of Liberty', 204000], ['🛰️', 'the International Space Station', 420000],
    ['🚢', 'a fully loaded Airbus A380', 575000], ['🗼', "the Eiffel Tower's ironwork", 7300000],
  ];
  // heights in metres (sorted), for vertical travel
  const HEIGHTS = [
    ['🗼', 'Petřín Lookout Tower', 63.5], ['🕰️', 'Elizabeth Tower (Big Ben)', 96], ['🗽', 'the Statue of Liberty (with pedestal)', 93], ['📡', 'Žižkov TV Tower', 216],
    ['🗼', 'the Eiffel Tower', 330], ['🏙️', 'the Empire State Building', 443], ['🏙️', 'the Burj Khalifa', 828], ['⛰️', 'Sněžka', 1603],
    ['🏔️', 'Mont Blanc', 4806], ['🏔️', 'Kilimanjaro', 5895], ['🏔️', 'Mount Everest', 8849], ['✈️', 'airliner cruising altitude', 11000],
    ['🎈', 'the highest weather balloons', 40000], ['🌌', 'the Kármán line (space!)', 100000], ['🛰️', 'the ISS orbit', 408000],
    ['🛰️', 'GPS satellites', 20200000], ['🌕', 'the Moon', 384400000],
  ].sort((a, b) => a[2] - b[2]);

  const HYPE = [
    'LGTM 💪', 'Gains committed. ✅', 'Ship it. 🚢', 'Merged into main(s).', 'Build passed: 0 errors, 0 warnings.', 'sudo make me stronger ✔︎',
    'Deployed to production: you.', 'Absolute unit.', 'Beast mode: enabled.', '200 OK 💪', 'Achievement unlocked.', 'Compiled with -O3.',
    'Garbage collected: excuses. 🗑️', 'rm -rf ./weakness', 'Overclocked & stable. 🔥', 'Legendary.', 'Cache warmed. Muscles hot.',
    'git push --force (gently).', 'Tests green. Muscles red.', 'Uptime: improving.', 'Patch notes: +strength.', 'Hotfix applied to body.',
    'Benchmark beaten.', 'Kernel upgraded: muscle 2.0', 'You > yesterday.', 'Mic drop. 🎤', 'Chef\'s kiss. 🤌',
  ];

  // today's total weight lifted vs one big thing
  function hero(r, k) {
    if (k <= 0) return null;
    const ok = BIG.filter(t => k / t[3] >= 1.2 && k / t[3] <= 60);
    if (!ok.length) {
      const t = BIG.filter(t => t[3] > k).sort((a, b) => a[3] - b[3])[0];
      return t ? `${Math.round(100 * k / t[3])}% of ${a(t[1])} ${t[0]}. The rest next time.` : `More than ${a(BIG[0][1])}… or anything, really.`;
    }
    const t = pick(r, ok), n = count(k / t[3]);
    return pick(r, [
      `That's ${n} ${t[2]} ${t[0]}.`,
      `≈ ${n} ${t[2]} ${t[0]}. Casually.`,
      `Like moving ${n} ${t[2]} ${t[0]}, one rep at a time.`,
      `${n} ${t[2]} ${t[0]}. Your move, gravity.`,
      `Equivalent to ${n} ${t[2]} ${t[0]} (in small instalments).`,
    ]);
  }
  const a = s => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s;

  // assorted nerdy one-liners; each returns a string or null when it would be boring
  function facts(r, x) {
    const E = x.kg * x.repM * 9.81;   // lifting work in joules (weight × vertical travel × g)
    const tallest = m => HEIGHTS.filter(hh => hh[2] <= m).at(-1);
    const out = [
      () => { const t = pick(r, TINY); return x.kg > 0 && `…or ${count(x.kg / t[2])} ${t[1]} ${t[0]}.`; },
      () => { const t = pick(r, TINY); return x.kg > 0 && `In ${t[1]} ${t[0]}: ${count(x.kg / t[2])}. Imagine the receipt.`; },
      () => E > 0 && `🍌 Your lifting work (≈ ${count(E / 1000)} kJ) could launch a banana ${meters(E / (0.12 * 9.81))} straight up.`,
      () => { const hgt = E / (4.5 * 9.81), t = tallest(hgt); return t && `🐈 …or hoist a cat ${meters(hgt)} up — past ${t[1]} ${t[0]}.`; },
      () => E > 0 && `🤖 That's the energy of ≈ ${count(E / 1224)} ChatGPT prompts (at 0.34 Wh each). Your reps were more useful.`,
      () => E > 0 && `🔍 ≈ ${count(E / 1080)} Google searches' worth of energy (Google's own 2009 figure, 0.3 Wh).`,
      () => E > 0 && `🍓 Enough to run a Raspberry Pi 4 for ${span(E / 3)}.`,
      () => E > 0 && `🔥 Or an H100 at full 700 W for ${span(E / 700)}. Training GPT-5 on you: not yet viable.`,
      () => E > 0 && `🧊 At the Landauer limit, that energy could erase ${count(E / (1.380649e-23 * 300 * Math.LN2) / 8 / 1e24)} yottabytes. Physics is wild.`,
      () => E > 0 && `⚛️ E = mc²: your lifting work weighs ${count(E / 9e16 * 1e15)} picograms ≈ ${count(E / 9e16 * 1e15)} E. coli bacteria.`,
      () => E > 0 && `🌑 Would run the Apollo Guidance Computer (70 W) for ${span(E / 70)}: ${Math.round(100 * E / 70 / 755)}% of Apollo 11's powered descent to the Moon.`,
      () => E > 0 && `🧮 A Cray-1 (115 kW) would burn through it in ${count(E / 115)} ms. You did it with sandwiches.`,
      () => E > 0 && `💡 Would keep a 9 W LED bulb lit for ${span(E / 9)}.`,
      () => { const t = tallest(x.vm); return t && `📏 The weights travelled ≈ ${meters(x.vm)} up, ${count(x.vm / t[2])}× ${t[1]} ${t[0]}.`; },
      () => x.vm > 0 && `💨 A photon covers your ${meters(x.vm)} of lifting in ${count(x.vm / 0.2998)} ns. You took ${x.min} min. Both valid.`,
      () => x.min > 0 && `🍅 ${x.min} min = ${count(x.min / 25)} pomodoros of pure iron.`,
      () => x.reps > 0 && `🧑‍💻 An LLM at 50 tokens/s would have emitted ${count(x.min * 60 * 50)} tokens meanwhile. You emitted ${x.reps} reps. Fewer tokens, more gains.`,
      () => x.reps > 0 && `⌨️ ${x.reps} reps ≈ ${x.reps} keystrokes of a 10-finger typist — but each one weighed ${count(x.kg / Math.max(1, x.loadedReps))} kg.`,
      () => x.holdS > 0 && `🧘 ${x.holdS} s of holds: that's ${count(x.holdS * 60)} frames at 60 fps, every one of them held.`,
    ].map(f => f()).filter(Boolean);
    return shuffle(r, out);
  }

  function ladder(before, after) {
    const reached = LADDER.filter(t => t[2] <= after), next = LADDER.find(t => t[2] > after);
    const top = reached.at(-1), crossed = reached.filter(t => t[2] > before);
    return { top, next, crossed: crossed.at(-1), pct: next ? 100 * (after - (top?.[2] || 0)) / (next[2] - (top?.[2] || 0)) : 100,
      times: top ? after / top[2] : 0 };
  }
  function climb(before, after) {
    const reached = HEIGHTS.filter(t => t[2] <= after), next = HEIGHTS.find(t => t[2] > after);
    const top = reached.at(-1);
    return { top, next, crossed: reached.filter(t => t[2] > before).at(-1), pct: next ? 100 * (after - (top?.[2] || 0)) / (next[2] - (top?.[2] || 0)) : 100 };
  }
  const commit = seed => hash(seed).toString(16).padStart(8, '0').slice(0, 7);

  return { rng, pick, hype: r => pick(r, HYPE), hero, facts, ladder, climb, commit, count, kg, meters };
})();
