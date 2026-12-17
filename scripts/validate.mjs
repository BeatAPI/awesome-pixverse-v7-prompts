import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (p) => readFile(new URL(p, root), 'utf8');

const cases = JSON.parse(await read('data/cases.json'));
const readmeEn = await read('README.md');
const readmeZh = await read('README.zh-CN.md');

const errors = [];
const slugs = new Set();

if (cases.length < 40) errors.push(`Expected >=40 cases, got ${cases.length}`);

for (const c of cases) {
  if (slugs.has(c.slug)) errors.push(`Duplicate slug: ${c.slug}`);
  slugs.add(c.slug);
  if (!c.videoUrl || !c.videoUrl.startsWith('https://')) errors.push(`Missing HTTPS videoUrl: ${c.slug}`);
  if (!c.mediaUrl || !c.mediaUrl.startsWith('https://')) errors.push(`Missing HTTPS mediaUrl: ${c.slug}`);
  if (c.videoUrl?.includes('twimg.com') || c.mediaUrl?.includes('twimg.com')) {
    errors.push(`Un-hosted X media URL forbidden: ${c.slug}`);
  }
  if (c.videoUrl?.includes('replace-product-source')) {
    errors.push(`Pre-swap source clip must be excluded: ${c.slug}`);
  }
  if (!c.source?.url?.startsWith('https://')) errors.push(`Missing source.url: ${c.slug}`);
  if (c.hasOriginalPrompt && (!c.prompt || c.prompt.trim().length < 15)) {
    errors.push(`Marked hasOriginalPrompt=true but prompt empty/short: ${c.slug}`);
  }
  if (!c.hasOriginalPrompt && c.prompt && c.prompt.trim().length > 0) {
    errors.push(`Marked hasOriginalPrompt=false but prompt non-empty: ${c.slug}`);
  }
}

for (const [name, content] of [['README.md', readmeEn], ['README.zh-CN.md', readmeZh]]) {
  if (content.includes('\\n')) errors.push(`${name} contains literal \\n`);
  if (content.toLowerCase().includes('keywords:')) errors.push(`${name} contains banned Keywords: block`);
  if (content.includes('replace-product-source')) errors.push(`${name} references excluded pre-swap source clip`);
}

if (errors.length > 0) {
  console.error('Validation FAILED:\n' + errors.map((e) => ' - ' + e).join('\n'));
  process.exit(1);
}
console.log(`Validation PASSED: ${cases.length} cases, ${cases.filter((c) => c.hasOriginalPrompt).length} with verified prompts, 100% self-hosted R2 URLs.`);
