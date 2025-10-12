export type ContentType =
  | 'homepage'
  | 'service'
  | 'product'
  | 'blog'
  | 'contact'
  | 'about'
  | 'other';

export function classifyContent(
  url: string,
  title?: string,
  text?: string
): { contentType: ContentType } {
  const urlLower = url.toLowerCase();
  const titleLower = (title || '').toLowerCase();
  const textLower = (text || '').toLowerCase();

  // Simple URL-based classification
  if (urlLower.match(/^https?:\/\/[^\/]+\/?$/)) return { contentType: 'homepage' };
  if (urlLower.includes('/service') || urlLower.includes('/خدمات'))
    return { contentType: 'service' };
  if (urlLower.includes('/product') || urlLower.includes('/shop'))
    return { contentType: 'product' };
  if (urlLower.includes('/blog') || urlLower.includes('/news')) return { contentType: 'blog' };
  if (urlLower.includes('/contact') || urlLower.includes('/تماس'))
    return { contentType: 'contact' };
  if (urlLower.includes('/about') || urlLower.includes('/درباره')) return { contentType: 'about' };

  // Content-based classification
  if (textLower.includes('خدمات') || textLower.includes('سرویس')) return { contentType: 'service' };
  if (textLower.includes('محصول') || textLower.includes('خرید')) return { contentType: 'product' };
  if (textLower.includes('مقاله') || textLower.includes('خبر')) return { contentType: 'blog' };
  if (textLower.includes('تماس') || textLower.includes('آدرس')) return { contentType: 'contact' };
  if (textLower.includes('درباره') || textLower.includes('تاریخچه'))
    return { contentType: 'about' };

  return { contentType: 'other' };
}
