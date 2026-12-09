let n = 0;
export const paymentBusy = () => n > 0;
export async function whilePaying(fn) { n++; try { return await fn(); } finally { n--; } }
