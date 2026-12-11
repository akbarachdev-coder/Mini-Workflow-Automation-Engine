import { getDefaultNodeDefinitions } from '../default-nodes.js';
import { resolveConfigValue, resolveTemplateString } from '../interpolation.js';
import type { NodeExecutor, NodeRegistry } from '../node-registry.js';
import { assertSafeHttpUrl } from '../security.js';

const MAX_HTTP_RESPONSE_BYTES = 5 * 1024 * 1024; // 5 MB

const triggerExecutor: NodeExecutor = {
  async execute({ context }) {
    return {
      output: context.prevOutput ?? { triggeredAt: new Date().toISOString() },
      activeOutputHandle: 'main',
    };
  },
};

const httpRequestExecutor: NodeExecutor = {
  async execute({ config, context }) {
    const scope = {
      prev: context.prevOutput,
      nodes: context.nodeOutputs,
      vars: context.variables,
    };

    const method = String(config['method'] ?? 'GET').toUpperCase();
    const rawUrl = resolveTemplateString(String(config['url'] ?? ''), scope);
    await assertSafeHttpUrl(rawUrl);

    let headers: Record<string, string> = {};
    if (config['headers']) {
      const parsedHeaders =
        typeof config['headers'] === 'string'
          ? (JSON.parse(resolveTemplateString(config['headers'], scope) || '{}') as Record<string, unknown>)
          : (resolveConfigValue(config['headers'], scope) as Record<string, unknown>);
      for (const [k, v] of Object.entries(parsedHeaders)) {
        headers[k] = String(v);
      }
    }

    let body: string | undefined;
    if (method !== 'GET' && method !== 'HEAD' && config['body'] !== undefined && config['body'] !== '') {
      body =
        typeof config['body'] === 'string'
          ? resolveTemplateString(config['body'], scope)
          : JSON.stringify(resolveConfigValue(config['body'], scope));
      if (!headers['content-type'] && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
      }
    }

    context.log('info', `HTTP ${method} ${rawUrl}`);

    const response = await fetch(rawUrl, {
      method,
      headers,
      body,
      redirect: 'manual',
      signal: context.signal,
    });

    // Validate redirect target against SSRF if 3xx
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (location) {
        const nextUrl = new URL(location, rawUrl).toString();
        await assertSafeHttpUrl(nextUrl);
      }
    }

    const contentLength = Number(response.headers.get('content-length') ?? 0);
    if (contentLength > MAX_HTTP_RESPONSE_BYTES) {
      throw new Error(`HTTP response exceeded max allowed size (${MAX_HTTP_RESPONSE_BYTES} bytes).`);
    }

    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > MAX_HTTP_RESPONSE_BYTES) {
      throw new Error(`HTTP response exceeded max allowed size (${MAX_HTTP_RESPONSE_BYTES} bytes).`);
    }

    let parsedBody: unknown = text;
    try {
      parsedBody = JSON.parse(text);
    } catch {
      // keep raw text
    }

    return {
      output: {
        status: response.status,
        ok: response.ok,
        headers: Object.fromEntries(response.headers.entries()),
        data: parsedBody,
      },
      activeOutputHandle: 'main',
    };
  },
};

const ifConditionExecutor: NodeExecutor = {
  async execute({ config, context }) {
    const scope = {
      prev: context.prevOutput,
      nodes: context.nodeOutputs,
      vars: context.variables,
    };

    const left = resolveTemplateString(String(config['leftValue'] ?? ''), scope);
    const operator = String(config['operator'] ?? 'equals');
    const right = resolveTemplateString(String(config['rightValue'] ?? ''), scope);

    let result = false;
    switch (operator) {
      case 'equals':
        result = left === right;
        break;
      case 'notEquals':
        result = left !== right;
        break;
      case 'contains':
        result = left.includes(right);
        break;
      case 'gt':
        result = Number(left) > Number(right);
        break;
      case 'lt':
        result = Number(left) < Number(right);
        break;
      default:
        throw new Error(`Unsupported IF operator: ${operator}`);
    }

    context.log('info', `IF evaluated "${left}" ${operator} "${right}" => ${result}`);

    return {
      output: { condition: result, left, operator, right },
      activeOutputHandle: result ? 'true' : 'false',
    };
  },
};

const setVariablesExecutor: NodeExecutor = {
  async execute({ config, context }) {
    const scope = {
      prev: context.prevOutput,
      nodes: context.nodeOutputs,
      vars: context.variables,
    };

    const rawVars = config['variables'];
    const parsed =
      typeof rawVars === 'string'
        ? (JSON.parse(resolveTemplateString(rawVars, scope) || '{}') as Record<string, unknown>)
        : (resolveConfigValue(rawVars ?? {}, scope) as Record<string, unknown>);

    Object.assign(context.variables, parsed);
    return {
      output: { ...context.variables },
      activeOutputHandle: 'main',
    };
  },
};

const jsonTransformExecutor: NodeExecutor = {
  async execute({ config, context }) {
    const scope = {
      prev: context.prevOutput,
      nodes: context.nodeOutputs,
      vars: context.variables,
    };

    const rawMapping = config['mapping'];
    const transformed =
      typeof rawMapping === 'string'
        ? (JSON.parse(resolveTemplateString(rawMapping, scope) || '{}') as unknown)
        : resolveConfigValue(rawMapping ?? {}, scope);

    return {
      output: transformed,
      activeOutputHandle: 'main',
    };
  },
};

const delayExecutor: NodeExecutor = {
  async execute({ config, context }) {
    const durationMs = Math.max(0, Math.min(Number(config['durationMs'] ?? 1000), 60_000));
    context.log('info', `Delaying for ${durationMs}ms`);

    await new Promise<void>((resolve, reject) => {
      if (context.signal.aborted) {
        reject(new Error('Execution cancelled'));
        return;
      }

      const timer = setTimeout(() => {
        context.signal.removeEventListener('abort', onAbort);
        resolve();
      }, durationMs);

      const onAbort = () => {
        clearTimeout(timer);
        reject(new Error('Execution cancelled'));
      };

      context.signal.addEventListener('abort', onAbort, { once: true });
    });

    return {
      output: { delayedMs: durationMs },
      activeOutputHandle: 'main',
    };
  },
};

const telegramExecutor: NodeExecutor = {
  async execute({ config, context }) {
    const scope = {
      prev: context.prevOutput,
      nodes: context.nodeOutputs,
      vars: context.variables,
    };

    const chatId = resolveTemplateString(String(config['chatId'] ?? ''), scope);
    const message = resolveTemplateString(String(config['message'] ?? ''), scope);
    const credentialId = String(config['credentialId'] ?? '');

    let botToken =
      typeof context.variables['__telegramBotToken'] === 'string'
        ? context.variables['__telegramBotToken']
        : process.env['TELEGRAM_BOT_TOKEN'];

    if (!botToken && credentialId) {
      const cred = await context.resolveCredential(credentialId);
      botToken = cred?.['botToken'] ?? cred?.['token'];
    }

    if (!botToken) {
      context.log(
        'warn',
        `Telegram node simulated (credential "${credentialId}" not found or missing botToken)`
      );
      return {
        output: { sent: false, simulated: true, chatId, message },
        activeOutputHandle: 'main',
      };
    }

    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: message }),
      signal: context.signal,
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(`Telegram API error (${res.status})`);
    }

    return {
      output: { sent: true, response: data },
      activeOutputHandle: 'main',
    };
  },
};

export function registerMvpNodes(registry: NodeRegistry): void {
  const definitions = getDefaultNodeDefinitions();
  const executorMap: Record<string, NodeExecutor> = {
    'manual-trigger': triggerExecutor,
    'schedule-trigger': triggerExecutor,
    'webhook-trigger': triggerExecutor,
    'http-request': httpRequestExecutor,
    'if-condition': ifConditionExecutor,
    'set-variables': setVariablesExecutor,
    'json-transform': jsonTransformExecutor,
    delay: delayExecutor,
    telegram: telegramExecutor,
  };

  for (const def of definitions) {
    const executor = executorMap[def.type];
    if (executor) {
      registry.register(def, executor);
    }
  }
}
