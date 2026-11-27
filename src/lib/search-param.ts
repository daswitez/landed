/** First value of a search param, or null. */
export const param = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
