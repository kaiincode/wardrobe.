import { catalog, fitsOccasion } from './catalog.js';

const occasions = ['Work', 'Weekend'];
const byKey = new Map(catalog.map(item => [item.key, item]));
const coreSlots = ['top', 'bottom', 'shoes'];
const slots = [...coreSlots, 'socks', 'outer'];
export const historyLimit = 32;

export function preferences(input) {
  if (!input || !occasions.includes(input.occasion)) return null;
  const recent = Array.isArray(input.recent) ? input.recent.slice(0, historyLimit)
    .filter(outfit => outfit && typeof outfit === 'object')
    .map(outfit => Object.fromEntries(slots.map(slot => [
      slot, byKey.get(outfit[slot])?.slot === slot ? outfit[slot] : null,
    ]))) : [];
  const unavailable = new Set(Array.isArray(input.unavailable)
    ? input.unavailable.slice(0, catalog.length).filter(key => byKey.has(key))
    : []);
  const keep = Object.fromEntries(slots.flatMap(slot => {
    const item = byKey.get(input.keep?.[slot]);
    return item?.slot === slot && !unavailable.has(item.key) && fitsOccasion(item, input.occasion)
      ? [[slot, item.key]] : [];
  }));
  return {occasion:input.occasion, recent, unavailable, keep, useAI:input.useAI === true};
}

function colorGroup(item) {
  if (/^(white|off white|beige)/i.test(item.color)) return 'light';
  if (/black|dark gray/i.test(item.color)) return 'dark';
  return 'blue';
}

function harmony(top, bottom, shoes) {
  const upper = colorGroup(top);
  const lower = colorGroup(bottom);
  const contrast = upper !== lower ? .5 : 0;
  const neutralShoes = colorGroup(shoes) === 'dark' && lower === 'dark'
    || colorGroup(shoes) === 'light' && (upper === 'light' || lower === 'light');
  const relaxedPairing = ['wide-jeans', 'barrel', 'pleat'].includes(bottom.shape)
    && ['shirt', 'linen-stand', 'linen', 'polo'].includes(top.shape);
  return contrast + Number(neutralShoes) * .2 + Number(relaxedPairing) * .2;
}

export function outfitCandidates({occasion, recent, unavailable, keep = {}}, random = Math.random) {
  const available = catalog.filter(item => !unavailable.has(item.key) && fitsOccasion(item, occasion)
    && (!keep[item.slot] || keep[item.slot] === item.key));
  const tops = available.filter(item => item.slot === 'top');
  const bottoms = available.filter(item => item.slot === 'bottom');
  const footwear = available.filter(item => item.slot === 'shoes');
  const socks = available.filter(item => item.slot === 'socks');
  const layers = available.filter(item => item.slot === 'outer');
  const last = recent[0];
  const layerDue = recent.length >= 3 && recent.slice(0, 4).every(outfit => !outfit.outer);
  const usage = new Map();
  for (const outfit of recent) {
    for (const slot of slots) {
      const key = outfit[slot];
      if (key) usage.set(key, (usage.get(key) ?? 0) + 1);
    }
  }
  const count = item => usage.get(item.key) ?? 0;
  const candidates = [];
  for (const top of tops) {
    for (const bottom of bottoms) {
      for (const shoes of footwear) {
        const isSlide = shoes.shape === 'slides';
        if (!isSlide && !socks.length) continue;

        const sock = isSlide && !keep.socks ? null : [...socks].sort((a, b) => {
          const match = item => colorGroup(item) === colorGroup(shoes) ? .55 : 0;
          return count(a) - count(b) + match(b) - match(a);
        })[0];
        const openLayer = keep.outer || layerDue && ['tee','polo','linen-stand','linen'].includes(top.shape);
        const outer = openLayer ? [...layers].sort((a, b) => count(a) - count(b))[0] : null;
        const outfit = {top:top.key, bottom:bottom.key, shoes:shoes.key, socks:sock?.key ?? null, outer:outer?.key ?? null};
        const repeat = coreSlots.filter(slot => last?.[slot] === outfit[slot]).length;
        const exact = recent.some(previous => coreSlots.every(slot => previous[slot] === outfit[slot]));
        const similarTop = last && byKey.get(last.top)?.shape === top.shape;
        const similarBottom = last && byKey.get(last.bottom)?.shape === bottom.shape;
        const score = harmony(top, bottom, shoes) + random() * 1.5
          - (count(top) * 1.25 + count(bottom) * 1.25 + count(shoes) * .75)
          - Number(similarTop) * .45 - Number(similarBottom) * .4
          + Number(Boolean(outer)) * 1.5;
        candidates.push({outfit, repeat, exact, score});
      }
    }
  }

  candidates.sort((a, b) => a.repeat - b.repeat || Number(a.exact) - Number(b.exact) || b.score - a.score);
  const best = candidates[0];
  return candidates.filter(candidate => candidate.repeat === best?.repeat && candidate.exact === best.exact)
    .slice(0, 5).map(candidate => candidate.outfit);
}

export async function aiOutfit(candidates, occasion, key, fetcher = fetch) {
  const describe = item => item ? item.name + ' / ' + item.color : null;
  const looks = candidates.map((outfit, index) => ({
    look: index + 1,
    ...Object.fromEntries(slots.map(slot => [slot, describe(byKey.get(outfit[slot]))])),
  }));
  const response = await fetcher('https://openrouter.ai/api/v1/chat/completions', {
    method:'POST',
    headers:{Authorization:'Bearer ' + key, 'Content-Type':'application/json'},
    signal:AbortSignal.timeout(5500),
    body:JSON.stringify({
      model:process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3.5-lightning:free',
      temperature:.25,
      max_tokens:48,
      reasoning:{enabled:false},
      messages:[
        {role:'system', content:'Choose one of the supplied outfits for a person with an already curated Japanese-minimal wardrobe in Saigon. Look for a purposeful color relationship, clean proportions, and a relaxed overall look. For Work this is a casual tech office: jeans, tees, sneakers, loafers and slides are welcome; no shorts. Weekend can be equally relaxed. A light open layer can be useful indoors. Respect the rotation: the shortlist already balances novelty and availability. Return only the chosen look number. Do not swap pieces or explain.'},
        {role:'user', content:JSON.stringify({occasion, looks})},
      ],
    }),
  });
  if (!response.ok) throw Object.assign(new Error('OpenRouter response'), {status:response.status});
  const result = await response.json();
  const content = result.choices?.[0]?.message?.content?.trim();
  const outfit = /^[1-5]$/.test(content) ? candidates[Number(content) - 1] : null;
  if (!outfit) throw new Error('OpenRouter returned an invalid look number.');
  return outfit;
}
