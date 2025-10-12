// lib/textProcessing.ts

/**
 * Detect if text is primarily Persian/Farsi
 */
export function detectLanguage(text: string): 'fa' | 'en' {
  const persianRegex = /[\u0600-\u06FF]/g;
  const englishRegex = /[a-zA-Z]/g;

  const persianCount = (text.match(persianRegex) || []).length;
  const englishCount = (text.match(englishRegex) || []).length;

  return persianCount > englishCount ? 'fa' : 'en';
}

/**
 * Decode basic HTML entities (common ones)
 */
export function decodeHtmlEntities(text: string): string {
  const entityMap: Record<string, string> = {
    '&nbsp;': ' ',
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#8211;': '–',
    '&#8212;': '—',
  };

  let decoded = text;
  for (const [entity, char] of Object.entries(entityMap)) {
    decoded = decoded.replace(new RegExp(entity, 'g'), char);
  }

  // Handle numeric entities
  return decoded.replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
}

/**
 * Normalize Persian text and whitespace
 */
export function normalizeText(text: string): string {
  return text
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/‌/g, ' ') // remove zero-width space
    .replace(/\s+/g, ' ')
    .replace(/\n\s*\n/g, '\n')
    .trim();
}

/**
 * Basic duplicate line filtering (optional)
 */
export function removeDuplicates(text: string): string {
  const lines = text
    .split(/\n+/)
    .map(l => l.trim())
    .filter(Boolean);
  const unique = Array.from(new Set(lines));
  return unique.join('\n');
}

/**
 * Final cleaning pipeline for embedding
 */
export function cleanForEmbedding(raw: string): {
  cleaned: string;
  language: 'fa' | 'en';
} {
  let text = raw || '';
  text = decodeHtmlEntities(text);
  text = normalizeText(text);
  text = removeDuplicates(text);

  const language = detectLanguage(text);
  return { cleaned: text, language };
}
