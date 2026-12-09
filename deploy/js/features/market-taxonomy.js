export const OFFICIAL = { name: 'Official merch', note: 'Parano1d World store · NOID or merch gift card', icon: 'Shop', subs: ['Hoodies', 'T-shirts', 'Caps & beanies', 'Mugs', 'Stickers', 'Phone cases', 'Totes', 'Gift cards'] };
export const GROUPS = [
  { name: 'Apparel & accessories', note: '', icon: 'Shop', subs: ['Tops', 'Hoodies & sweatshirts', 'Jackets', 'Pants & shorts', 'Shoes', 'Hats', 'Bags', 'Jewelry', 'Watches', 'Sunglasses'] },
  { name: 'Electronics', note: '', icon: 'Cpu', subs: ['Phones', 'Computers & laptops', 'Tablets', 'Audio & headphones', 'Cameras & drones', 'Consoles', 'TV & home theater', 'Smart home', 'Parts & cables'] },
  { name: 'Crypto hardware', note: 'Sealed, never-initialised devices only', icon: 'Shield', subs: ['Hardware wallets (sealed)', 'Steel seed backups (blank)', 'GPUs', 'Mining rigs', 'ASIC miners', 'Node hardware', 'Cooling & power'] },
  { name: 'Collectibles', note: '', icon: 'Collections', subs: ['Trading cards', 'Coins & paper money', 'Sports memorabilia', 'Toys & figures', 'Comics', 'Stamps', 'Vintage & antiques'] },
  { name: 'Art & NFTs', note: 'NFTs transfer on-chain; prints ship', icon: 'Image', subs: ['NFTs', 'Prints & posters', 'Original paintings', 'Photography', 'Sculpture', 'Digital art files'] },
  { name: 'Digital goods', note: 'Delivered by download link', icon: 'Download', subs: ['Software licenses', 'E-books', 'Music & samples', 'Fonts & templates', '3D models', 'Courses'] },
  { name: 'Games', note: '', icon: 'Gamepad', subs: ['Parano1d World coin packs', 'Video games', 'Retro games', 'Board & card games', 'Controllers & accessories'] },
  { name: 'Home & living', note: '', icon: 'Home', subs: ['Decor', 'Kitchen', 'Furniture', 'Lighting', 'Bedding', 'Garden', 'Tools & DIY'] },
  { name: 'Health & beauty', note: 'Sealed and unexpired only', icon: 'Plus', subs: ['Skincare', 'Hair care', 'Fragrance', 'Makeup', 'Fitness equipment'] },
  { name: 'Books, music & film', note: '', icon: 'Doc', subs: ['Books', 'Vinyl', 'CDs & cassettes', 'Movies', 'Instruments', 'Audio gear'] },
  { name: 'Sports & outdoors', note: '', icon: 'Pulse', subs: ['Bikes', 'Camping & hiking', 'Fitness', 'Fishing', 'Team sports', 'Water sports', 'Winter sports'] },
  { name: 'Auto & moto', note: 'Parts and accessories, not vehicles', icon: 'Settings', subs: ['Car parts', 'Motorcycle parts', 'Tools', 'Electronics', 'Care & detailing'] },
  { name: 'Services', note: 'Paid on delivery of the work', icon: 'Chat', subs: ['Design', 'Web & app development', 'Writing & translation', 'Video & photo', 'Tutoring', 'Repairs', 'Mining setup help'] },
  { name: 'Handmade', note: 'Made by the seller', icon: 'Gift', subs: ['Bags & totes', 'Jewelry', 'Candles & soap', 'Ceramics', 'Knitwear', 'Woodwork'] },
  { name: 'Pets', note: '', icon: 'Grid', subs: ['Beds & furniture', 'Toys', 'Collars & leads', 'Grooming', 'Aquarium'] },
];
export const LEGACY = { Clothing: 'Apparel & accessories', Accessories: 'Apparel & accessories', Home: 'Home & living', Art: 'Art & NFTs', Collectibles: 'Collectibles', Electronics: 'Electronics', Books: 'Books, music & film', Digital: 'Digital goods', NFTs: 'Art & NFTs' };
export const NOT_ALLOWED = 'Weapons and ammunition, drugs and prescription medicine, alcohol and tobacco, adult content, stolen or counterfeit goods, accounts and personal data, recovery phrases or private keys, financial products and gift cards from other brands, gambling services, and anything illegal where the buyer or seller lives.';
export const groupOf = c => { const g = String(c || '').split(' › ')[0]; return LEGACY[g] || g; };
export const subOf = c => String(c || '').split(' › ')[1] || '';
export const catLabel = c => { const [g, s] = String(c || '').split(' › '); return s ? `${g} › ${s}` : (LEGACY[g] || g || 'Other'); };
export function suggestCategory(title) {
  const t = ' ' + String(title || '').toLowerCase() + ' ';
  const RULES = [[/headphone|earbud|speaker|airpod/, 'Electronics › Audio & headphones'], [/camera|drone|lens|gopro/, 'Electronics › Cameras & drones'], [/iphone|phone|pixel|galaxy/, 'Electronics › Phones'], [/laptop|macbook|computer|\bpc\b/, 'Electronics › Computers & laptops'],
    [/ledger|trezor|hardware wallet/, 'Crypto hardware › Hardware wallets (sealed)'], [/gpu|rtx|radeon|graphics card/, 'Crypto hardware › GPUs'], [/asic|antminer|whatsminer/, 'Crypto hardware › ASIC miners'], [/mining rig/, 'Crypto hardware › Mining rigs'],
    [/hoodie|sweatshirt/, 'Apparel & accessories › Hoodies & sweatshirts'], [/shirt|tee\b|\btop\b/, 'Apparel & accessories › Tops'], [/sneaker|shoe|boot/, 'Apparel & accessories › Shoes'], [/watch\b|rolex|seiko/, 'Apparel & accessories › Watches'], [/\bcap\b|\bhat\b|beanie/, 'Apparel & accessories › Hats'],
    [/pokemon|trading card|\bpsa\b|mtg/, 'Collectibles › Trading cards'], [/comic/, 'Collectibles › Comics'], [/vinyl|\blp\b/, 'Books, music & film › Vinyl'], [/\bbook\b|novel/, 'Books, music & film › Books'], [/print|poster/, 'Art & NFTs › Prints & posters'], [/painting|canvas/, 'Art & NFTs › Original paintings'],
    [/ebook|e-book|\bpdf\b/, 'Digital goods › E-books'], [/license|software/, 'Digital goods › Software licenses'], [/course/, 'Digital goods › Courses'], [/ps5|xbox|switch|console/, 'Electronics › Consoles'], [/game\b/, 'Games › Video games'], [/candle|soap/, 'Handmade › Candles & soap'], [/bike|bicycle/, 'Sports & outdoors › Bikes']];
  for (const [re, c] of RULES) if (re.test(t)) return c;
  return '';
}
