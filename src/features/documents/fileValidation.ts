import { ru } from '@/i18n/ru';

export const MAX_SCAN_BYTES = 12 * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png']);
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png'];

export function isAllowedImageFile(file: File): boolean {
  if (ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    return true;
  }
  const lowerName = file.name.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
}

export function validateScanFile(file: File, otherFile?: File | null): string | null {
  if (!isAllowedImageFile(file)) {
    return ru.documents.upload.invalidFormat;
  }
  if (file.size > MAX_SCAN_BYTES) {
    return ru.documents.upload.fileTooLarge;
  }
  if (
    otherFile &&
    otherFile.name === file.name &&
    otherFile.size === file.size &&
    otherFile.lastModified === file.lastModified
  ) {
    return ru.documents.upload.duplicateFile;
  }
  return null;
}

export function formatBytesMb(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(mb >= 10 ? 1 : 2)} MB`;
}
