const nav = typeof navigator !== 'undefined' ? navigator : null;
const ua = nav?.userAgent || '';

const isAndroid = /android/i.test(ua);
const isIOS =
  /iphone|ipad|ipod/i.test(ua) ||
  (/macintosh/i.test(ua) && (nav?.maxTouchPoints || 0) > 1);
const isChrome = /chrome|crios|chromium/i.test(ua) && !/edg|opr|samsungbrowser/i.test(ua);
const isSafari =
  /safari/i.test(ua) && !/chrome|crios|chromium|android/i.test(ua) && !isChrome;

export const needsSafariFixes = isSafari || isIOS;

export { isSafari, isIOS, isChrome, isAndroid };
