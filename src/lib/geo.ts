/** Circle polygon (GeoJSON) used to sketch the reachable area around a place. */
export function circle(center: [number, number], km: number, steps = 72) {
  const coords: [number, number][] = [];
  const latR = km / 110.574;
  const lngR = km / (111.32 * Math.cos((center[1] * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    coords.push([center[0] + lngR * Math.cos(t), center[1] + latR * Math.sin(t)]);
  }
  return {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "Polygon" as const, coordinates: [coords] },
  };
}

/** Inverse of commuteMinutes(): straight-line km reachable in `minutes`. */
export const reachKm = (minutes: number) => Math.max(0.5, (minutes - 6) / 3.4);

export const MAP_STYLE = "https://tiles.openfreemap.org/styles/positron";
