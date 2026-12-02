export function isValidCoordinate(payload) {
  return Boolean(
    payload &&
    typeof payload === "object" &&
    Number.isFinite(payload.lat) &&
    Number.isFinite(payload.lng) &&
    payload.lat >= -90 && payload.lat <= 90 &&
    payload.lng >= -180 && payload.lng <= 180 &&
    (payload.accuracy === undefined ||
      payload.accuracy === null ||
      (Number.isFinite(payload.accuracy) && payload.accuracy >= 0)),
  );
}
