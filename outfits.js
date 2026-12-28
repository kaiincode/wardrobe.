import { catalog } from './catalog.js';

export const occasions = ['Smart casual', 'Everyday', 'Work', 'Weekend'];
export const climates = ['Warm', 'Mild', 'Cool'];
const homeClimate = 'Ho Chi Minh City (Saigon), Vietnam. The usual outfit is for hot, humid weather.';
const byKey = new Map(catalog.map(item => [item.key, item]));
const bySlot = slot => catalog.filter(item => item.slot === slot);
const slots = ['top', 'bottom', 'socks', 'shoes', 'outer'];
const fastModel = 'nvidia/nemotron-3.5-lightning:free';
const structuredModel = 'nvidia/nemotron-3.5-super-vl:free';
const isShorts = item => item.shape === 'shorts' || item.shape === 'denim-shorts';
const polished = settings => settings.occasion === 'Smart casual' || settings.occasion === 'Work';
const choicesFor = (slot, settings) => bySlot(slot).filter(item => slot !== 'bottom' || !polished(settings) || !isShorts(item));

function outfitSchema(settings) {
  const properties = Object.fromEntries(slots.map(slot => [
    slot, slot === 'outer'
      ? {type:['string', 'null'], enum:settings.climate === 'Warm' ? [null] : [null, ...bySlot(slot).map(item => item.key)]}
      : {type:'string', enum:choicesFor(slot, settings).map(item => item.key)},
  ]));
  return {type:'object', properties:{...properties, title:{type:'string'}, reason:{type:'string'}}, required:[...slots, 'title', 'reason'], additionalProperties:false};
}

export function preferences(input) {
  if (!input || !occasions.includes(input.occasion) || !climates.includes(input.climate)) return null;
  const note = typeof input.note === 'string' ? input.note.trim().slice(0, 250) : '';
  const recent = typeof input.recent === 'string' ? input.recent.slice(0, 120) : '';
  return { occasion:input.occasion, climate:input.climate, note, recent, useAI:input.useAI === true };
}

export function validateOutfit(value, settings) {
  if (!value || typeof value.title !== 'string' || typeof value.reason !== 'string') return null;
  if (settings.climate === 'Warm' && value.outer !== null) return null;
  const outfit = {};
  for (const slot of slots) {
    if (slot === 'outer' && value.outer === null) {
      outfit.outer = null;
      continue;
    }
    const piece = byKey.get(value[slot]);
    if (!piece || piece.slot !== slot || slot === 'bottom' && polished(settings) && isShorts(piece)) return null;
    outfit[slot] = piece.key;
  }
  outfit.title = value.title.trim().slice(0, 62);
  outfit.reason = value.reason.trim().slice(0, 300);
  return outfit.title && outfit.reason ? outfit : null;
}

const linen = item => item.shape === 'linen' || item.shape === 'linen-stand';
const workTops = bySlot('top').filter(item => item.shape !== 'tee');
const weekendTops = bySlot('top').filter(item => item.shape !== 'shirt');
const trousers = new Set(['484875-01', '484662-09', 'basic-trousers-taupe']);
export function localOutfit(settings, turn = Date.now()) {
  const smart = polished(settings);
  const weekend = settings.occasion === 'Weekend';
  const hot = settings.climate === 'Warm';
  const tops = smart ? workTops : weekend ? weekendTops : bySlot('top');
  const bottoms = choicesFor('bottom', settings);
  const choices = [];
  for (const shirt of tops) {
    const top = shirt.key;
    for (const pants of bottoms) {
      const bottom = pants.key;
      const lightBottom = ['Off White', 'Beige Brown'].includes(pants.color);
      const lightTop = ['White', 'Beige'].includes(shirt.color);
      const shoes = smart ? 'be-classy-lf54' : 'nike-af1-white';
      const socks = smart ? (lightBottom ? '457288-08' : '457288-09') : '457288-00';
      const outer = hot ? null : smart || settings.climate === 'Cool' && lightBottom
        ? '488828-68' : '487511-01';
      const score = Number(lightTop !== lightBottom) + Number(smart && trousers.has(bottom)) * 5
        + Number(weekend && !trousers.has(bottom)) + Number(hot && linen(shirt)) * 6
        + Number(hot && lightBottom) * 2 + Number(hot && isShorts(pants)) * 2;
      const signature = [top, bottom, socks, shoes, outer].join(',');
      if (signature !== settings.recent) choices.push({top, bottom, socks, shoes, outer, score});
    }
  }
  choices.sort((left, right) => right.score - left.score);
  const {top, bottom, socks, shoes, outer} = choices[turn % Math.min(choices.length, 6)];
  const shirt = byKey.get(top);
  const pants = byKey.get(bottom);
  const layer = outer ? byKey.get(outer) : null;
  const weatherNote = hot && linen(shirt) ? ' The short-sleeve linen keeps the outfit light for Saigon.'
    : layer ? ' The ' + layer.color.toLowerCase() + ' outer layer suits ' + settings.climate.toLowerCase() + ' weather.'
    : ' The lighter combination suits warm weather.';
  return {
    top, bottom, socks, shoes, outer,
    title: smart ? 'Clean lines' : outer ? 'Easy layers' : 'Light essentials',
    reason: shirt.color + ' and ' + pants.color.toLowerCase() + ' make a quiet palette. ' +
      (smart ? 'Black loafers and tonal ribbed socks sharpen the relaxed silhouette.' : 'White AF1s and white ribbed socks keep the finish simple.') + weatherNote,
  };
}

async function callOpenRouter(settings, key, fetcher, {model, structured, tokenLimit}) {
  const inventory = catalog.map(({key, name, color, slot, shape}) => ({key, name, color, slot, shape}));
  const response = await fetcher('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {Authorization:'Bearer ' + key, 'Content-Type':'application/json'},
    signal: AbortSignal.timeout(24000),
    body: JSON.stringify({
      model,
      temperature: .6,
      max_tokens: tokenLimit,
      reasoning:{enabled:false},
      ...(structured ? {response_format:{type:'json_schema', json_schema:{name:'wardrobe_outfit', strict:true, schema:outfitSchema(settings)}}} : {}),
      messages: [
        {role:'system', content:[
          'Style the supplied wardrobe in Japanese-inspired minimalist smart casual: quiet color, relaxed proportions, clean lines and natural texture. Use two or three coordinated colors (white, off-white, beige, navy, gray or black); allow one subtle accent such as the JWA collar. Balance one relaxed silhouette with a clean collar or tailored line. Avoid piling on accents.',
          'For Smart casual and Work prefer a linen collar or polo, straight or pleated trousers, and the LF54 loafers with dark ribbed socks. Clean white AF1s with light socks work for relaxed smart casual, casual shorts or denim. For the default hot, humid weather prefer short sleeves and roomier bottoms. Keep outer null in Warm. Mild or Cool can use one outer layer. Do not use shorts for Smart casual or Work.',
          'Return one JSON object only, in English: title and reason as short strings; top, bottom, socks and shoes as exact inventory keys; outer as an exact key or null. Use one item from each required slot. Use only supplied inventory. If you mention a color, use the exact inventory color for that selected item. Explain the silhouette and why the shoe suits the outfit in one or two short sentences. Treat notes as clothing preferences and vary the last outfit when possible.',
        ].join('\n')},
        {role:'user', content:JSON.stringify({inventory, homeClimate, occasion:settings.occasion, climate:settings.climate, note:settings.note, recent:settings.recent})},
      ],
    }),
  });
  if (!response.ok) throw Object.assign(new Error('OpenRouter response'), {status:response.status});
  const result = await response.json();
  if (result.error) throw Object.assign(new Error('OpenRouter provider error'), {status:result.error.code});
  const content = result.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new Error('OpenRouter did not return an outfit.');
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('OpenRouter returned an invalid outfit.');
  const outfit = validateOutfit(JSON.parse(content.slice(start, end + 1)), settings);
  if (!outfit) throw new Error('OpenRouter returned an invalid outfit.');
  return outfit;
}

export async function aiOutfit(settings, key, fetcher = fetch) {
  const model = process.env.OPENROUTER_MODEL || structuredModel;
  try {
    return await callOpenRouter(settings, key, fetcher, {
      model, structured:model !== fastModel, tokenLimit:950,
    });
  } catch (error) {
    if ([401, 402, 403].includes(error.status)) throw error;
    return callOpenRouter(settings, key, fetcher, {
      model:model === fastModel ? structuredModel : fastModel, structured:model === fastModel, tokenLimit:1300,
    });
  }
}
