const LEGACY_SLUGS = new Set([
  'bharat-pakistan-mahila-asia-cup-2026-prediction',
  'bharat-thailand-mahila-asia-cup-kaun-jeetega',
  'dubai-pitch-report-womens-asia-cup-2026',
  'how-ai-predicts-cricket',
  'india-vs-thailand-women-fantasy-xi-asia-cup-2026',
  'india-vs-thailand-women-prediction-asia-cup-2026',
  'match-preview-what-you-get',
  'understanding-venue-reports',
  'welcome-to-aicrix-blog'
]);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
function dateString(value) {
  const text = value instanceof Date ? value.toISOString().slice(0, 10) : value;
  if (typeof text !== 'string' || !ISO_DATE.test(text)) return undefined;
  const date = new Date(text + 'T00:00:00Z');
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === text ? text : undefined;
}
// A hosted Vercel preview must never activate the approved production batch.
function getReleaseDate(env = process.env) {
  if (env.BLOG_PREVIEW === "true" || (env.VERCEL_ENV && env.VERCEL_ENV !== "production")) return undefined;
  return "2026-12-01"; // First production release of the approved 500-article batch (UTC).
}

function validatePost(data, slug) {
  const errors = [];
  if (data.archived !== undefined && typeof data.archived !== "boolean") errors.push("archived must be boolean");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) errors.push('invalid slug');
  for (const key of ['title', 'excerpt']) if (typeof data[key] !== 'string' || !data[key].trim()) errors.push(`missing ${key}`);
  if ((!['draft', 'approved'].includes(data.status) || data.date) && !dateString(data.date)) errors.push('invalid publication date');
  if (data.updated && (!dateString(data.updated) || (dateString(data.date) && dateString(data.updated) < dateString(data.date)))) errors.push('invalid updated date');
  if (data.seoTitle !== undefined && (typeof data.seoTitle !== "string" || !data.seoTitle.trim())) errors.push("invalid SEO title");
  if (data.status === 'approved' && (data.date !== undefined || data.updated !== undefined)) errors.push('approved posts use the deployment release date');
  if (!LEGACY_SLUGS.has(slug) && !['draft', 'approved', 'published'].includes(data.status)) errors.push('explicit status required');
  if (data.status && !['draft', 'approved', 'published'].includes(data.status)) errors.push('invalid status');
  if (data.image && (typeof data.image !== 'string' || !/^\/(?!\/)/.test(data.image))) errors.push('image must be a local path');
  if (!LEGACY_SLUGS.has(slug) && data.image && (typeof data.imageAlt !== 'string' || !data.imageAlt.trim())) errors.push('image alt required');
  return errors;
}
function publicPostDate(data, slug, today = new Date().toISOString().slice(0, 10), releaseDate = getReleaseDate()) {
  if (validatePost(data, slug).length) return undefined;
  const date = data.status === 'approved'
    ? dateString(releaseDate)
    : data.status === 'published' || (!data.status && LEGACY_SLUGS.has(slug))
      ? dateString(data.date)
      : undefined;
  return date && date <= today ? date : undefined;
}
function isPublished(data, slug, today, releaseDate) {
  return publicPostDate(data, slug, today, releaseDate) !== undefined;
}
module.exports = { dateString, validatePost, getReleaseDate, publicPostDate, isPublished, LEGACY_SLUGS };
