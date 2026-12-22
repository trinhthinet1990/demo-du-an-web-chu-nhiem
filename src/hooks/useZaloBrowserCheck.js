import { useMemo } from 'react'

/**
 * Phát hiện trình duyệt nhúng (WebView) của Zalo để hiển thị hướng dẫn
 * mở bằng Chrome/Safari khi đăng nhập Google OAuth.
 */
export function useZaloBrowserCheck() {
  return useMemo(() => {
    if (typeof navigator === 'undefined') return false
    return /zalo/i.test(navigator.userAgent || '')
  }, [])
}
