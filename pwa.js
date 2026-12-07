(() => {
    'use strict';
    const btn = document.getElementById('ak-install-btn');
    const help = document.getElementById('ak-install-help');
    let promptEvent = null;
    const standalone = matchMedia('(display-mode: standalone)');
    const installed = () => standalone.matches || navigator.standalone === true;
    function update() { btn.hidden = installed(); if (installed()) help.hidden = true; }
    update();
    standalone.addEventListener?.('change', update);
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptEvent = e; update(); });
    window.addEventListener('appinstalled', () => { promptEvent = null; btn.hidden = true; help.hidden = true; });
    btn.addEventListener('click', async () => {
        if (promptEvent) {
            const deferred = promptEvent;
            promptEvent = null;
            try { await deferred.prompt(); const choice = await deferred.userChoice; if (choice.outcome === 'accepted') help.hidden = true; } catch (_) { showHelp(); }
        } else showHelp();
    });
    function showHelp() {
        const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        help.textContent = apple ? 'Safari’de Paylaş düğmesine dokunun, ardından Ana Ekrana Ekle seçeneğini seçin.' : 'Tarayıcı menüsünden Uygulamayı yükle veya Ana ekrana ekle seçeneğini kullanın. Masaüstünde adres çubuğundaki yükleme simgesine de tıklayabilirsiniz.';
        help.hidden = false;
    }
    if ('serviceWorker' in navigator && window.isSecureContext) {
        navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'}).then(reg => {
            let lastCheck = Date.now();
            document.addEventListener('visibilitychange', () => {
                if (!document.hidden && navigator.onLine && Date.now() - lastCheck > 300000) { lastCheck = Date.now(); reg.update().catch(() => {}); }
            });
        }).catch(error => console.warn('PWA kaydı başarısız:', error));
    }
})();
