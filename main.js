(function () {
  "use strict";

  var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var scrollLockOwners = new Set();

  function lockScroll(owner) {
    scrollLockOwners.add(owner);
    document.body.classList.add("scroll-locked");
  }

  function unlockScroll(owner) {
    scrollLockOwners.delete(owner);
    if (!scrollLockOwners.size) document.body.classList.remove("scroll-locked");
  }

  /* ---------- Navegación mobile ---------- */
  var menuToggle = document.getElementById("menu-toggle");
  var siteNav = document.getElementById("site-nav");

  if (menuToggle && siteNav) {
    function setMenu(open, restoreFocus) {
      if (siteNav.classList.contains("is-open") === open) return;
      siteNav.classList.toggle("is-open", open);
      menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
      menuToggle.setAttribute("aria-label", open ? "Cerrar menú de navegación" : "Abrir menú de navegación");
      if (open) {
        lockScroll("nav");
      } else {
        unlockScroll("nav");
        if (restoreFocus) menuToggle.focus({ preventScroll: true });
      }
    }

    menuToggle.addEventListener("click", function () {
      setMenu(!siteNav.classList.contains("is-open"), false);
    });

    siteNav.addEventListener("click", function (event) {
      if (event.target.closest("a")) setMenu(false, false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && siteNav.classList.contains("is-open")) {
        setMenu(false, true);
      }
    });

    document.addEventListener("click", function (event) {
      if (siteNav.classList.contains("is-open") &&
          !siteNav.contains(event.target) &&
          !menuToggle.contains(event.target)) {
        setMenu(false, false);
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 1023) setMenu(false, false);
    });
  }

  /* ---------- Sección activa en el header ---------- */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".site-nav a[href^='#']"));
  var sectionsById = {};

  navLinks.forEach(function (link) {
    var id = link.getAttribute("href").slice(1);
    var section = document.getElementById(id);
    if (section) sectionsById[id] = section;
  });

  function setActiveSection(id) {
    navLinks.forEach(function (link) {
      if (link.getAttribute("href") === "#" + id) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  if ("IntersectionObserver" in window && navLinks.length) {
    var visibleSections = new Set();
    var sectionObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) visibleSections.add(entry.target.id);
        else visibleSections.delete(entry.target.id);
      });
      if (!visibleSections.size) return;
      var activeLink = navLinks.find(function (link) {
        return visibleSections.has(link.getAttribute("href").slice(1));
      });
      if (activeLink) setActiveSection(activeLink.getAttribute("href").slice(1));
    }, { rootMargin: "-42% 0px -52% 0px", threshold: 0 });

    Object.keys(sectionsById).forEach(function (id) {
      sectionObserver.observe(sectionsById[id]);
    });

    navLinks.forEach(function (link) {
      link.addEventListener("click", function () {
        setActiveSection(link.getAttribute("href").slice(1));
      });
    });
  }

  /* ---------- Diálogos nativos (showModal aporta focus trap y Escape) ---------- */
  function createDialogController(dialog, focusSelector) {
    if (!dialog || typeof dialog.showModal !== "function") return null;
    var opener = null;
    var skipRestore = false;

    dialog.addEventListener("click", function (event) {
      if (event.target !== dialog) return;
      var rect = dialog.getBoundingClientRect();
      var outside = event.clientX < rect.left || event.clientX > rect.right ||
                    event.clientY < rect.top || event.clientY > rect.bottom;
      if (outside) dialog.close();
    });

    dialog.addEventListener("close", function () {
      unlockScroll(dialog.id);
      if (skipRestore) {
        skipRestore = false;
        return;
      }
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
      opener = null;
    });

    return {
      open: function (trigger) {
        if (dialog.open) return;
        opener = trigger || document.activeElement;
        dialog.showModal();
        lockScroll(dialog.id);
        var target = dialog.querySelector(focusSelector);
        if (target) target.focus({ preventScroll: true });
      },
      close: function () {
        if (dialog.open) dialog.close();
      },
      skipRestore: function () {
        skipRestore = true;
      }
    };
  }

  var accessDialog = document.getElementById("access-dialog");
  var accessModal = createDialogController(accessDialog, "input");
  if (accessModal) {
    document.querySelectorAll("[data-open-access]").forEach(function (btn) {
      btn.addEventListener("click", function () { accessModal.open(btn); });
    });
    document.querySelectorAll("[data-close-access]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (btn.matches("a[href]")) accessModal.skipRestore();
        accessModal.close();
      });
    });
  }

  /* ---------- Catálogos ---------- */
  var CATALOGS = {
    "facsa-silipro": {
      title: "Catálogo FACSA y Silipro",
      desc: "Catálogo oficial de las marcas exclusivas FACSA y Silipro Max: herramientas profesionales de alto rendimiento, junto a selladores, siliconas y adhesivos de uso intensivo para el taller y la obra, con stock permanente y reposición programada para el canal mayorista.",
      tags: ["Facsa", "Silipro Max", "Línea profesional", "Selladores y siliconas", "Stock permanente"]
    },
    pumpkin: {
      title: "Catálogo Pumpkin",
      desc: "Catálogo de la marca Pumpkin: herramientas de uso general para el hogar y el taller, con una propuesta accesible y de alta rotación para ampliar la venta minorista.",
      tags: ["Pumpkin", "Uso general", "Hogar y taller", "Alta rotación"]
    }
  };

  var catalogDialog = document.getElementById("catalog-dialog");
  var catalogTitle = document.getElementById("catalog-title");
  var catalogBrand = document.getElementById("catalog-brand");
  var catalogDesc = document.getElementById("catalog-desc");
  var catalogTags = document.getElementById("catalog-tags");
  var currentCatalog = null;
  var catalogModal = createDialogController(catalogDialog, ".dialog-close");

  if (catalogModal && catalogTitle && catalogBrand && catalogDesc && catalogTags) {
    document.querySelectorAll("[data-open-catalog]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        currentCatalog = CATALOGS[btn.getAttribute("data-open-catalog")];
        if (!currentCatalog) return;
        catalogTitle.textContent = currentCatalog.title;
        catalogBrand.textContent = currentCatalog.title;
        catalogDesc.textContent = currentCatalog.desc;
        catalogTags.innerHTML = "";
        currentCatalog.tags.forEach(function (tag) {
          var li = document.createElement("li");
          li.textContent = tag;
          catalogTags.appendChild(li);
        });
        catalogModal.open(btn);
      });
    });

    document.querySelectorAll("[data-close-catalog]").forEach(function (btn) {
      btn.addEventListener("click", function () { catalogModal.close(); });
    });
  }

  var requestBtn = document.querySelector("[data-request-catalog]");
  if (requestBtn && catalogModal) {
    requestBtn.addEventListener("click", function () {
      var catalog = currentCatalog;
      catalogModal.skipRestore();
      catalogModal.close();

      var contactSection = document.getElementById("contacto");
      if (!contactSection) return;
      var textarea = document.getElementById("consulta");
      if (textarea && catalog) {
        var note = "Solicito el " + catalog.title + " (lista mayorista).";
        textarea.value = textarea.value.trim()
          ? textarea.value.replace(/\s+$/, "") + "\n" + note
          : note;
      }

      contactSection.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "start"
      });
      var firstField = document.getElementById("empresa") || textarea;
      if (firstField) firstField.focus({ preventScroll: true });
    });
  }

  /* ---------- Validación inline ---------- */
  var REQUIRED_MESSAGES = {
    "empresa": "Ingresá el nombre de la empresa.",
    "domicilio": "Ingresá el domicilio (calle y número).",
    "provincia": "Ingresá la provincia.",
    "localidad": "Ingresá la localidad.",
    "telefono": "Ingresá el teléfono de contacto.",
    "email": "Ingresá el e-mail de contacto.",
    "consulta": "Contanos qué líneas o catálogos te interesan.",
    "access-user": "Ingresá tu usuario o CUIT.",
    "access-pass": "Ingresá tu contraseña."
  };

  function attachValidation(form) {
    if (!form) return { validateAll: function () { return true; }, clear: function () {} };

    var fields = Array.prototype.slice.call(form.querySelectorAll("input, select, textarea"));

    function errorNode(field) {
      return document.getElementById(field.id + "-error");
    }

    fields.forEach(function (field) {
      var error = errorNode(field);
      if (!error) return;
      var described = (field.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
      if (described.indexOf(error.id) === -1) described.push(error.id);
      field.setAttribute("aria-describedby", described.join(" "));

      field.addEventListener("blur", function () { validateField(field, true); });
      field.addEventListener("input", function () {
        if (field.getAttribute("aria-invalid") === "true") validateField(field, true);
      });
      field.addEventListener("change", function () {
        if (field.getAttribute("aria-invalid") === "true") validateField(field, true);
      });
    });

    function validateField(field, show) {
      var value = field.value.trim();
      var message = "";

      if (field.required && !value) {
        message = REQUIRED_MESSAGES[field.id] || "Este campo es obligatorio.";
      } else if (value && field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        message = "Ingresá un e-mail válido (ejemplo@empresa.com).";
      } else if (value && field.type === "url" && !/^https?:\/\/\S+\.\S+/.test(value)) {
        message = "Ingresá una dirección web válida, incluido https://.";
      } else if (value && field.type === "tel" &&
                 (!/^[+\d\s().-]+$/.test(value) || value.replace(/\D/g, "").length < 7)) {
        message = "Ingresá un teléfono válido con código de área.";
      }

      if (show) {
        var error = errorNode(field);
        if (error) error.textContent = message;
        if (message) field.setAttribute("aria-invalid", "true");
        else field.removeAttribute("aria-invalid");
      }
      return !message;
    }

    return {
      validateAll: function () {
        var firstInvalid = null;
        fields.forEach(function (field) {
          if (!validateField(field, true) && !firstInvalid) firstInvalid = field;
        });
        if (firstInvalid) {
          firstInvalid.focus();
          return false;
        }
        return true;
      },
      clear: function () {
        fields.forEach(function (field) {
          field.removeAttribute("aria-invalid");
          var error = errorNode(field);
          if (error) error.textContent = "";
        });
      }
    };
  }

  var accessForm = document.getElementById("access-form");
  var accessStatus = document.getElementById("access-status");
  var accessValidation = attachValidation(accessForm);
  if (accessForm && accessStatus) {
    accessForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!accessValidation.validateAll()) return;
      accessStatus.hidden = false;
    });
  }

  var contactForm = document.getElementById("contact-form");
  var formStatus = document.getElementById("form-status");
  var resetFormBtn = document.getElementById("reset-form");
  var contactValidation = attachValidation(contactForm);

  if (contactForm && formStatus) {
    contactForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!contactValidation.validateAll()) {
        formStatus.hidden = true;
        return;
      }
      formStatus.hidden = false;
      contactForm.reset();
      contactValidation.clear();
      formStatus.focus({ preventScroll: true });
    });

    contactForm.addEventListener("input", function () {
      if (!formStatus.hidden) formStatus.hidden = true;
    });
  }

  if (resetFormBtn && contactForm && formStatus) {
    resetFormBtn.addEventListener("click", function () {
      formStatus.hidden = true;
      contactForm.reset();
      contactValidation.clear();
      var firstField = document.getElementById("empresa");
      if (firstField) firstField.focus({ preventScroll: true });
    });
  }

  /* ---------- Fallback de imágenes ---------- */
  var placeholder = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450">' +
    '<rect width="800" height="450" fill="#E7E9EB"/>' +
    '<rect x="14" y="14" width="772" height="422" fill="none" stroke="#1F2122" stroke-width="3"/>' +
    '<text x="400" y="216" text-anchor="middle" font-family="monospace" font-size="22" letter-spacing="2" fill="#5B6166">IMAGEN NO DISPONIBLE</text>' +
    '<text x="400" y="248" text-anchor="middle" font-family="monospace" font-size="13" letter-spacing="1" fill="#8A9095">Agregá el archivo en ./img/</text>' +
    '</svg>'
  );
  document.querySelectorAll("img").forEach(function (img) {
    function applyFallback() {
      if (img.dataset.fallbackApplied === "1") return;
      img.dataset.fallbackApplied = "1";
      img.src = placeholder;
    }
    img.addEventListener("error", applyFallback);
    if (img.complete && img.naturalWidth === 0) applyFallback();
  });
})();
