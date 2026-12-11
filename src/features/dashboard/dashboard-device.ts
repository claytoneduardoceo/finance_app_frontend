export function isDesktopDevice() {
  if (typeof navigator === 'undefined') return true

  const hints = 'userAgentData' in navigator ? navigator.userAgentData : undefined
  if (hints && typeof hints === 'object' && 'mobile' in hints && hints.mobile === true) return false
  if (/Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(navigator.userAgent)) return false
  return !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}
