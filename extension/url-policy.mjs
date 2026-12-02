const HOSTS = Object.freeze(['www.chess.com', 'chess.com']);

function parseSupportedURL(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' &&
      HOSTS.includes(u.hostname) &&
      !u.port &&
      !u.username &&
      !u.password ? u : null;
  } catch {
    return null;
  }
}

export function chessOrigin(value) {
  return parseSupportedURL(value)?.origin ?? null;
}

export function isBotPage(value) {
  return parseSupportedURL(value) !== null;
}

