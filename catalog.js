// Existing purchases use their recorded codes. Added pieces use the matched UNIQLO product reference.
const vn = 'https://image.uniqlo.com/UQ/ST3/vn/imagesgoods/';
const asia = 'https://image.uniqlo.com/UQ/ST3/AsianCommon/imagesgoods/';

function garment(name, code, product, color, size, shape, tone, region = vn, edition = '00', quantity = 1) {
  const [colorCode, ...colorName] = color.split(' ');
  const prefix = region === vn ? 'vngoods' : 'goods';
  return {
    name, code, color: colorName.join(' '), size, shape, tone, quantity, brand:'UNIQLO',
    key: code + '-' + colorCode,
    slot: ({jeans:'bottom', 'wide-jeans':'bottom', barrel:'bottom', pleat:'bottom', hoodie:'outer', jacket:'outer', socks:'socks'})[shape] || 'top',
    image: region + product + '/item/' + prefix + '_' + colorCode + '_' + product + '_3x4.jpg',
    product: 'https://www.uniqlo.com/vn/en/products/E' + product + '-000/' + edition + '?colorDisplayCode=' + colorCode,
  };
}

function illustrated(key, name, color, slot, shape, brand) {
  return {key, name, color, slot, shape, brand, quantity:1};
}

export const categories = [
  {slot:'outer', label:'Outerwear'},
  {slot:'top', label:'Tops'},
  {slot:'bottom', label:'Bottoms'},
  {slot:'socks', label:'Socks'},
  {slot:'shoes', label:'Shoes'},
];

export function fitsOccasion(item, occasion) {
  return occasion !== 'Work' || !['shorts', 'denim-shorts'].includes(item.shape);
}

export const catalog = [
  garment('Cotton Canvas Jacket', '488828', '488828', '68 Blue', 'M', 'jacket', 0x4f4f4f),
  garment('DRY-EX UV Protection Full-Zip Hoodie', '487511', '465203', '01 Off White', 'L', 'hoodie', 0xd8d8d8, vn, '01'),
  garment('Machine Washable Knit', '485684', '485684', '09 Black', 'S', 'knit', 0x262626),
  garment('Non-Iron Button-Down Shirt', '486483', '455951', '00 White', 'L', 'shirt', 0xe2e2e2, asia),
  illustrated('basic-shirt-black', 'Basic Long Sleeve Shirt', 'Black', 'top', 'shirt'),
  illustrated('basic-shirt-blue', 'Basic Long Sleeve Shirt', 'Blue', 'top', 'shirt'),
  garment('Linen Cotton Stand Collar Short Sleeve Shirt', '457438', '457438', '00 White', null, 'linen-stand', 0xececec, asia),
  garment('Cotton Linen Open Collar Short Sleeve Shirt', '486294', '477181', '00 White', 'M', 'linen', 0xececec, asia),
  garment('Cotton Linen Open Collar Short Sleeve Shirt', '486294', '477181', '32 Beige', null, 'linen', 0xd8cdbb, asia),
  garment('Cotton Linen Open Collar Short Sleeve Shirt', '486294', '477181', '69 Navy', null, 'linen', 0x303946, asia),
  garment('Dry Pique Polo Shirt', '482304', '482304', '09 Black', 'M', 'polo', 0x303030),
  {
    key:'jwa-polo-white-green', name:'JWA Dry Pique Polo Shirt', brand:'UNIQLO × JW ANDERSON',
    color:'White · Blue trim', code:'485564', slot:'top', shape:'polo', quantity:1,
    product:'https://www.uniqlo.com/vn/vi/products/E485564-000/00?colorDisplayCode=00',
    referencePath:'./assets/reference/jwa-polo-485564-00.jpg',
  },
  illustrated('basic-polo-denim', 'Basic Denim Collar Polo', 'Black · Indigo denim collar', 'top', 'polo'),
  illustrated('basic-polo-blue', 'Basic Polo', 'Blue', 'top', 'polo'),
  garment('Crew Neck T-Shirt', '482296', '422992', '00 White', 'L', 'tee', 0xe5e5e5),
  garment('Straight Jeans', '488684', '488684', '69 Navy', '29 in', 'jeans', 0x3a3a3a),
  garment('Wide Straight Jeans', '482864', '470542', '09 Black', '29 in', 'wide-jeans', 0x282828, vn, '01'),
  garment('Wide Straight Jeans', '470542', '470542', '68 Blue', null, 'wide-jeans', 0x2a3b52, vn, '01'),
  garment('Barrel Leg Pants', '484875', '484875', '01 Off White', 'M', 'barrel', 0xd1d1d1),
  garment('Pleated Wide Tapered Pants', '484662', '484662', '09 Black', 'L', 'pleat', 0x2c2c2c),
  illustrated('basic-trousers-taupe', 'Basic Tailored Trousers', 'Beige Brown', 'bottom', 'trousers'),
  illustrated('basic-short-black', 'Basic Shorts', 'Black', 'bottom', 'shorts'),
  illustrated('basic-short-blue', 'Basic Shorts', 'Blue', 'bottom', 'shorts'),
  illustrated('basic-short-denim', 'Basic Denim Shorts', 'Denim Blue', 'bottom', 'denim-shorts'),
  garment('SUPIMA COTTON Wide Ribbed Socks', '457288', '457288', '09 Black', null, 'socks', 0x262626, asia, '00', 2),
  garment('SUPIMA COTTON Wide Ribbed Socks', '457288', '457288', '08 Dark Gray', null, 'socks', 0x4a4a4a, asia, '00', 2),
  garment('SUPIMA COTTON Wide Ribbed Socks', '457288', '457288', '00 White', null, 'socks', 0xececec, asia, '00', 1),
  {key:'nike-af1-white', name:"Air Force 1 ’07", brand:'NIKE', color:'White', code:'CW2288-111', slot:'shoes', shape:'sneakers', product:'https://www.nike.com/gb/t/air-force-1-07-mens-shoes-n8juM1H2/CW2288-111'},
  {key:'be-classy-lf54', name:'The B Loafer', brand:'BE CLASSY', color:'Black', code:'LF54', slot:'shoes', shape:'loafers', product:'https://beclassy.vn/lf54'},
  {key:'yassia-spaceship', name:'Unisex Slides', brand:'YASSIA', color:'Black', slot:'shoes', shape:'slides', referencePath:'./assets/reference/yassia-spaceship.png'},
];
