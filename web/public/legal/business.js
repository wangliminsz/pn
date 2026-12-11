(function () {
  var business = {
    productName: 'proNotify',
    legalName: 'Ant Global Property Co., Ltd.',
    contactName: 'Daisy Chan',
    address: 'Interchange 21 Building, 399 Sukhumvit Road, Khlong Toei Nuea, Watthana, Bangkok 10110',
    phone: '+66 095 963 6888',
    email: 'antglobalproperty3@gmail.com',
    website: 'https://pronotify.site',
    hours: 'Monday-Friday, 09:00-18:00 (ICT)',
    taxId: '0105561199314'
  };

  function setAll(selector, value) {
    if (value === undefined || value === null || value === '') return;
    document.querySelectorAll(selector).forEach(function (el) {
      el.textContent = value;
    });
  }

  function applyBusiness() {
    document.querySelectorAll('[data-biz]').forEach(function (el) {
      var key = el.getAttribute('data-biz');
      if (business[key]) el.textContent = business[key];
    });
    document.querySelectorAll('[data-biz-email]').forEach(function (el) {
      el.setAttribute('href', 'mailto:' + business.email);
      el.textContent = business.email;
    });
  }

  function applyPlan(data) {
    data = data || {};
    var currency = String(data.currency || 'THB').toUpperCase();
    var minor = Number(data.amount_minor);
    var amount = isFinite(minor) && minor > 0
      ? minor / 100
      : Number(data.amount != null ? data.amount : data.amount_thb);
    if (!isFinite(amount) || amount <= 0) return;

    var symbol = data.currency_symbol || (currency === 'THB' ? '฿' : currency === 'USD' ? '$' : '');
    var price = symbol + amount.toLocaleString('en-US') + ' ' + currency;
    var days = Number(data.renew_days) > 0 ? Number(data.renew_days) : 365;
    var isCreem = String(data.provider || '').toLowerCase() === 'creem';
    var method = data.payment_method || (isCreem ? 'Creem secure checkout' : 'PromptPay QR');
    var provider = isCreem ? 'Creem' : 'PromptPay';
    var currencyName = currency === 'THB' ? 'Thai Baht (THB)' : currency === 'USD' ? 'US Dollar (USD)' : currency;
    var currencyShort = currency === 'THB' ? 'Thai Baht' : currency === 'USD' ? 'US Dollar' : currency;

    setAll('[data-plan-price]', price);
    setAll('[data-plan-term]', days + ' days');
    setAll('[data-plan-term-adj]', days + '-day');
    setAll('[data-plan-days]', String(days));
    setAll('[data-payment-method]', method);
    setAll('[data-payment-provider]', provider);
    setAll('[data-currency-name]', currencyName);
    setAll('[data-currency-short]', currencyShort);
    setAll('[data-currency-code]', currency);

    var trialMode = data.signup_require_payment === false;
    var trialDays = Number(data.signup_trial_days) > 0 ? Number(data.signup_trial_days) : 14;
    document.querySelectorAll('[data-trial-only]').forEach(function (el) {
      el.hidden = !trialMode;
    });
    setAll('[data-trial-days]', String(trialDays));
  }

  function loadPlan() {
    if (typeof fetch !== 'function') return;
    fetch('/api/tenant/payment/public_config/', {
      headers: { Accept: 'application/json' },
      cache: 'no-store'
    })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (json) {
        if (!json) return;
        applyPlan(json.data || json);
      })
      .catch(function () {
        /* 保留静态默认值(THB/PromptPay) */
      });
  }

  function apply() {
    applyBusiness();
    loadPlan();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apply);
  } else {
    apply();
  }
})();
