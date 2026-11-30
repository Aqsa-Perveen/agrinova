// Helpers for user-uploaded photos. Photos are stored on the record as data URLs,
// so they survive a refresh, a sign-out and every page that reads the record.
export const MAX_PHOTOS = 6;

// Only these formats can be decoded and re-encoded in the browser.
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Anything we render as an <img> goes through this check first. Uploads are stored
// as re-encoded JPEG data URLs; stock photos are site-relative paths.
const SAFE = /^(data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|https?:\/\/[^\s"'<>]+|\.{0,2}\/[^\s"'<>]+)$/;

export const isSafePhoto = (src) => typeof src === 'string' && src.length > 0 && SAFE.test(src);

// A record may hold one photo or many, depending on how the form submitted it.
export const photosFrom = (value) => {
  const list = Array.isArray(value) ? value : value ? [value] : [];
  return list.filter(isSafePhoto);
};

// First uploaded photo (the cover), or the stock crop/provider photo when none was added.
export const photoOf = (record, fallback = '') => {
  const list = photosFrom(record?.photos);
  return list[0] || fallback;
};

// Every uploaded photo, or a one-item list with the stock photo as a fallback.
export const galleryOf = (record, fallback = '') => {
  const list = photosFrom(record?.photos);
  if (list.length) return list;
  return isSafePhoto(fallback) ? [fallback] : [];
};
