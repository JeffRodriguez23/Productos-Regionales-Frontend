/* =============================
   APP UI SCRIPT (PRO + OPTIMIZADO)
   - Scroll reveal
   - Preloader
   - 3D cards (CSS vars) SIN listeners duplicados
   - Scroll: navbar / active menu / hero parallax
   - Smooth scroll con offset real
   - Nav hamburguesa mobile
============================= */

(() => {
  "use strict";

  /* =============================
     HELPERS
  ============================= */

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const mq = (q) => window.matchMedia(q);

  const isMobile = () => mq("(max-width: 767px)").matches;
  const prefersReducedMotion = () => mq("(prefers-reduced-motion: reduce)").matches;
  const hoverNone = () => mq("(hover: none)").matches;

  /* =============================
     SCROLL REVEAL (IntersectionObserver + fallback)
  ============================= */

  const revealElements = $$(".animate, .reveal");

  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries, obs) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("active", "show");
          obs.unobserve(entry.target);
        }
      },
      { threshold: 0.15 }
    );

    revealElements.forEach((el) => revealObserver.observe(el));
  } else {
    revealElements.forEach((el) => el.classList.add("active", "show"));
  }

  /* =============================
     PRELOADER FADE OUT
  ============================= */

  window.addEventListener("load", () => {
    const loader = $("#preloader");
    if (!loader) return;

    loader.style.opacity = "0";
    window.setTimeout(() => {
      loader.style.display = "none";
    }, 600);
  });

  /* =============================
     3D CARD EFFECT (CSS vars)
     - SIN duplicar listeners en resize
     - Desactivado en mobile/touch
  ============================= */

  const cards = $$(".card");

  // Guardamos handlers por card para poder removerlos
  const tiltHandlers = new WeakMap();

  const resetTilt = (card) => {
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
  };

  const detachTilt = (card) => {
    const h = tiltHandlers.get(card);
    if (!h) return;
    card.removeEventListener("mousemove", h.onMove);
    card.removeEventListener("mouseleave", h.onLeave);
    tiltHandlers.delete(card);
    resetTilt(card);
  };

  const attachTilt = (card) => {
    // Ya tiene tilt instalado
    if (tiltHandlers.has(card)) return;

    card.style.transformStyle = "preserve-3d";

    const onMove = (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const cx = rect.width / 2;
      const cy = rect.height / 2;

      const rx = (-(y - cy) / 25).toFixed(2);
      const ry = ((x - cx) / 25).toFixed(2);

      card.style.setProperty("--rx", `${rx}deg`);
      card.style.setProperty("--ry", `${ry}deg`);
    };

    const onLeave = () => resetTilt(card);

    card.addEventListener("mousemove", onMove, { passive: true });
    card.addEventListener("mouseleave", onLeave, { passive: true });

    tiltHandlers.set(card, { onMove, onLeave });
  };

  const syncCardTilt = () => {
    const disable = isMobile() || hoverNone() || prefersReducedMotion();

    cards.forEach((card) => {
      // Siempre preserve-3d no rompe nada
      card.style.transformStyle = "preserve-3d";

      if (disable) {
        detachTilt(card);
      } else {
        attachTilt(card);
      }
    });
  };

  // Un solo blur global para resetear todas las cards
  window.addEventListener("blur", () => {
    cards.forEach(resetTilt);
  });

  syncCardTilt();

  /* =============================
     SCROLL (1 SOLO LISTENER + RAF)
     - Navbar scrolled (usa .main-nav)
     - Active menu
     - Hero parallax (--parallaxY)
  ============================= */

  const nav = $(".main-nav");
  const hero = $(".hero");
  const sections = $$("section[id]");
  const navLinks = $$(".nav-links a[href^='#']");

  const getNavOffset = () => {
    if (!nav) return 120;
    return Math.round(nav.getBoundingClientRect().height) + 40;
  };

  let ticking = false;

  const updateOnScroll = () => {
    const y = window.scrollY || window.pageYOffset;

    if (nav) nav.classList.toggle("scrolled", y > 40);

    const OFFSET = getNavOffset();
    let currentId = "";

    for (const section of sections) {
      const top = section.offsetTop - OFFSET;
      const bottom = top + section.offsetHeight;
      if (y >= top && y < bottom) {
        currentId = section.id;
        break;
      }
    }

    if (currentId) {
      navLinks.forEach((link) => {
        link.classList.toggle("active", link.getAttribute("href") === `#${currentId}`);
      });
    }

    if (hero) {
      if (!isMobile() && !prefersReducedMotion()) {
        hero.style.setProperty("--parallaxY", `${y * 0.35}px`);
      } else {
        hero.style.setProperty("--parallaxY", "0px");
      }
    }
  };

  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      updateOnScroll();
      ticking = false;
    });
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => {
    syncCardTilt();
    onScroll();
  });

  updateOnScroll();

  /* =============================
     NAV HAMBURGUESA (MOBILE)
============================= */

  const navMenu = $("#navMenu", nav || document) || $("#navMenu");
  const navToggle = $(".nav-toggle", nav || document);

  const isMobileMenu = () => mq("(max-width: 768px)").matches;

  const openMenu = () => {
    if (!nav) return;
    nav.classList.add("menu-open");
    navToggle?.setAttribute("aria-expanded", "true");
    navToggle?.setAttribute("aria-label", "Cerrar menú");
  };

  const closeMenu = () => {
    if (!nav) return;
    nav.classList.remove("menu-open");
    navToggle?.setAttribute("aria-expanded", "false");
    navToggle?.setAttribute("aria-label", "Abrir menú");
  };

  navToggle?.addEventListener("click", () => {
    if (!nav) return;
    nav.classList.contains("menu-open") ? closeMenu() : openMenu();
  });

  // Cerrar al clickear un link (mobile)
  navMenu?.querySelectorAll("a").forEach((a) => {
    a.addEventListener("click", () => {
      if (isMobileMenu()) closeMenu();
    });
  });

  // Escape para cerrar
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMenu();
  });

  // Click afuera para cerrar (mobile)
  document.addEventListener("click", (e) => {
    if (!isMobileMenu()) return;
    if (!nav?.classList.contains("menu-open")) return;
    if (nav.contains(e.target)) return;
    closeMenu();
  });

  // Si pasás a desktop, cerramos
  window.addEventListener("resize", () => {
    if (!isMobileMenu()) closeMenu();
  });

  /* =============================
     SMOOTH SCROLL CON OFFSET REAL
     - Evita que el nav tape títulos
     - Cierra menú primero en mobile (más premium)
  ============================= */

  navLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      const href = link.getAttribute("href");
      if (!href || !href.startsWith("#")) return;

      const target = $(href);
      if (!target) return;

      e.preventDefault();

      // Si está abierto el menú en mobile, lo cerramos antes para evitar “saltos”
      if (isMobileMenu() && nav?.classList.contains("menu-open")) {
        closeMenu();
        // le damos 1 frame para aplicar transición antes del scroll
        requestAnimationFrame(() => {
          const OFFSET = getNavOffset() - 20;
          window.scrollTo({ top: target.offsetTop - OFFSET, behavior: "smooth" });
        });
        return;
      }

      const OFFSET = getNavOffset() - 20;
      window.scrollTo({ top: target.offsetTop - OFFSET, behavior: "smooth" });
    });
  });

})();








