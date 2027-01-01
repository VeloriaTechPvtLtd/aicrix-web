export const APP_STORE_ID = "6759485224";

export const APP_STORE_URL =
  process.env.NEXT_PUBLIC_APP_STORE_URL ??
  "https://apps.apple.com/in/app/aicrix-ai-cricket-predictions/id6759485224";

export const GOOGLE_PLAY_URL =
  process.env.NEXT_PUBLIC_GOOGLE_PLAY_URL ??
  "https://play.google.com/store/apps/details?id=com.veloria.aicrix&hl=en_IN";

export const GOOGLE_PLAY_BLOG_URL = `${GOOGLE_PLAY_URL}${
  GOOGLE_PLAY_URL.includes("?") ? "&" : "?"
}referrer=utm_source%3Daicrix_blog%26utm_medium%3Darticle_cta`;
