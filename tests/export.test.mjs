import matter from 'gray-matter';
import policy from '../src/content/blog/content-policy.cjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';
const root = 'out';
const walk = dir => readdirSync(dir).flatMap(name => { const path = join(dir, name); return statSync(path).isDirectory() ? walk(path) : [path]; });
const pages = walk(root).filter(path => path.endsWith('.html'));

test('all rendered local navigation, scripts, styles and images resolve', () => {
  const missing = [];
  for (const path of pages) {
    const html = readFileSync(path, 'utf8');
    for (const match of html.matchAll(/(?:href|src)="(\/[^"#]*)"/g)) {
      if (match[1].startsWith('//')) continue;
      const target = decodeURIComponent(match[1].split(/[?#]/)[0]).replace(/^\//, '');
      if (![target, `${target}.html`, `${target}/index.html`].some(name => existsSync(join(root, name)))) missing.push(`${relative(root, path)}: ${target}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('all nine existing blog posts keep their rendered URL and canonical', () => {
  const posts = [...policy.LEGACY_SLUGS].map(slug => `${slug}.md`);
  assert.equal(posts.length, 9);
  const sitemap = readFileSync('out/sitemap.xml', 'utf8');
  for (const post of posts) {
    const slug = post.replace(/\.md$/, '');
    const html = readFileSync(`out/blog/${slug}.html`, 'utf8');
    assert.ok(html.includes(`rel="canonical" href="https://aicrix.com/blog/${slug}"`), slug);
    assert.ok(html.includes('"@type":"Article"'), slug);
    const { data } = matter(readFileSync(`src/content/blog/posts/${post}`, 'utf8'));
    if (data.archived) {
      assert.ok(!sitemap.includes(`https://aicrix.com/blog/${slug}`), slug);
      assert.ok(html.includes('noindex, follow'), slug);
      assert.ok(!readFileSync('out/blog.html', 'utf8').includes(`/blog/${slug}`), slug);
    } else assert.ok(sitemap.includes(`https://aicrix.com/blog/${slug}`), slug);
  }
});

test('legal source copy is unchanged from upstream main', () => {
  for (const [file, sha] of [['PrivacyPolicyPage.tsx', '2c7e87b0b91e57d39d923b14b66dafe6083e1e28'], ['TermsAndConditionsPage.tsx', '1c22519c23255175513b7c141e67e24ef31ddfee']]) {
    const bytes = readFileSync(`src/features/pages/${file}`);
    const actual = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
    assert.equal(actual, sha, file);
  }
});

test('contact information and its support sections remain present', () => {
  const html = readFileSync('out/contact-us.html', 'utf8');
  for (const text of ['support@aicrix.com', '+91 63615 62262', 'VELORIA TECH (OPC) PRIVATE LIMITED', 'Pedda Devaram Padu', 'Specific Department Inquiries', 'Response Times', 'User Data Deletion', 'Grievance Redressal', 'Security Notice:']) assert.ok(html.includes(text), text);
  assert.ok(html.includes('does not send messages automatically'));
});

test('new guide and download routes are indexable and error pages are not in sitemap', () => {
  const sitemap = readFileSync('out/sitemap.xml', 'utf8');
  for (const route of ['insights', 'download', ...['match-prediction', 'player-prediction', 'fantasy-xi', 'playing-xi', 'team-analysis', 'pitch-and-toss'].map(slug => `guides/${slug}`)]) {
    assert.ok(existsSync(`out/${route}.html`), route);
    assert.ok(sitemap.includes(`https://aicrix.com/${route}`), route);
  }
  assert.ok(!sitemap.includes('aicrix.com/404'));
  assert.ok(!existsSync('public/robots.txt'));
  assert.ok(readFileSync('out/robots.txt', 'utf8').includes('Sitemap: https://aicrix.com/sitemap.xml'));
});

test('the illustrative prediction is neither advertised as a real event nor in the sitemap', () => {
  const slug = 'predictions/placeholder-prediction-1';
  const html = readFileSync(`out/${slug}.html`, 'utf8');
  assert.ok(html.includes('content="noindex, follow"'));
  assert.ok(!html.includes('"@type":"SportsEvent"'));
  assert.ok(!readFileSync('out/sitemap.xml', 'utf8').includes(`/${slug}</loc>`));
});

test('homepage content is server rendered, assets are local, and accuracy claims are absent', () => {
  const html = readFileSync('out/index.html', 'utf8');
  for (const text of ['cricket companion', 'AiCrix connects fans worldwide', 'Cricket fans endorse AiCrix', 'Level up your match day', 'data-world-country', '/privacy-policy', '/terms-and-conditions', '/blog']) assert.ok(html.includes(text), text);
  assert.ok(!html.includes('89% accuracy'));
  assert.ok(!html.includes('chatgpt.site'));
  assert.ok(!html.includes('<iframe'));
});

const htmlText = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;');

test('sitemap and blog index contain exactly the rendered indexable articles', () => {
  const origin = process.env.NEXT_PUBLIC_SITE_URL || 'https://aicrix.com';
  const xml = readFileSync('out/sitemap.xml', 'utf8');
  const entries = [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g)];
  const urls = entries.map(([, url]) => url);
  assert.equal(new Set(urls).size, urls.length, 'sitemap URLs must be unique');
  const sitemapBlog = new Map(entries.filter(([, url]) => url.startsWith(origin + '/blog/')).map(([, url, fields]) => [url, fields]));
  const index = readFileSync('out/blog.html', 'utf8');
  const indexSlugs = new Set([...index.matchAll(/href="\/blog\/([a-z0-9-]+)"/g)].map(match => match[1]));
  const expected = [];
  for (const file of readdirSync('src/content/blog/posts').filter(file => file.endsWith('.md'))) {
    const slug = file.slice(0, -3);
    const { data } = matter(readFileSync(`src/content/blog/posts/${file}`, 'utf8'));
    const date = policy.publicPostDate(data, slug);
    const url = `${origin}/blog/${slug}`;
    const path = `out/blog/${slug}.html`;
    if (!date || data.archived) {
      assert.ok(!sitemapBlog.has(url), slug);
      assert.ok(!indexSlugs.has(slug), slug);
      if (!date) assert.ok(!existsSync(path), slug);
      continue;
    }
    expected.push(url);
    assert.ok(indexSlugs.has(slug), slug);
    const html = readFileSync(path, 'utf8');
    assert.ok(html.includes(`rel="canonical" href="${url}"`), slug);
    assert.ok(html.includes('content="index, follow"'), slug);
    assert.ok(html.includes('"@type":"Article"'), slug);
    const title = htmlText(data.seoTitle ?? data.title);
    const description = htmlText(data.excerpt);
    assert.ok(html.includes(`<title>${title} | AICRIX</title>`), slug);
    assert.ok(html.includes(`name="description" content="${description}"`), slug);
    assert.ok(html.includes(`property="og:title" content="${title}"`), slug);
    assert.ok(html.includes(`property="og:description" content="${description}"`), slug);
    assert.ok(html.includes(`property="og:url" content="${url}"`), slug);
    assert.equal((html.match(/<h1(?:\s|>)/g) ?? []).length, 1, slug);
    assert.ok(html.includes(`<h1>${htmlText(data.title)}</h1>`), slug);
    assert.ok(html.includes('Get the AiCrix app'), slug);
    assert.ok(html.includes(`"datePublished":"${date}"`), slug);
    assert.ok(sitemapBlog.get(url)?.includes(`<lastmod>${policy.dateString(data.updated) || date}T00:00:00.000Z</lastmod>`), slug);
  }
  assert.deepEqual([...sitemapBlog.keys()].sort(), expected.sort());
  assert.equal(indexSlugs.size, expected.length);
});

 test('lineup revision material is consolidated into its existing guide', () => {
 const html = readFileSync('out/guides/playing-xi.html', 'utf8');
 for (const text of ['Late changes and alert timing', '17:35', '17:53', 'Radha Yadav', '<table']) assert.ok(html.includes(text), text);
 assert.ok(!existsSync('out/blog/probable-confirmed-playing-xi-late-changes.html'));
 });

 test('probability material enriches the existing guide without fabricated forecasts', () => {
 const html = readFileSync('out/guides/match-prediction.html', 'utf8');
 for (const text of ['Read uncertainty without inventing a forecast', '22 from 18', '32 from 18', 'not a schedule promising seven wins']) assert.ok(html.includes(text), text);
 });

import { assertPublishedHomeBlog } from './home-blog-assertions.mjs';
test('homepage promotes three published, non-archived articles near the bottom', assertPublishedHomeBlog);
