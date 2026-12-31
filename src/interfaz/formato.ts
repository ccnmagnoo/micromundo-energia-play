const n0 = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 }), n1 = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
export const ent = (x: number) => n0.format(Math.round(x) || 0);
export const dec = (x: number) => n1.format(Math.abs(x) < .05 ? 0 : x);
export const cr = (x: number) => `${ent(x)} cr`;
export const signo = (x: number, f = dec) => { const s = f(x); return /[1-9]/.test(s) && x > 0 ? `+${s}` : s.replace('-', '−'); };
export const pct = (x: number) => `${ent(x * 100)} %`;
