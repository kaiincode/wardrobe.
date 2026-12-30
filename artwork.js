const frames = new Map();
const images = new Map();
const order = [
  '482296-00', '482304-09', '482864-09', '484662-09',
  '484875-01', '485684-09', '486294-00', '486483-00',
  '487511-01', '487511-57', '488684-69', '488828-68',
];
const officialBack = new Set(['482864-09', '486294-00', '488684-69', '488828-68']);
const linenViews = ['457438-00', '486294-32', '486294-69'];
const galleryOrder = [
  null, 'basic-shirt-black', 'basic-shirt-blue',
  'basic-trousers-taupe', 'basic-short-black', 'basic-short-blue',
  'basic-short-denim', 'basic-polo-denim', 'basic-polo-blue',
];
const alternativeColor = {
  '482864-09': {gain:.57, lift:[5, 5, 6]},
  '484662-09': {gain:.55, lift:[6, 6, 7]},
  '485684-09': {gain:.55, lift:[5, 5, 5]},
};
const illustratedColor = {
  '488828-68': {gain:.83, lift:[1, 6, 17]},
  '488684-69': {gain:.84, lift:[1, 5, 12]},
  '484875-01': {gain:.89, lift:[20, 17, 11]},
  '487511-01': {gain:.92, lift:[16, 14, 8]},
};
// The lightest packshots have almost the same luminance as their backdrops.
// Trace those silhouettes in the source photo coordinates to retain the fabric.
const contours = {
  'jwa-polo-485564': [600, 800, 'M265 170 Q291 174 332 169 Q338 178 349 185 Q366 192 393 209 Q411 220 427 247 Q444 276 476 360 Q439 371 408 394 L404 390 Q400 426 403 475 L407 569 Q399 566 382 565 Q344 568 308 565 Q251 563 186 570 L189 477 Q192 429 195 399 L193 389 Q190 395 185 402 Q145 378 119 364 L149 298 Q165 267 172 251 Q186 225 209 209 L247 186 Q257 178 265 170 Z'],
  '482296-00': [520, 520, 'M211 57 Q258 75 307 58 L327 69 L374 101 Q394 118 402 135 L455 219 L386 263 L371 248 L372 465 Q369 471 346 468 L147 465 L147 259 L129 270 L65 224 Q90 177 116 143 Q141 107 158 94 Z'],
  '486294-00': [520, 520, 'M228 72 L290 73 Q311 85 323 94 L368 114 Q400 135 417 165 L460 238 Q459 247 447 251 L400 292 Q391 293 374 277 L385 450 Q350 453 314 446 Q285 447 260 448 Q230 444 204 449 L142 444 Q141 434 144 406 L149 278 L134 289 L64 241 L99 182 Q122 147 143 131 Q164 112 206 94 Z'],
  '484875-01': [520, 693, 'M182 67 Q186 64 205 65 L332 65 Q339 70 340 103 Q343 125 353 150 Q370 207 376 304 Q387 410 386 479 L376 627 Q351 637 276 631 L274 486 Q269 366 261 253 Q257 351 248 445 Q241 536 247 628 Q249 637 149 633 Q138 543 139 448 Q138 376 144 294 Q152 202 168 147 Q176 116 182 67 Z'],
  '487511-01': [520, 520, 'M272 35 Q289 41 314 60 Q331 83 335 116 Q340 138 326 148 Q357 152 373 173 Q398 206 418 265 Q435 317 444 372 Q449 411 438 461 L428 488 Q401 483 370 476 L344 471 Q314 465 275 468 Q230 461 211 464 Q178 467 153 480 L144 474 L118 480 Q91 450 82 415 Q76 391 84 346 Q91 303 108 258 Q132 198 156 175 Q176 156 216 147 L228 142 Q204 120 205 98 Q208 75 229 60 Q247 42 272 35 Z'],
  '457288-00': [600, 800, 'M263 119 Q331 126 361 119 Q365 119 365 128 L365 248 Q361 370 377 438 Q383 452 407 479 Q455 537 468 589 Q479 624 461 645 Q451 659 432 656 Q421 678 394 678 Q339 670 310 634 Q283 602 268 557 Q255 519 231 502 Q198 485 201 463 Q207 442 221 418 Q227 376 229 287 L229 150 Q246 153 261 151 Z'],
  '457438-00': [600, 600, 'M260 84 Q283 88 329 84 L340 93 Q392 117 437 152 Q464 188 483 220 L515 271 Q514 287 491 292 L447 322 L430 302 L439 491 Q410 507 391 508 Q370 521 358 522 L303 513 Q263 520 228 511 Q196 513 165 490 L175 329 L157 324 L88 277 L130 208 Q154 168 184 144 Q223 116 253 96 Z'],
};

function load(path) {
  if (!images.has(path)) {
    const image = new Image();
    image.src = path;
    images.set(path, image.decode().then(() => image));
  }
  return images.get(path);
}

export function canvas(width, height) {
  const target = document.createElement('canvas');
  target.width = width;
  target.height = height;
  return target;
}

function background(data, width, height) {
  const samples = [[], [], [], []];
  for (let x = 0; x < width; x += 5) {
    for (const y of [0, 2, height - 3, height - 1]) {
      const index = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) samples[c].push(data[index + c]);
    }
  }
  return samples.map(channel => channel.sort((a, b) => a - b)[Math.floor(channel.length / 2)]);
}

function extract(source, crop, color, contour, alphaCutoff = 0, keepPair = false) {
  const scale = Math.min(1, 660 / Math.max(crop.width, crop.height));
  const width = Math.round(crop.width * scale);
  const height = Math.round(crop.height * scale);
  const work = canvas(width, height);
  const context = work.getContext('2d', { willReadFrequently: true });
  context.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
  if (contour) {
    const [originalWidth, originalHeight, path] = contour;
    const clipped = canvas(width, height);
    const clip = clipped.getContext('2d');
    clip.scale(width / originalWidth, height / originalHeight);
    clip.fill(new Path2D(path));
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(clipped, 0, 0);
    context.globalCompositeOperation = 'source-over';
  }
  const frame = context.getImageData(0, 0, width, height);
  const pixels = frame.data;
  const [red, green, blue, alpha] = background(pixels, width, height);
  const transparent = alphaCutoff > 0 || alpha < 32;
  const selected = new Uint8Array(width * height);
  const queue = new Uint32Array(selected.length);
  const walk = new Uint8Array(selected.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cell = y * width + x;
      const index = cell * 4;
      const difference = Math.max(Math.abs(pixels[index] - red), Math.abs(pixels[index + 1] - green), Math.abs(pixels[index + 2] - blue));
      selected[cell] = Number(transparent ? pixels[index + 3] > (alphaCutoff || 62) : difference > 12);
    }
  }

  let best;
  let bestScore = 0;
  let second;
  let secondScore = 0;
  for (let cell = 0; cell < selected.length; cell++) {
    if (!selected[cell] || walk[cell]) continue;
    let read = 0;
    let end = 1;
    let center = 0;
    queue[0] = cell;
    walk[cell] = 1;
    function enqueue(next) {
      if (selected[next] && !walk[next]) {
        walk[next] = 1;
        queue[end++] = next;
      }
    }
    while (read < end) {
      const index = queue[read++];
      const x = index % width;
      const y = Math.floor(index / width);
      if (x > width * .2 && x < width * .8 && y > height * .10 && y < height * .9) center++;
      if (x > 0) enqueue(index - 1);
      if (x < width - 1) enqueue(index + 1);
      if (y > 0) enqueue(index - width);
      if (y < height - 1) enqueue(index + width);
    }
    const score = center * 2 + end;
    if (score > bestScore) {
      if (keepPair) {
        second = best;
        secondScore = bestScore;
      }
      bestScore = score;
      best = queue.slice(0, end);
    } else if (keepPair && score > secondScore && end > 96) {
      secondScore = score;
      second = queue.slice(0, end);
    }
  }

  if (!best || best.length < 96) return work;

  let left = width, right = 0, top = height, bottom = 0;
  const mask = new Uint8Array(selected.length);
  for (const component of second && secondScore > bestScore * .3 ? [best, second] : [best]) {
    for (const index of component) {
      const x = index % width;
      const y = Math.floor(index / width);
      mask[index] = 1;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }

  if (!transparent) {
    let read = 0;
    let end = 1;
    const outside = new Uint8Array(mask.length);
    queue[0] = 0;
    outside[0] = 1;
    function enqueue(next) {
      if (!mask[next] && !outside[next]) {
        outside[next] = 1;
        queue[end++] = next;
      }
    }
    while (read < end) {
      const index = queue[read++];
      const x = index % width;
      const y = Math.floor(index / width);
      if (x > 0) enqueue(index - 1);
      if (x < width - 1) enqueue(index + 1);
      if (y > 0) enqueue(index - width);
      if (y < height - 1) enqueue(index + width);
    }
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const index = y * width + x;
        if (!outside[index]) mask[index] = 1;
      }
    }
  }

  for (let cell = 0; cell < mask.length; cell++) {
    const index = cell * 4;
    const value = pixels[index] * .2126 + pixels[index + 1] * .7152 + pixels[index + 2] * .0722;
    if (color) {
      const lift = color.warmCollar && cell / width < top + (bottom - top) * .12 ? [27, 14, 0] : color.lift;
      for (let channel = 0; channel < 3; channel++) {
        pixels[index + channel] = value * color.gain + lift[channel];
      }
    }
    if (!mask[cell]) pixels[index + 3] = 0;
    else if (!transparent) {
      const x = cell % width;
      const edge = x === 0 || x === width - 1 || cell < width || cell >= mask.length - width ||
        !(mask[cell - 1] && mask[cell + 1] && mask[cell - width] && mask[cell + width]);
      if (edge) {
        const contrast = Math.max(Math.abs(value - (.2126 * red + .7152 * green + .0722 * blue)), 9);
        pixels[index + 3] = Math.min(255, 130 + contrast * 3);
      }
    }
  }
  context.putImageData(frame, 0, 0);
  const trimmed = canvas(right - left + 5, bottom - top + 5);
  trimmed.getContext('2d').drawImage(work, 2 - left, 2 - top);
  return trimmed;
}

function completeCrop(image) {
  return { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight };
}

function atlasCrop(image, key) {
  const index = order.indexOf(key);
  const columns = 4;
  const rows = 3;
  const width = Math.floor(image.naturalWidth / columns);
  const height = Math.floor(image.naturalHeight / rows);
  return { x: index % columns * width, y: Math.floor(index / columns) * height, width, height };
}

export function isIllustrated(item, angle) {
  if (item.code === '485564') return angle !== 'front';
  if (item.key === '470542-68') return true;
  if (item.key === 'yassia-spaceship') return angle !== 'side';
  if (item.slot === 'shoes') return angle === 'front' || item.key === 'be-classy-lf54' && angle === 'back';
  if (galleryOrder.includes(item.key)) return true;
  if (angle === 'front') return item.key === '486483-00';
  return item.slot === 'socks' || angle === 'side' || !officialBack.has(item.key);
}

async function loadFrame(item, angle) {
  if (item.code === '485564') {
    if (angle === 'front') {
      const image = await load(item.referencePath);
      return extract(image, completeCrop(image), undefined, contours['jwa-polo-485564']);
    }
    const image = await load('./assets/flat/jwa-polo-485564-views.png');
    const width = Math.floor(image.naturalWidth / 2);
    const x = angle === 'back' ? width : 0;
    return extract(image, {x, y:0, width, height:image.naturalHeight});
  }
  if (item.key === 'yassia-spaceship' && angle === 'side') {
    const image = await load(item.referencePath);
    return extract(image, completeCrop(image));
  }
  if (item.key === '470542-68' || item.key === 'yassia-spaceship') {
    const jeans = item.key === '470542-68';
    const image = await load('./assets/flat/jeans-slides-views.png');
    const width = Math.floor(image.naturalWidth / 3);
    const height = Math.floor(image.naturalHeight / 2);
    const column = jeans ? ['front', 'side', 'back'].indexOf(angle) : Number(angle === 'back');
    return extract(image, {x:column * width, y:jeans ? 0 : height, width, height}, undefined, undefined, 0, !jeans);
  }
  if (item.slot === 'shoes') {
    const generated = isIllustrated(item, angle);
    const extension = generated ? '.png' : '.jpg';
    const image = await load('./assets/flat/' + item.key + '-' + angle + extension);
    return extract(image, completeCrop(image), undefined, undefined, generated ? 100 : 0, angle !== 'side');
  }
  const galleryIndex = galleryOrder.indexOf(item.key);
  if (galleryIndex >= 0) {
    const image = await load('./assets/flat/gallery-' + angle + '.png');
    const width = Math.floor(image.naturalWidth / 3);
    const height = Math.floor(image.naturalHeight / 3);
    const inset = 3;
    return extract(image, {
      x:galleryIndex % 3 * width + inset,
      y:Math.floor(galleryIndex / 3) * height + inset,
      width:width - 2 * inset,
      height:height - 2 * inset,
    }, undefined, undefined, 100);
  }
  const isFront = angle === 'front';
  const isSock = item.slot === 'socks';
  const atlas = !isSock && !isFront && isIllustrated(item, angle);
  const linenRow = linenViews.indexOf(item.key);
  const layers = './assets/flat/';
  let name = item.key + '-' + (isSock ? 'front' : angle) + '.jpg';
  if (atlas) name = linenRow >= 0 ? 'linen-views.png' : angle + '-atlas.png';
  if (isFront && isIllustrated(item, angle)) name = 'shirt-front.png';
  const image = await load(layers + name);
  const color = atlas
    ? illustratedColor[item.key]
    : item.key === '486294-00' && angle === 'back' ? {gain:.93,lift:[29, 29, 30]} : alternativeColor[item.key];
  let crop = completeCrop(image);
  if (atlas && linenRow >= 0) {
    const width = Math.floor(crop.width / 2);
    const height = Math.floor(crop.height / linenViews.length);
    const inset = 10;
    crop = {x:(angle === 'back' ? width : 0) + inset, y:linenRow * height + inset, width:width - inset * 2, height:height - inset * 2};
  } else if (atlas) crop = atlasCrop(image, item.key);
  const cutout = extract(
    image,
    crop,
    color && {...color, warmCollar:atlas && item.key === '488828-68'},
    isFront || isSock ? contours[item.key] : undefined,
    atlas && linenRow >= 0 ? 120 : 0,
  );
  if (!isSock || isFront) return cutout;
  const profile = canvas(Math.round(cutout.width * (angle === 'side' ? .72 : 1)), cutout.height);
  const context = profile.getContext('2d');
  if (angle === 'back') {
    context.translate(profile.width, 0);
    context.scale(-1, 1);
  }
  context.drawImage(cutout, 0, 0, profile.width, profile.height);
  return profile;
}

export function garmentFrame(item, angle = 'front') {
  const key = item.key + ':' + angle;
  if (!frames.has(key)) frames.set(key, loadFrame(item, angle));
  return frames.get(key);
}

export function paint(target, source) {
  target.width = source.width;
  target.height = source.height;
  target.getContext('2d').drawImage(source, 0, 0);
}

