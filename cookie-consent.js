(function () {
  "use strict";

  var STORAGE_KEY = "cookie_consent_v1";
  var CONSENT_VERSION = 1;
  var CONSENT_MAX_AGE = 365 * 24 * 60 * 60 * 1000;
  var OPTIONAL_CATEGORIES = ["analytics", "marketing"];
  var state = readConsent();
  var lastFocusedElement = null;

  function normalizeConsent(value) {
    if (!value || value.version !== CONSENT_VERSION) return null;
    if (typeof value.timestamp !== "number") return null;
    if (Date.now() - value.timestamp > CONSENT_MAX_AGE) return null;

    return {
      version: CONSENT_VERSION,
      necessary: true,
      analytics: value.analytics === true,
      marketing: value.marketing === true,
      choice: typeof value.choice === "string" ? value.choice : "custom",
      timestamp: value.timestamp,
    };
  }

  function readConsent() {
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      var consent = saved ? normalizeConsent(JSON.parse(saved)) : null;
      if (saved && !consent) localStorage.removeItem(STORAGE_KEY);
      return consent;
    } catch (error) {
      return null;
    }
  }

  function hasWithdrawnPermission(previous, next) {
    return Boolean(
      previous &&
        OPTIONAL_CATEGORIES.some(function (category) {
          return previous[category] && !next[category];
        }),
    );
  }

  function storeConsent(choice, categories) {
    var previous = state;
    state = {
      version: CONSENT_VERSION,
      necessary: true,
      analytics: categories.analytics === true,
      marketing: categories.marketing === true,
      choice: choice,
      timestamp: Date.now(),
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      // Выбор действует в рамках текущей страницы даже при блокировке хранилища.
    }

    closeSettings();
    banner.hidden = true;
    if (banner.contains(document.activeElement)) document.activeElement.blur();
    activateAllowedScripts();
    document.dispatchEvent(
      new CustomEvent("cookieconsent:change", { detail: getPublicConsent() }),
    );

    if (hasWithdrawnPermission(previous, state)) {
      window.location.reload();
    }
  }

  function getPublicConsent() {
    if (!state) return null;
    return {
      version: state.version,
      necessary: true,
      analytics: state.analytics,
      marketing: state.marketing,
      choice: state.choice,
      timestamp: state.timestamp,
    };
  }

  function activateAllowedScripts() {
    if (!state) return;

    document
      .querySelectorAll(
        'script[type="text/plain"][data-cookie-category]:not([data-cookie-activated])',
      )
      .forEach(function (placeholder) {
        var category = placeholder.getAttribute("data-cookie-category");
        if (category !== "necessary" && !state[category]) return;

        var script = document.createElement("script");
        Array.prototype.slice.call(placeholder.attributes).forEach(function (attribute) {
          if (
            attribute.name !== "type" &&
            attribute.name !== "data-cookie-category" &&
            attribute.name.indexOf("data-src") !== 0
          ) {
            script.setAttribute(attribute.name, attribute.value);
          }
        });

        if (placeholder.hasAttribute("data-src")) {
          script.src = placeholder.getAttribute("data-src");
        } else {
          script.text = placeholder.textContent;
        }

        placeholder.setAttribute("data-cookie-activated", "true");
        placeholder.parentNode.insertBefore(script, placeholder.nextSibling);
      });
  }

  document.body.insertAdjacentHTML(
    "beforeend",
    '<section class="cc-banner" id="cc-banner" aria-label="Согласие на использование cookie" hidden>' +
      '<div class="cc-banner__content">' +
      '<h2 class="cc-banner__title">Файлы cookie</h2>' +
      '<p class="cc-banner__text">Мы используем обязательные cookie и локальное хранилище для работы сайта и сохранения вашего выбора. Аналитические и маркетинговые cookie — только с вашего согласия. Подробнее — в <a class="cc-link" href="./cookie-policy.html">политике использования cookie</a>.</p>' +
      "</div>" +
      '<div class="cc-banner__actions">' +
      '<button class="cc-button" type="button" data-cc-action="accept">Принять все</button>' +
      '<button class="cc-button" type="button" data-cc-action="reject">Отказаться</button>' +
      '<button class="cc-button cc-button--quiet" type="button" data-cc-action="settings">Настроить</button>' +
      "</div>" +
      "</section>" +
      '<div class="cc-modal" id="cc-modal" hidden>' +
      '<section class="cc-dialog" role="dialog" aria-modal="true" aria-labelledby="cc-dialog-title" aria-describedby="cc-dialog-description" tabindex="-1">' +
      '<div class="cc-dialog__head">' +
      '<h2 class="cc-dialog__title" id="cc-dialog-title">Настройки cookie</h2>' +
      '<button class="cc-close" type="button" data-cc-action="close">Закрыть</button>' +
      "</div>" +
      '<p class="cc-dialog__description" id="cc-dialog-description">Обязательные cookie нужны для работы сайта и всегда включены. Остальные категории по умолчанию выключены.</p>' +
      '<div class="cc-categories">' +
      '<label class="cc-category">' +
      '<input type="checkbox" checked disabled aria-label="Обязательные cookie всегда включены" />' +
      '<span><strong>Обязательные</strong><span>Обеспечивают работу сайта и сохраняют ваш выбор в локальном хранилище. Срок хранения выбора — 12 месяцев.</span></span>' +
      "</label>" +
      '<label class="cc-category">' +
      '<input id="cc-analytics" type="checkbox" />' +
      '<span><strong>Аналитические</strong><span>Помогают понять, как посетители используют сайт. Соответствующие скрипты загружаются только после разрешения.</span></span>' +
      "</label>" +
      '<label class="cc-category">' +
      '<input id="cc-marketing" type="checkbox" />' +
      '<span><strong>Маркетинговые</strong><span>Используются для оценки рекламных кампаний и персонализации материалов только после разрешения.</span></span>' +
      "</label>" +
      "</div>" +
      '<p class="cc-dialog__policy">Подробности доступны в <a class="cc-link" href="./cookie-policy.html">политике использования cookie</a>.</p>' +
      '<div class="cc-dialog__actions">' +
      '<button class="cc-button" type="button" data-cc-action="save">Сохранить выбор</button>' +
      '<button class="cc-button" type="button" data-cc-action="reject">Отклонить все</button>' +
      "</div>" +
      "</section>" +
      "</div>",
  );

  var banner = document.getElementById("cc-banner");
  var modal = document.getElementById("cc-modal");
  var dialog = modal.querySelector(".cc-dialog");
  var analyticsInput = document.getElementById("cc-analytics");
  var marketingInput = document.getElementById("cc-marketing");

  function openSettings() {
    lastFocusedElement = document.activeElement;
    analyticsInput.checked = state ? state.analytics : false;
    marketingInput.checked = state ? state.marketing : false;
    modal.hidden = false;
    dialog.focus();
  }

  function closeSettings() {
    if (modal.hidden) return;
    modal.hidden = true;
    if (lastFocusedElement && document.contains(lastFocusedElement)) {
      lastFocusedElement.focus();
    }
  }

  document.addEventListener("click", function (event) {
    var opener = event.target.closest("[data-cookie-open]");
    if (opener) {
      event.preventDefault();
      openSettings();
      return;
    }

    var button = event.target.closest("[data-cc-action]");
    if (!button) return;

    switch (button.getAttribute("data-cc-action")) {
      case "accept":
        storeConsent("all", { analytics: true, marketing: true });
        break;
      case "reject":
        storeConsent("none", { analytics: false, marketing: false });
        break;
      case "settings":
        openSettings();
        break;
      case "save":
        storeConsent("custom", {
          analytics: analyticsInput.checked,
          marketing: marketingInput.checked,
        });
        break;
      case "close":
        closeSettings();
        break;
    }
  });

  modal.addEventListener("click", function (event) {
    if (event.target === modal) closeSettings();
  });

  document.addEventListener("keydown", function (event) {
    if (modal.hidden) return;

    if (event.key === "Escape") {
      event.preventDefault();
      closeSettings();
      return;
    }

    if (event.key !== "Tab") return;
    var focusable = dialog.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable.length) return;

    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  window.cookieConsent = {
    open: openSettings,
    get: getPublicConsent,
  };

  if (state) {
    activateAllowedScripts();
  } else {
    banner.hidden = false;
  }
})();
