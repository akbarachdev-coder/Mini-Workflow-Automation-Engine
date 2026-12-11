function getByPath(root: unknown, pathParts: string[]): unknown {
  let current: unknown = root;
  for (const part of pathParts) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

export interface InterpolationScope {
  prev: unknown;
  nodes: Record<string, unknown>;
  vars: Record<string, unknown>;
}

/**
 * Resolves template expressions like {{prev.status}}, {{nodes.http-1.body.id}}, or {{vars.token}}.
 */
export function resolveTemplateString(template: string, scope: InterpolationScope): string {
  return template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_match, expr: string) => {
    const parts = expr.split('.').map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) return '';

    const [rootKey, ...rest] = parts;
    let value: unknown;

    if (rootKey === 'prev') {
      value = rest.length === 0 ? scope.prev : getByPath(scope.prev, rest);
    } else if (rootKey === 'nodes') {
      value = getByPath(scope.nodes, rest);
    } else if (rootKey === 'vars') {
      value = getByPath(scope.vars, rest);
    } else {
      value = getByPath(scope.vars, parts);
    }

    if (value === undefined || value === null) return '';
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  });
}

export function resolveConfigValue(value: unknown, scope: InterpolationScope): unknown {
  if (typeof value === 'string') {
    return resolveTemplateString(value, scope);
  }
  if (Array.isArray(value)) {
    return value.map((item) => resolveConfigValue(item, scope));
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = resolveConfigValue(v, scope);
    }
    return out;
  }
  return value;
}
