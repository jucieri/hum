export function registerPwa(): void {
  if (
    import.meta.env.PROD &&
    import.meta.env.MODE !== 'single' &&
    import.meta.env.MODE !== 'wechat' &&
    'serviceWorker' in navigator
  ) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('./sw.js').catch(() => {
        /* Offline installation is optional. */
      });
    });
  }
}
