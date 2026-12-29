'use strict';
/* RozKhabarAI — ADS CONFIG: ek hi jagah (single source of truth).
   Prince: AdSense/AdMob IDs sirf ISI file mein daalni hain, aur kahin nahi.
   AdSense publisher ID mil gaya hai (2026-12-22), site live hai aur
   Dhiraj ke relaunch order par adsense.enabled:true hai (AdSense review
   approval pending tak slot blank reh sakta hai). Fake/demo ID kabhi nahi.
   APNE ADS PAR KABHI CLICK NAHI karna — Google account band kar deta hai.

   Fail-closed rule: enabled:true tabhi kaam karega jab ID ka format bilkul
   sahi ho. Khaali/galat/placeholder (XXXX) ID = ads OFF, chahe enabled
   true hi kyun na ho. Consent + eligibility gates live.js mein alag se
   lage hain (rkAdsOn / rkAdSlot) — config ON hona hi kaafi nahi hai.

   Load order (coordinator wiring): ye file live.js ke BAAD aur app.js se
   PEHLE load ho, tabhi neeche wala RK_ADS sync live.js ke default OFF ko
   validated config se badlega. Pehle load hui to live.js OFF kar dega —
   woh bhi safe hai (fail-closed), bas ads nahi chalenge. */
window.RK_ADS_CONFIG = {
  /* Web ads (Google AdSense). publisherId format: ca-pub- ke baad 16 digit.
     Slot IDs mil gayi (2026-12-22): feed = RozKhabarAI Feed in-feed unit,
     article/tools = RozKhabarAI Display unit (ek hi display unit dono
     jagah). formats mein har unit ke asli data-ad-* attributes hain. */
  adsense: {
    enabled: true, /* Dhiraj relaunch order 2026-12-22: ads ON (approval pending tak blank) */
    publisherId: 'ca-pub-2389005256908831',
    slots: { feed: '7283056503', article: '3403346235', tools: '3403346235' },
    formats: {
      feed: { format: 'fluid', layoutKey: '-fb+5w+4e-db+86' },
      article: { format: 'auto', fullWidthResponsive: true },
      tools: { format: 'auto', fullWidthResponsive: true }
    }
  },
  /* App ads (Google AdMob, sirf native Android app ke liye).
     appId format: ca-app-pub-<16 digit>~<10 digit>  (~ wala = App ID)
     units format: ca-app-pub-<16 digit>/<10 digit>  (/ wala = ad unit ID)
     Unit ka publisher hissa appId se match karna chahiye. */
  admob: {
    enabled: false, /* unit IDs mil gaye, relaunch + plugin + Prince approval tak OFF */
    appId: 'ca-app-pub-2389005256908831~4121531530',
    units: { banner: 'ca-app-pub-2389005256908831/1784665316', native: 'ca-app-pub-2389005256908831/3929959843', interstitial: 'ca-app-pub-2389005256908831/8121495450', rewarded: 'ca-app-pub-2389005256908831/1767840097' }
  },
  /* Sponsor entries (direct sponsor, Google ads se alag).
     Entry format: { id:'koi-unique-naam', title:'Sponsor ka naam',
       url:'https://sponsor-ki-site.example', startsAt:'2027-01-01',
       endsAt:'2027-01-31', active:true }
     Sirf https URL chalega. Galat entry apne aap ignore ho jayegi. */
  sponsor: {
    enabled: true, /* main app feed sponsor; entry na ho to kuch nahi dikhta. Standalone article page ka sponsor banner make_seo_pages.mjs mein hai */
    /* Creator/brand aaye to entry yahan daalo, code chhune ki zaroorat nahi:
       { id:'creator-naam', title:'Creator/Brand ka naam', body:'Ek line',
         image:'https://.../banner.jpg', url:'https://instagram.com/page',
         cta:'Page dekho', startsAt:'2026-12-24', endsAt:'2027-01-24', active:true } */
    entries: []
  },
  /* Adsterra: banner/native har sponsor slot par (rk-v204).
     Prince order 2026-12-29 09:50: SAARE format har jagah chalu karo —
     Popunder + Social Bar bhi, woh baad mein khud customize karega.
     popunderSrc/socialBarSrc mein dashboard (Popunder_1 / SocialBar_1)
     ke code ka exact script src daalna hai; khaali = woh format OFF
     (fail-closed, guess kiya hua URL kabhi nahi). */
  adsterra: {
    enabled: true,
    popunderSrc: '' /* AdSense policy fix 2026-12-29 Prince: popunder band */,
    socialBarSrc: '' /* AdSense policy fix 2026-12-29 Prince: social bar band */,
    nativeKey: '852fa0f26f015009d593788aa697e460',
    banner300x250: '55c4b7b51a4ed3bd63c3e714e85be4e0',
    banner728x90: 'b78188fc13b08a787ba01d512a7e17a6',
    banner320x50: '9436cd08c553f7d38b2d4b5dade22ab8',
    banner468x60: 'c83456357a5ca1ee3e0c3d0065eb85cc',
    banner160x300: '0cf12d9c35bd548265111122d3c651cf',
    banner160x600: 'aed933caca345aaf3c373291e62dbacf'
  },
  /* Adcash (Prince 2026-12-29): sirf Display banner 300x250.
     Popunder/interstitial bilkul nahi. Adult OFF rakha gaya hai;
     betting/adult/dating band ka confirm Adcash support se 29 Dec 2026 ko mil gaya (is website ke liye). */
  adcash: {
    enabled: true,
    zone300x250: '12608818'
  },
  contactEmail: 'contact@rozkhabarai.store'
};

/* ---- Validation (fail-closed) ---- */
(function () {
  var DEMO_PUBLISHER = '3940256099942544'; /* Google demo IDs — production mein kabhi nahi */
  function isStr(v) { return typeof v === 'string'; }
  function noPlaceholder(v) { return isStr(v) && !/X{4,}/.test(v) && v.indexOf(DEMO_PUBLISHER) === -1; }

  function validAdsensePublisher(id) {
    return noPlaceholder(id) && /^ca-pub-\d{16}$/.test(id);
  }
  function validSlotId(id) {
    return noPlaceholder(id) && /^\d{10}$/.test(id);
  }
  function validAdmobAppId(id) {
    return noPlaceholder(id) && /^ca-app-pub-\d{16}~\d{10}$/.test(id);
  }
  function validAdmobUnit(id, appId) {
    if (!noPlaceholder(id) || !/^ca-app-pub-\d{16}\/\d{10}$/.test(id)) return false;
    if (validAdmobAppId(appId)) {
      /* unit ka publisher hissa appId ke publisher hisse se match kare */
      return id.split('/')[0] === appId.split('~')[0];
    }
    return true;
  }
  function validSponsorEntry(e) {
    if (!e || typeof e !== 'object') return false;
    if (!isStr(e.id) || !e.id.trim()) return false;
    if (!isStr(e.title) || !e.title.trim()) return false;
    if (!isStr(e.url) || !/^https:\/\/[^\s]+$/.test(e.url)) return false;
    if (e.active !== true && e.active !== false) return false;
    var s = Date.parse(e.startsAt), en = Date.parse(e.endsAt);
    return isFinite(s) && isFinite(en) && en >= s;
  }

  /* Pure validator: koi bhi config object do, hamesha safe result milega.
     Kuch bhi galat/khaali = woh hissa OFF. */
  window.rkValidateAdsConfig = function (cfg) {
    var out = { web: false, app: false, sponsor: false, sponsorEntries: [], errors: [] };
    if (!cfg || typeof cfg !== 'object') { out.errors.push('config missing'); return out; }

    var a = cfg.adsense || {};
    if (a.enabled === true) {
      var slots = a.slots || {};
      var slotsOk = ['feed', 'article', 'tools'].every(function (k) { return validSlotId(slots[k]); });
      if (!validAdsensePublisher(a.publisherId)) out.errors.push('adsense publisherId khaali/galat hai — web ads OFF');
      else if (!slotsOk) out.errors.push('adsense slots khaali/galat hain — web ads OFF');
      else out.web = true;
    }

    var m = cfg.admob || {};
    if (m.enabled === true) {
      var units = m.units || {};
      var unitsOk = ['banner', 'native', 'interstitial'].every(function (k) { return validAdmobUnit(units[k], m.appId); }) && (!units.rewarded || validAdmobUnit(units.rewarded, m.appId));
      if (!validAdmobAppId(m.appId)) out.errors.push('admob appId khaali/galat hai — app ads OFF');
      else if (!unitsOk) out.errors.push('admob units khaali/galat/mismatch hain — app ads OFF');
      else out.app = true;
    }

    var sp = cfg.sponsor || {};
    if (sp.enabled === true) {
      var entries = Array.isArray(sp.entries) ? sp.entries : [];
      out.sponsorEntries = entries.filter(validSponsorEntry);
      if (out.sponsorEntries.length !== entries.length) out.errors.push('kuch sponsor entries galat thi — ignore kar di gayi');
      out.sponsor = out.sponsorEntries.some(function (e) { return e.active === true; });
    }
    return out;
  };

  /* Config ko runtime par badla nahi ja sakta (koi script enabled flip na kare).
     ID badalni ho to isi file ko edit karke rebuild karo. */
  function deepFreeze(o) {
    if (o && typeof o === 'object') { Object.keys(o).forEach(function (k) { deepFreeze(o[k]); }); Object.freeze(o); }
    return o;
  }
  deepFreeze(window.RK_ADS_CONFIG);

  /* live.js ke RK_ADS switches ko validated config se sync karo.
     Default config mein sab OFF hai, isliye RK_ADS {web:false, app:false} hi rahega.
     Consent + eligibility gates iske upar alag se lage rehte hain. */
  var v = window.rkValidateAdsConfig(window.RK_ADS_CONFIG);
  window.RK_ADS = { web: v.web === true, app: v.app === true };
  window.RK_ADS_VALIDATION = v;

  /* AdSense script loader: enabled:true + teeno slot ID valid + reader ne
     ads withdraw na kiye hon (rkConsentAds opt-out) tab load hota hai.
     CSP (build_restart.py index head) mein pagead2/googlesyndication/
     doubleclick allowed hona zaroori hai, warna browser loader block karega. */
  window.rkLoadAdsense = function () {
    var cfg = window.RK_ADS_CONFIG;
    if (!cfg || !window.rkValidateAdsConfig(cfg).web) return false;
    if (typeof window.rkConsentAds === 'function' && !window.rkConsentAds()) return false;
    if (document.querySelector('script[data-rk-adsense]')) return true;
    var el = document.createElement('script');
    el.async = true;
    el.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + cfg.adsense.publisherId;
    el.crossOrigin = 'anonymous';
    el.setAttribute('data-rk-adsense', '1');
    document.head.appendChild(el);
    return true;
  };
})();
