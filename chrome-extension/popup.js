const statusEl = document.getElementById('status');
const toggleEl = document.getElementById('toggle');
const saveEl = document.getElementById('save');
const mappingsEl = document.getElementById('mappings');
const addMappingEl = document.getElementById('add-mapping');
const messageEl = document.getElementById('message');

let savedMappingsJson = '[]';

function setMessage(text, kind = '') {
  messageEl.textContent = text;
  messageEl.className = `message${kind ? ` ${kind}` : ''}`;
}

function normalizeMappingsFromInputs() {
  return [...mappingsEl.querySelectorAll('.mapping-row')].map((row) => ({
    sourceUrl: row.querySelector('.source-input').value.trim(),
    targetUrl: row.querySelector('.target-input').value.trim(),
  }));
}

function mappingsJson(mappings) {
  return JSON.stringify(
    mappings.map((m) => ({
      sourceUrl: m.sourceUrl.trim(),
      targetUrl: m.targetUrl.trim(),
    }))
  );
}

// Returns an error string if the mapping's wildcards/captures don't line up.
function validatePattern({ sourceUrl, targetUrl }) {
  const wildcards = (sourceUrl.match(/\*\*|\*/g) || []).filter(
    (w, i, all) => !(i === all.length - 1 && /\/\*+$/.test(sourceUrl))
  ).length;
  if (wildcards > 8) return 'Use at most 8 wildcards in From.';
  const refs = [...targetUrl.matchAll(/\$(\d)/g)].map((m) => Number(m[1]));
  const bad = refs.find((n) => n < 1 || n > wildcards);
  if (bad !== undefined) {
    return `To uses $${bad} but From only has ${wildcards} wildcard${wildcards === 1 ? '' : 's'}.`;
  }
  return '';
}

function updateSaveState() {
  const dirty = mappingsJson(normalizeMappingsFromInputs()) !== savedMappingsJson;
  saveEl.disabled = !dirty;
}

function createMappingRow(sourceUrl = '', targetUrl = '', index = 0) {
  const row = document.createElement('div');
  row.className = 'mapping-row';

  const head = document.createElement('div');
  head.className = 'mapping-head';

  const title = document.createElement('span');
  title.className = 'mapping-title';
  title.textContent = `Mapping ${index + 1}`;

  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'ghost';
  removeBtn.textContent = 'Remove';
  removeBtn.addEventListener('click', () => {
    const rows = mappingsEl.querySelectorAll('.mapping-row');
    if (rows.length <= 1) {
      row.querySelector('.source-input').value = '';
      row.querySelector('.target-input').value = '';
      updateSaveState();
      return;
    }
    row.remove();
    renumberMappings();
    updateSaveState();
  });

  head.append(title, removeBtn);

  const sourceLabel = document.createElement('label');
  sourceLabel.textContent = 'From (remote)';
  const sourceInput = document.createElement('input');
  sourceInput.className = 'source-input';
  sourceInput.type = 'text';
  sourceInput.spellcheck = false;
  sourceInput.autocomplete = 'off';
  sourceInput.placeholder = 'https://example.com/...';
  sourceInput.value = sourceUrl;
  sourceLabel.append(sourceInput);

  const targetLabel = document.createElement('label');
  targetLabel.textContent = 'To (local)';
  const targetInput = document.createElement('input');
  targetInput.className = 'target-input';
  targetInput.type = 'text';
  targetInput.spellcheck = false;
  targetInput.autocomplete = 'off';
  targetInput.placeholder = 'http://127.0.0.1:9080/...';
  targetInput.value = targetUrl;
  targetLabel.append(targetInput);

  sourceInput.addEventListener('input', updateSaveState);
  targetInput.addEventListener('input', updateSaveState);

  row.append(head, sourceLabel, targetLabel);
  return row;
}

function renumberMappings() {
  [...mappingsEl.querySelectorAll('.mapping-row')].forEach((row, i) => {
    row.querySelector('.mapping-title').textContent = `Mapping ${i + 1}`;
  });
}

function renderMappings(mappings) {
  mappingsEl.replaceChildren();
  const list = mappings.length ? mappings : [{ sourceUrl: '', targetUrl: '' }];
  list.forEach((m, i) => {
    mappingsEl.append(createMappingRow(m.sourceUrl, m.targetUrl, i));
  });
  savedMappingsJson = mappingsJson(list);
  updateSaveState();
}

function render(config) {
  renderMappings(config.mappings || []);
  statusEl.textContent = config.enabled ? 'Enabled' : 'Disabled';
  toggleEl.textContent = config.enabled ? 'Turn off' : 'Turn on';
}

async function getConfig() {
  return chrome.runtime.sendMessage({ type: 'getConfig' });
}

addMappingEl.addEventListener('click', () => {
  const index = mappingsEl.querySelectorAll('.mapping-row').length;
  mappingsEl.append(createMappingRow('', '', index));
  renumberMappings();
  updateSaveState();
});

saveEl.addEventListener('click', async () => {
  const mappings = normalizeMappingsFromInputs().filter(
    (m) => m.sourceUrl || m.targetUrl
  );

  if (mappings.length === 0) {
    setMessage('Add at least one mapping.', 'error');
    return;
  }

  for (const m of mappings) {
    if (!m.sourceUrl || !m.targetUrl) {
      setMessage('Each mapping needs both From and To URLs.', 'error');
      return;
    }
  }

  for (const m of mappings) {
    const problem = validatePattern(m);
    if (problem) {
      setMessage(problem, 'error');
      return;
    }
  }

  saveEl.disabled = true;
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'setMappings',
      mappings,
    });
    if (!response?.ok) throw new Error(response?.error || 'Failed to save mappings.');
    render(response.config);
    setMessage('Saved. Reload the page to pick up the new mappings.', 'ok');
  } catch (error) {
    setMessage(error?.message || 'Failed to save mappings.', 'error');
    updateSaveState();
  }
});

toggleEl.addEventListener('click', async () => {
  const config = await getConfig();
  const response = await chrome.runtime.sendMessage({
    type: 'setEnabled',
    enabled: !config.enabled,
  });
  if (!response?.ok) {
    setMessage(response?.error || 'Failed to toggle.', 'error');
    return;
  }
  // Update only the status so unsaved mapping edits aren't discarded.
  statusEl.textContent = response.config.enabled ? 'Enabled' : 'Disabled';
  toggleEl.textContent = response.config.enabled ? 'Turn off' : 'Turn on';
  setMessage('');
});

getConfig().then(render);