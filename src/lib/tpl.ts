/** Tiny interpolation for dictionary strings: tpl("Up to {amount}", { amount: "€1,500" }) */
export const tpl = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
