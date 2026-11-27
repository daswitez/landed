import "server-only";

/** The current time for request-time renders (pages that read cookies). Kept out of components for lint purity. */
export const requestTime = () => Date.now();
