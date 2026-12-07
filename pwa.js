(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const banner = $('ak-install-banner'), menu = $('ak-install-btn'), dialog = $('ak-install-dialog');
    const nativeButton = $('ak-native-install'), notice = $('ak-install-notice');
    const key = 'ak_install_snooze_until_v1';
    const week = 7 * 86400000;
    let snooze = 0, promptEvent = null, installedHere = false, busy = false, returnFocus = null, noticeTimer;
    try { snooze = Number(localStorage.getItem(key)) || 0; } catch (_) {}
    const standalone = matchMedia('(display-mode: standalone)');
    const minimal = matchMedia('(display-mode: minimal-ui)');
    const installed = () => standalone.matches || minimal.matches || navigator.standalone === true || installedHere;
    const ua = navigator.userAgent || '';
    const apple = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const android = /Android/i.test(ua);
    const embedded = /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Messenger|TikTok|Bytedance|Line\/|Snapchat|Twitter|LinkedInApp|; wv\)|\bwv\b|GSA\/|MicroMessenger/i.test(ua);
    const browser = /SamsungBrowser/i.test(ua) ? 'Samsung Internet' : /EdgiOS|EdgA|Edg\//i.test(ua) ? 'Microsoft Edge' : /FxiOS|Firefox/i.test(ua) ? 'Firefox' : /OPR|Opera|OPT\//i.test(ua) ? 'Opera' : /MiuiBrowser|MiBrowser/i.test(ua) ? 'Mi Browser' : /CriOS|Chrome/i.test(ua) ? 'Chrome' : /Safari/i.test(ua) ? 'Safari' : 'Tarayıcı';
    const siteURL = new URL('./', document.baseURI).href;
    const svg = {
        share:'<path d="M12 16V3m-5 5 5-5 5 5M5 12v8h14v-8"/>',
        more:'<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
        plus:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
        check:'<path d="m5 12 4 4L19 6"/>',
        external:'<path d="M13 4h7v7M20 4l-9 9M10 4H4v16h16v-6"/>',
        download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
        copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>'
    };
    function update() {
        const done = installed();
        menu.hidden = done;
        banner.hidden = done || Date.now() < snooze;
        $('ak-banner-label').textContent = $('ak-menu-install-label').textContent = apple || android || embedded ? 'Ana Ekrana Ekle' : 'Uygulamayı Yükle';
        $('ak-banner-title').textContent = apple || android || embedded ? 'Akıllı Kürsü cebinizde!' : 'Akıllı Kürsü her an elinizin altında!';
        if (done) closeHelp();
        if (dialog.open) nativeButton.hidden = !promptEvent || busy;
    }
    function announce(text) {
        clearTimeout(noticeTimer); notice.textContent = text; notice.hidden = false;
        noticeTimer = setTimeout(() => { notice.hidden = true; }, 7000);
    }
    function closeMenu() {
        $('mobileMenuDropdown').classList.add('hidden');
        $('mobileMenuBtn').setAttribute('aria-expanded','false');
    }
    function closeHelp() {
        if (!dialog.open) return;
        if (typeof dialog.close === 'function') dialog.close(); else { dialog.removeAttribute('open'); focusReturn(); }
    }
    function focusReturn() {
        if (returnFocus && returnFocus.getClientRects().length) returnFocus.focus({preventScroll:true});
        else if (!$('mobileMenuBtn').hidden) $('mobileMenuBtn').focus({preventScroll:true});
        returnFocus = null;
    }
    function steps(items) {
        const list = $('ak-guide-steps'); list.replaceChildren();
        items.forEach(([icon,title,detail], i) => {
            const li = document.createElement('li'); li.className = 'ak-guide-step';
            const pict = document.createElement('span'); pict.className = 'ak-guide-icon'; pict.setAttribute('aria-hidden','true');
            pict.innerHTML = '<svg viewBox="0 0 24 24">'+svg[icon]+'</svg>';
            const wrap = document.createElement('div'); wrap.className = 'ak-step-text';
            const strong = document.createElement('strong'); strong.textContent = `${i+1}. ${title}`;
            const span = document.createElement('span'); span.textContent = detail;
            wrap.append(strong, span); li.append(pict, wrap); list.append(li);
        });
    }
    function showHelp(reason = '') {
        if (installed()) return;
        const title = $('ak-dialog-title'), label = $('ak-device-label'), message = $('ak-dialog-message');
        title.textContent = apple || android || embedded ? 'Ana ekranınıza ekleyin' : 'Bilgisayarınıza yükleyin';
        label.textContent = embedded ? 'Uygulama içi tarayıcı' : (apple ? 'iPhone / iPad' : android ? 'Android' : 'Bilgisayar') + ' · ' + browser;
        const confirm = ['check','Ekle veya Yükle’ye dokunun','Ardından ana ekranınızdan Akıllı Kürsü’yü açabilirsiniz.'];
        let guidance = '', items;
        if (embedded && !promptEvent) {
            guidance = 'Bu uygulamanın içindeki tarayıcı kurulumu desteklemeyebilir. Bağlantıyı normal tarayıcınızda açın.';
            items = [['more','Uygulama menüsünü açın','Üç nokta veya paylaş simgesini bulun.'],['external','Tarayıcıda aç seçeneğini seçin','Bu seçenek yoksa aşağıdaki bağlantıyı kopyalayın ve '+(apple?'Safari':android?'Chrome':'normal tarayıcınız')+' adres çubuğuna yapıştırın.'],['plus','Ana Ekrana Ekle’ye dokunun','Açılan Akıllı Kürsü sayfasındaki kurulum düğmesini kullanın.']];
        } else if (apple) {
            let detail = browser === 'Safari' ? 'Safari araç çubuğundaki kare ve yukarı ok simgesine dokunun. Gerekirse Daha Fazla (…) menüsünü açın.' : 'Tarayıcınızın paylaş simgesini veya menüsündeki Paylaş seçeneğini bulun.';
            guidance = 'iPhone ve iPad’de son onayı siz verirsiniz. Ana Ekrana Ekle seçeneği yoksa Safari’de açmayı deneyin.';
            items = [['share','Paylaş menüsünü açın',detail],['plus','Ana Ekrana Ekle’yi seçin','Paylaş menüsünde aşağı kaydırın. Gerekirse seçenekleri düzenleyin.'],['check','Ekle’ye dokunun','Web Uygulaması Olarak Aç seçeneği görünüyorsa etkin bırakın.']];
        } else if (android) {
            const first = browser === 'Samsung Internet' ? 'Alt taraftaki menüyü (☰) veya adres çubuğundaki yükleme simgesini bulun.' : 'Tarayıcınızın üç nokta ya da menü simgesine dokunun.';
            items = [['more','Tarayıcı menüsünü açın',first],['plus','Ana ekrana ekle veya Yükle’yi seçin','Varsa Uygulamayı yükle seçeneğini tercih edin. Bazı tarayıcılar yalnızca kısayol ekler.'],confirm];
        } else {
            items = [['download','Adres çubuğuna bakın','Yükleme simgesi varsa tıklayın.'],['more','Alternatif: tarayıcı menüsü','Uygulamalar, Yükle veya Bu siteyi uygulama olarak yükle seçeneklerini arayın.'],['check','Yüklemeyi onaylayın','Tarayıcınız desteklemiyorsa Chrome veya Edge ile deneyebilirsiniz.']];
        }
        message.textContent = [reason,guidance].filter(Boolean).join(' '); message.hidden = !message.textContent;
        steps(items); nativeButton.hidden = !promptEvent || busy;
        $('ak-copy-status').textContent = ''; $('ak-manual-link').hidden = true;
        if (!dialog.open) {
            if (typeof dialog.showModal === 'function') dialog.showModal();
            else { dialog.setAttribute('open',''); $('ak-dialog-close').focus(); }
        }
    }
    async function startInstall(event) {
        if (busy || installed()) return;
        if (!dialog.open) returnFocus = event?.currentTarget || $('ak-banner-install');
        closeMenu();
        if (!promptEvent) { showHelp(); return; }
        const deferred = promptEvent; promptEvent = null; busy = true;
        $('ak-banner-install').disabled = true; nativeButton.disabled = true;
        try {
            // Invoke synchronously in this click before awaiting anything.
            await deferred.prompt();
            const choice = await deferred.userChoice;
            if (choice?.outcome === 'accepted') {
                closeHelp();
                if (!installed()) announce('Yükleme isteği onaylandı. Tamamlandığında ana ekranınızı kontrol edin.');
            } else if (!installed()) showHelp('Yükleme tamamlanmadı. İsterseniz aşağıdaki adımları kullanabilirsiniz.');
        } catch (_) { showHelp('Otomatik yükleme penceresi açılamadı. Aşağıdaki adımları izleyin.'); }
        finally { busy = false; $('ak-banner-install').disabled = false; nativeButton.disabled = false; update(); }
    }
    $('ak-banner-install').addEventListener('click',startInstall);
    menu.addEventListener('click',startInstall);
    nativeButton.addEventListener('click',startInstall);
    $('ak-banner-dismiss').addEventListener('click', () => {
        snooze = Date.now() + week;
        try { localStorage.setItem(key,String(snooze)); } catch (_) {}
        update(); announce('Kurulum önerisi gizlendi. Menüden istediğiniz zaman yeniden açabilirsiniz.');
    });
    $('ak-dialog-close').addEventListener('click',closeHelp);
    $('ak-dialog-done').addEventListener('click',closeHelp);
    dialog.addEventListener('close',focusReturn);
    dialog.addEventListener('click',e => { if (e.target === dialog) closeHelp(); });
    $('ak-copy-link').addEventListener('click',async () => {
        const status = $('ak-copy-status'), input = $('ak-manual-link');
        try {
            if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
            await navigator.clipboard.writeText(siteURL);
            status.textContent = 'Bağlantı kopyalandı. Tarayıcınıza yapıştırabilirsiniz.';
        } catch (_) {
            input.value = siteURL; input.hidden = false; input.focus(); input.select();
            let copied = false; try { copied = document.execCommand('copy'); } catch (_) {}
            status.textContent = copied ? 'Bağlantı kopyalandı.' : 'Seçili bağlantıyı uzun basarak veya kopyalama komutuyla kopyalayın.';
        }
    });
    window.addEventListener('beforeinstallprompt',e => { e.preventDefault(); promptEvent = e; update(); });
    window.addEventListener('appinstalled',() => { promptEvent = null; installedHere = true; update(); announce('Akıllı Kürsü yüklendi. Ana ekranınızdan açabilirsiniz.'); });
    [standalone,minimal].forEach(m => { if(m.addEventListener) m.addEventListener('change',update); else m.addListener?.(update); });
    window.addEventListener('pageshow',update);
    document.addEventListener('visibilitychange',() => { if (!document.hidden) update(); });
    update();
    if ('serviceWorker' in navigator && window.isSecureContext) {
        navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'}).then(reg => {
            let lastCheck = Date.now();
            const check = () => { if (!document.hidden && navigator.onLine && Date.now()-lastCheck > 300000) { lastCheck=Date.now(); reg.update().catch(()=>{}); } };
            document.addEventListener('visibilitychange',check); window.addEventListener('online', () => { lastCheck=Date.now(); reg.update().catch(()=>{}); });
        }).catch(error => console.warn('PWA kaydı başarısız:',error));
    }
})();
