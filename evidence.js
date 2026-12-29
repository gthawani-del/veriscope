import {compare} from './engine.js';

// Normalize decimal notation without rounding the significant digits.
function decimal(token) {
  const [mantissa, exponent = '0'] = token.split(/[eE]/);
  const [whole, fraction = ''] = mantissa.split('.');
  const digits = (whole.replace('-', '') + fraction).replace(/^0+/, '');
  if (!digits) return '0';
  let end = digits.length;
  while (digits[end - 1] === '0') end--;
  const power = Number(exponent) - fraction.length + digits.length - end;
  return (token.startsWith('-') ? '-' : '') + digits.slice(0, end) + 'e' + power;
}

// JSON.parse validates syntax. Inspect the original tokens before comparing
// parsed values, skipping quoted strings including their escaped characters.
function checkTokens(text) {
  let depth = 0;
  const tokens = /"(?:[^"\\]|\\.)*"|[{}[\]]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  for (const [token] of text.matchAll(tokens)) {
    if (token[0] === '"') continue;
    if (token === '[' || token === '{') {
      if (++depth > 64) throw Error('JSON nesting exceeds 64 levels.');
    } else if (token === ']' || token === '}') {
      depth--;
    } else {
      const value = Number(token);
      if (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value))
          || decimal(token) !== decimal(String(value))) {
        throw Error('A number risks losing precision. Quote it as a string in both files.');
      }
    }
  }
}

async function snapshot(input) {
  const file = input.files[0];
  if (!file) throw Error('Choose two files.');
  if (file.size > 2000000) throw Error('File exceeds 2 MB.');
  const bytes = await file.arrayBuffer();
  const text = new TextDecoder('utf-8', {fatal:true}).decode(bytes);
  const obj = JSON.parse(text);
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    throw Error('Choose a JSON object in each file.');
  }
  checkTokens(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,'0')).join('');
  return {obj, hash};
}

export function mountEvidence(form, out) {
  let revision = 0;
  form.onchange = () => {
    revision++;
    out.textContent = '';
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const current = ++revision;
    out.textContent = 'Checking…';
    try {
      const [a,b] = await Promise.all([...form.querySelectorAll('input')].map(snapshot));
      if (current !== revision) return;
      const changes = compare(a.obj, b.obj);
      out.textContent = [
        'Earlier SHA-256\n' + a.hash,
        'Later SHA-256\n' + b.hash,
        changes.length + (changes.length === 1 ? ' changed field' : ' changed fields'),
        ...changes.map(change => JSON.stringify(change))
      ].join('\n\n');
    } catch (error) {
      if (current === revision) out.textContent = 'Could not compare files. ' + error.message;
    }
  };
}
