const METHOD = "(GET|POST|PATCH|PUT|DELETE)";

export function parseRoutes(source) {
  const routes = [];
  const pattern = new RegExp(`method:\\s*"${METHOD}",\\s*path:\\s*"([^"]+)"`, "g");
  for (const match of source.matchAll(pattern)) routes.push({ method: match[1], path: match[2] });
  return routes;
}

export function parseMapRoutes(text) {
  const routes = [];
  const pattern = new RegExp(`^- \`${METHOD} ([^\`]+)\`$`, "gm");
  for (const match of text.matchAll(pattern)) routes.push({ method: match[1], path: match[2] });
  return routes;
}

export function routeKey(route) {
  return `${route.method} ${route.path}`;
}
