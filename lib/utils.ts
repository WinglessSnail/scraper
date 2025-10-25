import fs from 'fs';
import path from 'path';

/**
 * Generate a unique folder name based on the job name/domain
 * If the name already exists, append a number
 */
export function generateUniqueFolderName(baseName: string, parentDir: string): string {
  const sanitizedName = sanitizeFolderName(baseName);
  let folderName = sanitizedName;
  let counter = 1;

  while (fs.existsSync(path.join(parentDir, folderName))) {
    folderName = `${sanitizedName}-${counter}`;
    counter++;
  }

  return folderName;
}

/**
 * Generate a unique collection name for Qdrant
 * If the collection already exists, append a number
 */
export function generateUniqueCollectionName(
  baseName: string,
  existingCollections: string[]
): string {
  const sanitizedName = sanitizeCollectionName(baseName);
  let collectionName = sanitizedName;
  let counter = 1;

  while (existingCollections.includes(collectionName)) {
    collectionName = `${sanitizedName}-${counter}`;
    counter++;
  }

  return collectionName;
}

/**
 * Sanitize folder name to be filesystem-safe
 */
function sanitizeFolderName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 50); // Limit length
}

/**
 * Sanitize collection name to be Qdrant-safe
 */
function sanitizeCollectionName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 50); // Limit length
}

/**
 * Extract domain name from URL for folder naming
 */
export function extractDomainName(url: string): string {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname.replace('www.', '');
  } catch {
    return 'unknown-domain';
  }
}
