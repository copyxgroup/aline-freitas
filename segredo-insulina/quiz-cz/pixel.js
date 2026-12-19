(function () {
  var PIXEL_ID = "989448883965506";
  var CHECKOUT_STEP = "27_checkout";
  var CHECKOUT_VALUE = 197;
  var CHECKOUT_CURRENCY = "CZK";
  var CHECKOUT_NAME = "Tajemství inzulínu";

  // Base code do Meta Pixel
  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return;
    n = f.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    };
    if (!f._fbq) f._fbq = n;
    n.push = n;
    n.loaded = !0;
    n.version = "2.0";
    n.queue = [];
    t = b.createElement(e);
    t.async = !0;
    t.src = v;
    s = b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t, s);
  }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");

  window.fbq("init", PIXEL_ID);

  // Não dispara eventos em bots, crawlers nem em navegadores automatizados
  if (typeof window.esBot === "function" && window.esBot()) return;

  var lastStepKey = null;
  var checkoutSent = false;

  function track(name, params) {
    try {
      window.fbq("track", name, params || {});
    } catch (e) { /* pixel bloqueado: não quebra o quiz */ }
  }

  // Entrada direta em uma etapa (`?page=N`) não deve contar a capa como visita.
  function isDeepLink() {
    try {
      var page = parseInt(new URLSearchParams(location.search).get("page"), 10);
      return Number.isFinite(page) && page > 1;
    } catch (e) { return false; }
  }

  function firePageView(stepKey) {
    var params = { step: stepKey };
    if (stepKey === "00_entrada_anuncio") params.page = "quiz_entry";
    track("PageView", params);
  }

  function fireInitiateCheckout() {
    if (checkoutSent) return;
    checkoutSent = true;
    track("InitiateCheckout", {
      value: CHECKOUT_VALUE,
      currency: CHECKOUT_CURRENCY,
      content_name: CHECKOUT_NAME,
      content_type: "product",
      content_ids: ["cz-quiz-plan"],
      num_items: 1
    });
  }

  // Cada passo do quiz chama window.trackStep(stepKey). Interceptamos para
  // gerar PageView por etapa e InitiateCheckout no clique de compra.
  var originalTrackStep = window.trackStep;
  window.trackStep = function (stepKey, funnelName) {
    var result;
    if (typeof originalTrackStep === "function") {
      result = originalTrackStep.apply(this, arguments);
    }
    if (!stepKey) return result;

    if (stepKey === CHECKOUT_STEP) {
      fireInitiateCheckout();
    } else if (stepKey === "00_entrada_anuncio" && isDeepLink()) {
      lastStepKey = stepKey;
    } else if (stepKey !== lastStepKey) {
      lastStepKey = stepKey;
      firePageView(stepKey);
    }
    return result;
  };

  // Rede de segurança: se algum botão de compra for clicado sem passar pelo
  // trackStep (ex.: link direto de checkout), ainda assim dispara o evento.
  document.addEventListener("click", function (event) {
    var target = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (!target) return;
    var href = target.getAttribute("href") || "";
    if (/payt\.com\.br|checkout\.|stripe\.com/i.test(href)) fireInitiateCheckout();
  }, true);
})();
