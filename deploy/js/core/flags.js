export const TRADING = true;
export const DEX_DESKTOP = false;
export const MARKET_SIGNING = true;

export const COMMERCE_LIVE = false;
export const COMMERCE_ROUTES = Object.freeze(['Stores', 'Shop']);
export const isSandboxHost = host => ['localhost', '127.0.0.1', '[::1]', '::1'].includes(String(host || '').toLowerCase());
const hostNow = () => typeof location !== 'undefined' ? location.hostname : (typeof process !== 'undefined' && process.env && process.env.P1W_SANDBOX === '1' ? 'localhost' : '');
export const commerceOn = (host = hostNow()) => COMMERCE_LIVE || isSandboxHost(host);
export const dexOn = (host = hostNow()) => isSandboxHost(host) || (TRADING && (!IS_DESKTOP_APP || DEX_DESKTOP));

export const GAME_LIVE = false;
export const APP_LINKS = Object.freeze({ ios: null, android: null });
export const EXTENSION_STORE = null;
export const IS_DESKTOP_APP = typeof location !== 'undefined' && location.protocol === 'p1w:';
