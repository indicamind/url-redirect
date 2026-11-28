const DEFAULT_MAPPINGS = [
  {
    sourceUrl: 'https://example.com/app/v1',
    targetUrl: 'http://127.0.0.1:9080/app',
  },
];

const RESOURCE_TYPES = [
  'main_frame',
  'sub_frame',
  'stylesheet',
  'script',
  'image',
  'font',
  'object',
  'xmlhttprequest',
  'ping',
  'csp_report',
  'media',
  'websocket',
  'other',
];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeBase(url) {
  return String(url || '')
    .trim()
    .replace(/\/\*+$/, '')
    .replace(/\/+$/, '');
}

function normalizeMappings(mappings) {
  if (!Array.isArray(mappings)) return [];
  return mappings
    .map((m) => ({
      sourceUrl: normalizeBase(m?.sourceUrl),
      targetUrl: normalizeBase(m?.targetUrl),
    }))
    .filter((m) => m.sourceUrl && m.targetUrl);
}

const TAIL = '((?:/[^?#]*)?(?:[?#].*)?)';

function hasWildcard(source) {
  return source.includes('*');
}

// `*` matches one path segment, `**` matches anything (including `/`).
// Returns { regex, groups } where groups is the number of wildcard captures.
function sourceToRegex(source) {
  let groups = 0;
  const body = source
    .split(/(\*\*|\*)/)
    .map((part) => {
      if (part === '**') {
        groups++;
        return '(.*?)';
      }
      if (part === '*') {
        groups++;
        return '([^/?#]*)';
      }
      return escapeRegex(part);
    })
    .join('');
  return { regex: body, groups };
}

// Converts `$1`..`$9` in the target to RE2 substitution syntax (`\1`..`\9`).
function targetToSubstitution(target) {
  return target
    .replace(/\\/g, '\\\\')
    .replace(/\$([1-9])/g, '\\$1');
}

function sourceVariants(sourceUrl) {
  const source = normalizeBase(sourceUrl);
  if (!source) return [];
  if (/^https?:\/\//i.test(source)) return [source];
  return [`https://${source}`, `http://${source}`];
}

function buildRules(mappings) {
  const rules = [];
  let id = 1;

  for (const { sourceUrl, targetUrl } of mappings) {
    const target = normalizeBase(targetUrl);
    if (!target) continue;

    for (const source of sourceVariants(sourceUrl)) {
      let regexFilter;
      let substitution;
      let priority;

      if (hasWildcard(source)) {
        const { regex, groups } = sourceToRegex(source);
        if (groups > 8) continue;
        regexFilter = `^${regex}${TAIL}$`;
        // Tail (remaining path/query) is the group after the wildcards.
        substitution = `${targetToSubstitution(target)}\\${groups + 1}`;
        // Wildcard rules always rank below direct matches; more literal text wins.
        priority = Math.min(source.replace(/\*/g, '').length, 999);
      } else {
        regexFilter = `^${escapeRegex(source)}${TAIL}$`;
        substitution = `${target.replace(/\\/g, '\\\\')}\\1`;
        // Direct matches outrank every wildcard rule; longer prefix wins.
        priority = 1000 + source.length;
      }

      rules.push({
        id: id++,
        priority,
        action: {
          type: 'redirect',
          redirect: { regexSubstitution: substitution },
        },
        condition: { regexFilter, resourceTypes: RESOURCE_TYPES },
      });
    }
  }

  return rules;
}

function legacyPair(stored) {
  const sourceUrl = normalizeBase(stored.sourceUrl);
  const targetUrl = normalizeBase(stored.targetUrl);
  if (!sourceUrl || !targetUrl) return null;
  return { sourceUrl, targetUrl };
}

function resolveMappings(stored) {
  let mappings = Array.isArray(stored.mappings)
    ? normalizeMappings(stored.mappings)
    : [];

  if (mappings.length > 0) {
    return mappings;
  }

  const legacy = legacyPair(stored);
  if (legacy) {
    return [legacy];
  }

  return DEFAULT_MAPPINGS.map((m) => ({ ...m }));
}

function resolveConfig(stored) {
  return {
    enabled: stored.enabled ?? true,
    mappings: resolveMappings(stored),
  };
}

async function readStored() {
  return chrome.storage.local.get([
    'enabled',
    'mappings',
    'sourceUrl',
    'targetUrl',
  ]);
}

async function getConfig() {
  const stored = await readStored();
  return resolveConfig(stored);
}

async function setBadge(enabled) {
  await chrome.action.setBadgeText({ text: enabled ? 'ON' : 'OFF' });
  await chrome.action.setBadgeBackgroundColor({
    color: enabled ? '#1a73e8' : '#5f6368',
  });
}

async function applyRules({ enabled, mappings }) {
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing.map((rule) => rule.id);
  const addRules = enabled ? buildRules(mappings) : [];

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules,
  });
  await setBadge(enabled);
}

async function saveConfig(partial) {
  const current = await getConfig();
  const next = {
    enabled: partial.enabled ?? current.enabled,
    mappings: normalizeMappings(partial.mappings ?? current.mappings),
  };

  if (next.mappings.length === 0) {
    next.mappings = DEFAULT_MAPPINGS;
  }

  await chrome.storage.local.set(next);
  await applyRules(next);
  return next;
}

async function bootstrap() {
  const stored = await readStored();
  const config = resolveConfig(stored);
  // Persist `mappings` so the popup shows the same pair you had before the update.
  await chrome.storage.local.set(config);
  await applyRules(config);
}

chrome.runtime.onInstalled.addListener(() => {
  bootstrap();
});

chrome.runtime.onStartup.addListener(() => {
  bootstrap();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'getConfig') {
    getConfig()
      .then((config) => sendResponse(config))
      .catch((error) => sendResponse({ ok: false, error: String(error) }));
    return true;
  }

  if (message?.type === 'setEnabled') {
    saveConfig({ enabled: Boolean(message.enabled) }).then((config) => {
      sendResponse({ ok: true, config });
    }).catch((error) => sendResponse({ ok: false, error: String(error) }));
    return true;
  }

  if (message?.type === 'setMappings') {
    saveConfig({ mappings: message.mappings }).then((config) => {
      sendResponse({ ok: true, config });
    }).catch((error) => sendResponse({ ok: false, error: String(error) }));
    return true;
  }

  // Legacy popup message
  if (message?.type === 'setUrls') {
    saveConfig({
      mappings: [{ sourceUrl: message.sourceUrl, targetUrl: message.targetUrl }],
    }).then((config) => {
      sendResponse({ ok: true, config });
    }).catch((error) => sendResponse({ ok: false, error: String(error) }));
    return true;
  }

  return false;
});