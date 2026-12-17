import { readFile, writeFile, mkdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const save = (path, content) => writeFile(new URL(path, root), content.trimEnd() + '\n');

const cases = JSON.parse(await read('data/cases.json'));
const config = JSON.parse(await read('data/config.json'));
const { categories, campaign, galleryUrl, galleryLive, apiUrl, blogUrl, docsUrl, ecosystem, relatedGalleries } = config;

if (new Set(cases.map((c) => c.slug)).size !== cases.length) throw new Error('Duplicate slug');
await mkdir(new URL('prompts/', root), { recursive: true });

function html(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function tracked(url, placement) {
  const target = new URL(url);
  target.searchParams.set('utm_source', 'github');
  target.searchParams.set('utm_medium', 'readme');
  target.searchParams.set('utm_campaign', campaign);
  target.searchParams.set('utm_content', placement);
  return target.href;
}

function disclosureLabel(d, zh) {
  if (d === 'verbatim-original') return zh ? '原作者公开逐字提示词' : 'Verbatim original prompt';
  if (d === 'official-adapted-brief') return zh ? '官方公开改编版提示词 Brief' : 'Official PixVerse V7 Preview adapted prompt brief';
  return zh ? '作者未公开原始提示词（未逆推）' : 'Prompt not publicly shared (not reverse-engineered)';
}

// 1. Write per-case prompt detail markdown files
for (const c of cases) {
  if (!/^[a-z0-9-]+$/.test(c.slug) || !categories[c.categoryId]) {
    throw new Error('Invalid entry: ' + c.slug);
  }
  if (/\p{Script=Han}/u.test(c.title) || !/\p{Script=Han}/u.test(c.titleZh)) {
    throw new Error('Check display title language: ' + c.slug);
  }
  const sourceLinks = (c.promptSourceUrls || [c.source.url])
    .map((u, i) => `[Source ${i + 1}](${u})`)
    .join(' · ');

  const liveDetailLink = galleryLive
    ? ` · [Watch on BeatAPI Gallery](${tracked(`https://beatapi.io/prompts/pixverse-v7/${c.slug}`, 'detail-site')})`
    : ` · [PixVerse V7 API](${tracked(apiUrl, 'detail-api')})`;

  const promptSection = c.hasOriginalPrompt && c.prompt
    ? (() => {
        const fence = '~'.repeat(Math.max(4, ...(c.prompt.match(/~+/g) || []).map((s) => s.length + 1)));
        const note = c.promptDisclosure === 'official-adapted-brief'
          ? '> **Disclosure:** Published by PixVerse in the official V7 Preview Prompt Guide as a reusable English adaptation of the internal demo brief.\n\n'
          : '> **Disclosure:** Preserved verbatim from the creator\'s published post/thread.\n\n';
        return `## Prompt\n\n${note}${fence}text\n${c.prompt}\n${fence}`;
      })()
    : `## Prompt\n\n> **Prompt not publicly shared.** The creator or official showcase published the video without releasing the exact original prompt text. BeatAPI intentionally leaves this section blank rather than reverse-engineering unverified text.`;

  const metaLine = [
    `**${c.modelTag}**`,
    c.category,
    `Source master ${c.resolution} · Web preview ${c.previewResolution || '≤1280px'} WebM · ${c.fps}fps · ${c.duration} · ${c.aspectRatio}`,
    c.hasNativeAudio ? 'Native Audio' : 'Silent',
    c.watermarkFree ? 'Zero Watermark' : 'Output Badge Present',
  ].join(' · ');

  await save(`prompts/${c.slug}.md`, [
    `# ${c.title}`,
    metaLine,
    `[![Preview](${c.mediaUrl})](${c.videoUrl})`,
    `**Creator / Source:** [${c.author} · ${c.sourceDateUtc}](${c.source.url}) · ${sourceLinks}${liveDetailLink}`,
    `**Prompt Verification:** ${disclosureLabel(c.promptDisclosure, false)}`,
    promptSection,
    `Creator and PixVerse rights apply. [Back to PixVerse V7 Gallery](../README.md) · [Attribution & License](../LICENSE.md)`,
  ].join('\n\n'));
}

// 2. Build ultra-clean first-screen 3-column visual gallery READMEs (EN + ZH)
const groups = Object.entries(categories)
  .map(([id, labels]) => ({ id, labels, entries: cases.filter((c) => c.categoryId === id) }))
  .filter((g) => g.entries.length > 0);

const heroTarget = tracked(galleryLive ? galleryUrl : apiUrl, 'hero-banner');
const heroImg = config.heroImageUrl || './assets/readme-hero.webp';

function card(c, zh) {
  const title = html(zh ? c.titleZh : c.title);
  const detail = './prompts/' + c.slug + '.md';
  const watchTarget = galleryLive
    ? tracked(`https://beatapi.io/prompts/pixverse-v7/${c.slug}`, zh ? 'zh-card-watch' : 'en-card-watch')
    : c.videoUrl;
  const promptBadge = c.promptDisclosure === 'verbatim-original'
    ? (zh ? '逐字原词' : 'Verbatim')
    : c.promptDisclosure === 'official-adapted-brief'
      ? (zh ? '官方改编词' : 'Adapted Brief')
      : (zh ? '未公开原词' : 'No Prompt');
  return [
    '<td width="33%" valign="top">',
    `<a href="${html(watchTarget)}"><img src="${html(c.mediaUrl)}" alt="${title}" width="100%" /></a><br>`,
    `<a href="${detail}"><strong>${title}</strong></a><br>`,
    `<a href="${html(c.source.url)}">${html(c.author)}</a> · <a href="${detail}">${promptBadge}</a> · <a href="${html(c.videoUrl)}">${zh ? 'WebM预览' : 'WebM'}</a><br>`,
    `<sub>${[(zh ? '原片 ' : 'Src ') + c.resolution, c.duration, c.aspectRatio, c.watermarkFree ? (zh ? '无水印' : 'Clean') : 'V7'].map(html).join(' · ')}</sub>`,
    '</td>',
  ].join('\n');
}

function grid(entries, zh) {
  const rows = [];
  for (let i = 0; i < entries.length; i += 3) {
    const cells = entries.slice(i, i + 3).map((c) => card(c, zh));
    while (cells.length < 3) cells.push('<td></td>');
    rows.push(['<tr>', ...cells, '</tr>'].join('\n'));
  }
  return ['<table>', ...rows, '</table>'].join('\n');
}

for (const [lang, file] of [['en', 'README.md'], ['zh', 'README.zh-CN.md']]) {
  const zh = lang === 'zh';
  const idx = zh ? 1 : 0;

  const navItems = [
    galleryLive
      ? `[${zh ? '在线画廊' : 'Live Gallery'}](${tracked(galleryUrl, `${lang}-nav-gallery`)})`
      : null,
    `[${zh ? 'PixVerse V7 API（官方价 95 折）' : 'PixVerse V7 API (5% Off)'}](${tracked(apiUrl, `${lang}-nav-api`)})`,
    `[${zh ? 'V7 深度评测与实测' : 'What Is PixVerse V7'}](${tracked(blogUrl, `${lang}-nav-blog`)})`,
    `[${zh ? 'API 文档' : 'API Docs'}](${tracked(docsUrl, `${lang}-nav-docs`)})`,
    zh ? '[English](./README.md)' : '[简体中文](./README.zh-CN.md)',
  ].filter(Boolean).join(' · ');

  const anchors = groups
    .map(({ id, labels, entries }) => `[${labels[idx]} (${entries.length})](#gallery-${id})`)
    .join(' · ');

  const verbatimCount = cases.filter((c) => c.promptDisclosure === 'verbatim-original').length;
  const briefCount = cases.filter((c) => c.promptDisclosure === 'official-adapted-brief').length;
  const undisclosedCount = cases.length - verbatimCount - briefCount;

  const intro = zh
    ? `精选 **${cases.length}** 条经逐帧核验的真实 **PixVerse V7** 视频作品画廊（**${verbatimCount}** 条原作者逐字原词 + **${briefCount}** 条官方 V7 Preview 改编提示词 Brief + **${undisclosedCount}** 条未公开原词；卡片标注原片分辨率，在线播放为自托管 ≤1280px 原声 WebM 预览），由 [BeatAPI](${tracked(apiUrl, 'zh-intro')}) 维护。`
    : `Curated gallery of **${cases.length}** frame-verified **PixVerse V7** video showcases (**${verbatimCount}** verbatim creator prompts + **${briefCount}** official V7 Preview adapted briefs + **${undisclosedCount}** undisclosed; cards show source master resolution with self-hosted ≤1280px native-audio WebM previews), maintained by [BeatAPI](${tracked(apiUrl, 'en-intro')}).`;

  const footerDetails = zh
    ? [
        '<details>',
        '<summary><strong>PixVerse V7 API 接入速查、开发套件与采集核验标准</strong></summary>',
        '',
        `- **统一 REST 接口**：\`POST https://api.beatapi.io/v1/videos/tasks\`（\`model: "pixverse-v7"\`，支持 4–60s、480p/720p/1080p/2K、最多 30 张参考图 / 5 段参考视频 / 5 段参考音频，官方定价 **95 折**，失败自动 100% 退款）。详见 [PixVerse V7 API 专页](${tracked(apiUrl, 'zh-details-api')}) 与 [API 文档](${tracked(docsUrl, 'zh-details-docs')})。`,
        `- **开源数据目录**：[下载完整 JSON 索引](./data/cases.json) · [Agent Skill (SKILL.md)](./SKILL.md)`,
        `- **核验红线**：仅收录真实 PixVerse V7 输出；排除 V6/C1 历史样本、多模型分屏对比片、替换前输入源片及竞品平台宣传片；作者未公开原始提示词的条目如实标注“未公开原词”。`,
        `- **PixVerse V7 开发者四件套**：` + ecosystem.map(([r, , cn]) => `[${cn}](${tracked('https://github.com/BeatAPI/' + r, 'zh-eco-' + r)})`).join(' · '),
        `- **更多 BeatAPI 提示词画廊**：` + relatedGalleries.map(([r, , cn]) => `[${cn}](${tracked('https://github.com/BeatAPI/' + r, 'zh-rel-' + r)})`).join(' · '),
        '</details>',
      ].join('\n')
    : [
        '<details>',
        '<summary><strong>PixVerse V7 API Quickstart, Developer Ecosystem & Curation Policy</strong></summary>',
        '',
        `- **Unified REST API:** \`POST https://api.beatapi.io/v1/videos/tasks\` (\`model: "pixverse-v7"\`, 4–60s, 480p/720p/1080p/2K, up to 30 \`reference_images\`, 5 \`reference_videos\`, and 5 \`reference_audios\`, **5% off official list rates**, 100% automatic refunds on failed tasks). See [PixVerse V7 API](${tracked(apiUrl, 'en-details-api')}) and [API Reference](${tracked(docsUrl, 'en-details-docs')}).`,
        `- **Machine-Readable Catalog:** [Download cases.json](./data/cases.json) · [Agent Skill (SKILL.md)](./SKILL.md)`,
        `- **Verification Standard:** Real PixVerse V7 outputs only. Excludes legacy V6/C1 clips, multi-model split-screen comparisons, pre-swap source footage, and third-party platform promos. Prompts not published by the creator are explicitly marked as undisclosed rather than reverse-engineered.`,
        `- **PixVerse V7 Developer Kit:** ` + ecosystem.map(([r, en]) => `[${en}](${tracked('https://github.com/BeatAPI/' + r, 'en-eco-' + r)})`).join(' · '),
        `- **More BeatAPI Prompt Galleries:** ` + relatedGalleries.map(([r, en]) => `[${en}](${tracked('https://github.com/BeatAPI/' + r, 'en-rel-' + r)})`).join(' · '),
        '</details>',
      ].join('\n');

  const parts = [
    `<p align="center"><a href="${heroTarget}"><img src="${heroImg}" alt="Awesome PixVerse V7 Prompts by BeatAPI" width="100%" /></a></p>`,
    `# Awesome PixVerse V7 Prompts${zh ? '（中文版）' : ''}`,
    intro,
    `**${navItems}**`,
    `**${zh ? '按场景浏览' : 'Browse'}:** ${anchors}`,
  ];

  for (const { id, labels, entries } of groups) {
    parts.push(`<a name="gallery-${id}"></a>`, `## ${labels[idx]} (${entries.length})`, grid(entries, zh));
  }

  parts.push('---', footerDetails);
  await save(file, parts.join('\n\n'));
}

console.log(`Built README.md, README.zh-CN.md, and ${cases.length} prompt pages.`);
