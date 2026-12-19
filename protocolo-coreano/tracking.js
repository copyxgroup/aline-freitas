(function () {
  const SUPABASE_URL = "https://wayljwqudpqmgjvzdlpb.supabase.co";
  const ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndheWxqd3F1ZHBxbWdqdnpkbHBiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg1NDg5MzIsImV4cCI6MjA5NDEyNDkzMn0.Z1YVfoDP_mp4crxvdW5DAMCCqeruCIF30NKl-cb_8FY";
  const FUNNEL = "KOREA_BR";
  const BOT_RE = /facebookexternalhit|facebookcatalog|facebot|meta-external|googlebot|google-inspectiontool|adsbot-google|mediapartners-google|bingbot|yandexbot|duckduckbot|baiduspider|tiktokbot|bytespider|bytedance|twitterbot|linkedinbot|pinterest|whatsapp|telegrambot|slackbot|discordbot|lighthouse|gtmetrix|pagespeed|pingdom|uptimerobot|headlesschrome|phantomjs|puppeteer|playwright|selenium|crawler|spider|bot\/|http-client|curl\/|wget\/|adsbot|adbot|pixelbot|adstxt/i;
  window.esBot = function () {
    return typeof navigator === "undefined" || navigator.webdriver || BOT_RE.test(navigator.userAgent || "");
  };
  if (window.esBot()) {
    window.trackStep = function () { return Promise.resolve(); };
    return;
  }

  function sessionId() {
    try {
      const params = new URLSearchParams(location.search);
      const supplied = params.get("sid");
      if (supplied) localStorage.setItem("korea_br_session_id", supplied);
      let id = localStorage.getItem("korea_br_session_id");
      if (!id) {
        id = crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
          const r = Math.random() * 16 | 0;
          return (c === "x" ? r : (r & 3 | 8)).toString(16);
        });
        localStorage.setItem("korea_br_session_id", id);
      }
      return id;
    } catch (_) {
      return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }
  }

  function readUtm(name) {
    try {
      const incoming = new URLSearchParams(location.search).get(name);
      if (incoming) localStorage.setItem(`korea_br_${name}`, incoming);
      return localStorage.getItem(`korea_br_${name}`) || null;
    } catch (_) { return null; }
  }

  function safePageUrl() {
    const url = new URL(location.href);
    const safe = new URLSearchParams();
    for (const key of ["utm_source", "utm_campaign"]) {
      const value = new URLSearchParams(location.search).get(key);
      if (value) safe.set(key, value);
    }
    return `${url.origin}${url.pathname}${safe.size ? `?${safe}` : ""}`;
  }

  function firePixelEvent(stepKey, funnelName) {
    const meta = typeof window.fbq === "function";
    const tiktok = window.ttq && typeof window.ttq.track === "function";
    const funnel = funnelName || FUNNEL;

    if (stepKey === "24_analise" || stepKey === "25_resultado") {
      if (window.__koreaQuizCompleted) return;
      window.__koreaQuizCompleted = true;
      if (meta) {
        window.fbq("track", "CompleteRegistration", {
          content_name: "quiz_finalizado",
          status: true
        });
      }
      if (tiktok) {
        window.ttq.track("CompleteRegistration", {
          content_type: "product",
          content_id: funnel,
          description: "quiz_finalizado"
        });
      }
      return;
    }

    if (stepKey === "29_initiate_checkout") {
      if (window.__koreaCheckoutFired) return;
      window.__koreaCheckoutFired = true;
      if (meta) {
        window.fbq("track", "InitiateCheckout", {
          content_name: funnel,
          content_category: "quiz",
          value: 37.0,
          currency: "BRL"
        });
      }
      if (tiktok) {
        window.ttq.track("InitiateCheckout", {
          contents: [{
            content_id: funnel,
            content_type: "product",
            content_name: "Protocolo Coreano"
          }],
          value: 37.0,
          currency: "BRL"
        });
      }
      return;
    }

    if (meta) {
      window.fbq("trackCustom", "QuizStep", {
        step: stepKey.slice(0, 2),
        step_key: stepKey,
        funnel: funnel
      });
    }
  }

  window.trackStep = function (stepKey, funnelName) {
    if (!stepKey) return Promise.resolve();
    firePixelEvent(stepKey, funnelName);
    return fetch(`${SUPABASE_URL}/rest/v1/quiz_tracking`, {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        "apikey": ANON_KEY,
        "Authorization": `Bearer ${ANON_KEY}`,
        "Prefer": "return=minimal"
      },
      body: JSON.stringify({
        session_id: sessionId(),
        step_key: stepKey,
        funnel_name: funnelName || FUNNEL,
        utm_source: readUtm("utm_source"),
        utm_campaign: readUtm("utm_campaign"),
        device_type: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "Mobile" : "Desktop",
        page_url: safePageUrl()
      })
    }).then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    }).catch(error => console.warn("[KOREA_BR tracking]", error));
  };

  window.addEventListener("load", function () {
    window.trackStep("00_entrada_anuncio", FUNNEL);
  }, { once: true });
})();
