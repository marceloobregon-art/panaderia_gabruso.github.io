"use strict";

/* ==========================================================
   Gabruso Panadería: animaciones con GSAP
   ----------------------------------------------------------
   - Usa gsap.min.js y ScrollTrigger.min.js (CDN en index.html).
   - main.js llama a estas funciones a través de window.Anim.
   - Cada vista monta sus animaciones dentro de un gsap.context
     y las revierte al salir, para que ScrollTrigger no quede
     midiendo secciones ocultas.
   - Sin GSAP, o con "reducir movimiento", todo funciona igual
     pero sin animación.
   ========================================================== */
(function () {
  const sinGSAP = typeof window.gsap === "undefined" || typeof window.ScrollTrigger === "undefined";
  const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // API sin animación (respaldo)
  const Anim = {
    iniciar() {}, vista() {}, destacados() {}, catalogo() {},
    salidaTarjetas() { return Promise.resolve(); },
    indicador() {}, volarAlPedido() {}, contador() {}, lista() {},
    modal() {}, celebrar() {}, menu() {}, alerta() {},
    toast(_mostrar, alTerminar) { if (alTerminar) alTerminar(); }
  };
  window.Anim = Anim;
  if (sinGSAP || reducir) return;

  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ duration: 0.7, ease: "power3.out" });
  document.documentElement.classList.add("gsap-on"); // muestra loader y cursor

  const fino = window.matchMedia("(pointer: fine)").matches;
  const q = (s, r = document) => r.querySelector(s);
  let iniciado = false;
  let vistaActual = null;
  let ctxVista = null;
  let introHecha = false;
  let retrasoIntro = 1.9; // espera a que termine el loader solo en la primera vista

  /* ======================================================
     Loader (una sola vez al abrir la app)
     ====================================================== */
  function loader() {
    const grados = { v: 0 };
    const num = q("#loader-num");
    gsap.delayedCall(5, () => gsap.set(".loader", { display: "none" })); // seguridad
    return gsap.timeline()
      .to(grados, { v: 220, duration: 1.2, ease: "power2.inOut", onUpdate: () => { num.textContent = Math.round(grados.v); } })
      .to(".loader-bar span", { scaleX: 1, duration: 1.2, ease: "power2.inOut" }, 0)
      .to(".loader-inner", { y: -30, autoAlpha: 0, duration: 0.4, ease: "power2.in" })
      .to(".loader", { yPercent: -100, duration: 0.9, ease: "expo.inOut" }, "-=0.1")
      .set(".loader", { display: "none" })
      .from(".site-header", { yPercent: -100, duration: 0.8 }, "-=0.45");
  }

  /* ======================================================
     Vistas
     ====================================================== */
  function montarVista(nombre) {
    if (ctxVista) { ctxVista.revert(); ctxVista = null; }
    const raiz = q(`.vista[data-vista="${nombre}"]`);
    if (!raiz) return;
    ctxVista = gsap.context(() => (nombre === "inicio" ? vistaInicio(raiz) : vistaApp(raiz)), raiz);
    requestAnimationFrame(() => ScrollTrigger.refresh());
  }

  function vistaApp(raiz) {
    gsap.from(raiz.querySelectorAll(".section-head > *, .pasos-pedido li, .kpis > *, .catalogo-barra > *, .pestanas, .ingresar-copy > *, .tarjeta-auth"), {
      autoAlpha: 0, y: 28, stagger: 0.06, duration: 0.6, clearProps: "transform,opacity,visibility"
    });
  }

  function vistaInicio(raiz) {
    const limpiezas = [];

    // Entrada del hero (completa solo la primera vez)
    if (!introHecha) {
      introHecha = true;
      raiz.querySelectorAll(".hero-title .linea").forEach((l) => { if (!l.querySelector(":scope > span")) l.innerHTML = `<span>${l.innerHTML}</span>`; });
      gsap.timeline({ delay: retrasoIntro })
        .from(".hero .tag", { autoAlpha: 0, y: 16 })
        .from(".hero-title .linea > span", { yPercent: 115, rotation: 3, duration: 1.1, stagger: 0.1, ease: "expo.out" }, "<0.05")
        .from(".hero .lead", { autoAlpha: 0, y: 24 }, "-=0.75")
        .from(".hero-actions .btn", { autoAlpha: 0, y: 20, scale: 0.92, stagger: 0.08, ease: "back.out(2)" }, "-=0.55")
        .from(".hero-ventana", { y: 120, rotationX: 28, scale: 0.86, autoAlpha: 0, duration: 1.3, ease: "expo.out", transformPerspective: 1200 }, "-=1.2")
        .from(".ring", { scale: 0.5, rotation: -120, autoAlpha: 0, duration: 1.6, ease: "expo.out" }, "<")
        .from(".flota", { autoAlpha: 0, scale: 0, stagger: 0.12, ease: "back.out(2.5)", duration: 0.8 }, "-=0.9")
        .from(".cifras > div", { autoAlpha: 0, y: 30, stagger: 0.08 }, "-=0.6");
    } else {
      gsap.from(".hero-copy > *, .hero-visual", { autoAlpha: 0, y: 30, stagger: 0.08, duration: 0.6 });
    }

    // Movimiento continuo
    gsap.to(".ring", { rotation: "+=360", duration: 18, repeat: -1, ease: "none" });
    gsap.to(".hero-glow", { opacity: 0.6, scale: 1.08, duration: 2.4, repeat: -1, yoyo: true, ease: "sine.inOut" });
    gsap.utils.toArray(".flota", raiz).forEach((el, i) => {
      gsap.to(el, { y: gsap.utils.random(-18, -8), rotation: `+=${gsap.utils.random(-10, 10)}`, duration: gsap.utils.random(2.2, 3.4), repeat: -1, yoyo: true, ease: "sine.inOut", delay: i * 0.3 });
    });

    // Parallax con el mouse
    if (fino) {
      const hero = q(".hero", raiz);
      const capas = gsap.utils.toArray(".flota", raiz).map((el) => ({ x: gsap.quickTo(el, "x", { duration: 1, ease: "power3" }), d: parseFloat(el.dataset.depth) || 1 }));
      const ventana = q(".hero-ventana", raiz);
      const rx = gsap.quickTo(ventana, "rotationX", { duration: 1, ease: "power3" });
      const ry = gsap.quickTo(ventana, "rotationY", { duration: 1, ease: "power3" });
      gsap.set(ventana, { transformPerspective: 1200 });
      const mover = (e) => {
        const r = hero.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        capas.forEach((c) => c.x(nx * 50 * c.d)); ry(nx * 10); rx(-ny * 8);
      };
      const salir = () => { capas.forEach((c) => c.x(0)); rx(0); ry(0); };
      hero.addEventListener("pointermove", mover);
      hero.addEventListener("pointerleave", salir);
      limpiezas.push(() => { hero.removeEventListener("pointermove", mover); hero.removeEventListener("pointerleave", salir); });
    }
    gsap.to(".hero-visual", { yPercent: 12, scale: 0.94, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });

    // Cifras que cuentan
    raiz.querySelectorAll("[data-contar]").forEach((el) => {
      gsap.from(el, { textContent: 0, duration: 1.4, ease: "power2.out", snap: { textContent: 1 }, scrollTrigger: { trigger: ".cifras", start: "top 95%", once: true } });
    });

    // Cinta que acelera con el scroll
    const loop = gsap.to(".cinta-track", { xPercent: -50, duration: 28, ease: "none", repeat: -1 });
    ScrollTrigger.create({
      trigger: ".cinta", start: "top bottom", end: "bottom top",
      onUpdate(self) {
        const empuje = gsap.utils.clamp(1, 6, Math.abs(self.getVelocity()) / 300);
        gsap.timeline().to(loop, { timeScale: empuje * self.direction, duration: 0.2, overwrite: true })
          .to(loop, { timeScale: self.direction, duration: 1.2, ease: "power2.out" });
      }
    });

    // Revelados
    gsap.utils.toArray(".section-head, .proceso-head", raiz).forEach((head) => {
      gsap.from(head.children, { autoAlpha: 0, y: 40, stagger: 0.1, scrollTrigger: { trigger: head, start: "top 85%", once: true } });
    });
    gsap.to(".promo-ring", { rotation: 90, scale: 1.15, ease: "none", scrollTrigger: { trigger: ".promo", start: "top bottom", end: "bottom top", scrub: 1 } });
    gsap.fromTo(".promo-img", { y: 80, rotation: -8 }, { y: -40, rotation: 4, ease: "none", scrollTrigger: { trigger: ".promo", start: "top bottom", end: "bottom top", scrub: 1 } });
    gsap.from(".promo-copy > *", { autoAlpha: 0, x: -40, stagger: 0.1, scrollTrigger: { trigger: ".promo", start: "top 75%", once: true } });
    gsap.from(".datos > div", { autoAlpha: 0, x: 40, stagger: 0.12, scrollTrigger: { trigger: ".datos", start: "top 88%", once: true } });

    // Proceso: scroll horizontal fijado en escritorio
    const mm = gsap.matchMedia();
    mm.add("(min-width: 900px)", () => {
      const track = q(".proceso-track", raiz);
      const distancia = () => track.scrollWidth - document.documentElement.clientWidth;
      const horizontal = gsap.to(track, {
        x: () => -distancia(), ease: "none",
        scrollTrigger: {
          trigger: ".proceso", pin: ".proceso-pin", start: "top top", end: () => "+=" + distancia(),
          scrub: 1, invalidateOnRefresh: true,
          onUpdate: (self) => gsap.set(".proceso-progreso span", { scaleX: self.progress })
        }
      });
      gsap.utils.toArray(".paso", raiz).forEach((paso) => {
        gsap.from(paso.querySelector("img"), { scale: 0.8, rotation: -6, ease: "none", scrollTrigger: { trigger: paso, containerAnimation: horizontal, start: "left right", end: "center center", scrub: true } });
      });
    });
    mm.add("(max-width: 899px)", () => {
      gsap.utils.toArray(".paso", raiz).forEach((paso) => gsap.from(paso, { autoAlpha: 0, y: 50, scrollTrigger: { trigger: paso, start: "top 88%", once: true } }));
    });
    limpiezas.push(() => mm.revert());

    return () => limpiezas.forEach((f) => f());
  }

  Anim.destacados = function () {
    if (!ctxVista || vistaActual !== "inicio") return;
    ctxVista.add(() => {
      gsap.utils.toArray(".pieza").forEach((pieza, i) => {
        gsap.timeline({ scrollTrigger: { trigger: ".coleccion", start: "top 85%", once: true }, delay: i * 0.1 })
          .from(pieza, { clipPath: "inset(100% 0% 0% 0% round 18px)", duration: 1.1, ease: "expo.out" })
          .from(pieza.querySelector("img"), { scale: 1.35, duration: 1.4, ease: "expo.out" }, 0)
          .from(pieza.querySelectorAll(".pieza-top, .pieza-pie > *"), { autoAlpha: 0, y: 14, stagger: 0.06 }, 0.35);
      });
    });
    ScrollTrigger.refresh();
  };

  Anim.vista = function (nombre) {
    vistaActual = nombre;
    if (iniciado) montarVista(nombre);
  };

  /* ======================================================
     Catálogo y listas
     ====================================================== */
  Anim.catalogo = function (grid) {
    gsap.fromTo(grid.children,
      { autoAlpha: 0, y: 40, rotationX: -14, transformOrigin: "50% 0%" },
      { autoAlpha: 1, y: 0, rotationX: 0, duration: 0.65, ease: "expo.out", stagger: { each: 0.04, grid: "auto" }, clearProps: "transform" });
  };

  Anim.salidaTarjetas = function (grid) {
    const hijos = gsap.utils.toArray(grid.children);
    if (!hijos.length) return Promise.resolve();
    return new Promise((r) => gsap.to(hijos, { autoAlpha: 0, y: -20, scale: 0.96, duration: 0.2, ease: "power2.in", stagger: { amount: 0.08, from: "end" }, onComplete: r }));
  };

  Anim.lista = function (cont) {
    gsap.from(cont.querySelectorAll(":scope > *, .kpi, .ventana, tbody tr"), { autoAlpha: 0, y: 18, stagger: 0.03, duration: 0.45, clearProps: "transform,opacity,visibility" });
  };

  Anim.indicador = function (chip, inmediato) {
    const ind = q(".filtro-indicador");
    if (!chip || !ind) return;
    q("#filtros").classList.add("con-indicador");
    const mover = () => gsap.to(ind, { x: chip.offsetLeft, y: chip.offsetTop - 4.8, width: chip.offsetWidth, height: chip.offsetHeight, duration: inmediato ? 0 : 0.5, ease: "power3.inOut" });
    mover();
    // Que el chip activo quede visible si la fila se desplaza en móvil
    chip.scrollIntoView({ block: "nearest", inline: "center", behavior: inmediato ? "instant" : "smooth" });
  };

  /* ======================================================
     Agregar al carrito: el producto vuela a "Carrito"
     ====================================================== */
  Anim.volarAlPedido = function (boton) {
    const card = boton.closest(".producto, .pieza");
    const origen = card && card.querySelector("img");
    const destino = q(".order-pill");
    if (!origen || !destino) return;
    const a = origen.getBoundingClientRect();
    const b = destino.getBoundingClientRect();
    const clon = origen.cloneNode(true);
    clon.removeAttribute("loading");
    clon.className = "vuelo";
    clon.alt = "";
    Object.assign(clon.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px" });
    document.body.appendChild(clon);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    gsap.timeline({ onComplete: () => clon.remove() })
      .to(clon, { scale: 1.08, duration: 0.15, ease: "power2.out" })
      .to(clon, { x: dx, duration: 0.85, ease: "power2.inOut" }, 0.15)
      .to(clon, { y: dy, duration: 0.85, ease: "back.in(1.4)" }, 0.15)
      .to(clon, { scale: 0.08, rotation: 200, borderRadius: "50%", duration: 0.85, ease: "power3.in" }, 0.15)
      .to(clon, { autoAlpha: 0, duration: 0.12 }, 0.9);
    gsap.fromTo(boton, { scale: 0.8 }, { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.4)" });
  };

  Anim.contador = function () {
    const el = q("#contador-pedido");
    if (!el) return;
    gsap.timeline({ delay: 0.9 })
      .fromTo(el, { scale: 1.8, rotation: -20 }, { scale: 1, rotation: 0, duration: 0.7, ease: "elastic.out(1, 0.35)" })
      .fromTo(".order-pill", { boxShadow: "0 0 0 0 rgba(184,102,42,.6)" }, { boxShadow: "0 0 0 16px rgba(184,102,42,0)", duration: 0.7, ease: "power2.out", clearProps: "boxShadow" }, 0);
  };

  /* ======================================================
     Avisos, modal, alertas, celebración
     ====================================================== */
  Anim.toast = function (mostrar, alTerminar) {
    const t = q("#toast");
    gsap.killTweensOf(t);
    if (mostrar) gsap.fromTo(t, { y: 120, autoAlpha: 0, xPercent: -50, x: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: "back.out(1.6)" });
    else gsap.to(t, { y: 120, autoAlpha: 0, duration: 0.35, ease: "power2.in", onComplete: alTerminar });
  };

  Anim.modal = function (m) {
    gsap.fromTo(m, { y: 30, scale: 0.97, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 0.45, ease: "expo.out", clearProps: "transform" });
  };

  Anim.alerta = function (el) {
    gsap.fromTo(el, { x: 0 }, { keyframes: { x: [0, -10, 8, -5, 3, 0] }, duration: 0.45, ease: "none", clearProps: "transform" });
  };

  Anim.celebrar = function () {
    const base = q("#modal")?.open ? q("#modal") : document.body;
    const r = base.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + Math.min(r.height, 400) / 2;
    const colores = ["#D9893F", "#B8662A", "#F3DDBD", "#8A4A1E", "#FFFFFF"];
    for (let i = 0; i < 26; i++) {
      const m = document.createElement("span");
      m.className = "miga";
      m.style.background = colores[i % colores.length];
      document.body.appendChild(m);
      gsap.set(m, { left: cx, top: cy });
      gsap.to(m, {
        x: gsap.utils.random(-220, 220), y: gsap.utils.random(-200, 60), rotation: gsap.utils.random(-360, 360),
        duration: gsap.utils.random(0.8, 1.3), ease: "power3.out"
      });
      gsap.to(m, { y: "+=160", autoAlpha: 0, delay: 0.7, duration: 0.8, ease: "power2.in", onComplete: () => m.remove() });
    }
  };

  Anim.menu = function (menu) {
    gsap.from(menu.querySelectorAll("li"), { autoAlpha: 0, x: -20, stagger: 0.06, duration: 0.4 });
  };

  /* ======================================================
     Interacciones globales (delegadas: sirven para el
     contenido que se vuelve a pintar)
     ====================================================== */
  function cursor() {
    if (!fino) return;
    const c = q(".cursor");
    const label = q(".cursor-label");
    const xTo = gsap.quickTo(c, "x", { duration: 0.35, ease: "power3" });
    const yTo = gsap.quickTo(c, "y", { duration: 0.35, ease: "power3" });
    window.addEventListener("pointermove", (e) => { xTo(e.clientX); yTo(e.clientY); });
    let actual = null;
    document.addEventListener("pointerover", (e) => {
      const el = e.target.closest("[data-cursor], a, button, input, select, textarea, label");
      if (el === actual) return;
      actual = el;
      const texto = el?.dataset?.cursor || "";
      label.textContent = texto;
      gsap.to(c, { scale: el ? (texto ? 4.2 : 2.2) : 1, opacity: el && el.matches("input, select, textarea") ? 0 : 0.9, duration: 0.35, ease: "power3" });
      gsap.to(label, { opacity: texto ? 1 : 0, duration: 0.2 });
    });
  }

  function interaccionesDelegadas() {
    if (!fino) return;
    const cache = new WeakMap();
    const ctl = (el, props) => {
      if (!cache.has(el)) cache.set(el, Object.fromEntries(props.map((p) => [p, gsap.quickTo(el, p, { duration: 0.5, ease: "power3" })])));
      return cache.get(el);
    };
    // Botones magnéticos
    document.addEventListener("pointermove", (e) => {
      const btn = e.target.closest(".btn, .order-pill, .mas");
      if (btn && !btn.disabled) {
        const r = btn.getBoundingClientRect();
        const c = ctl(btn, ["x", "y"]);
        c.x((e.clientX - r.left - r.width / 2) * 0.25);
        c.y((e.clientY - r.top - r.height / 2) * 0.35);
      }
      // Tarjetas de producto en 3D
      const card = e.target.closest(".grid-productos .producto");
      if (card) {
        const r = card.getBoundingClientRect();
        const c = ctl(card, ["rotationX", "rotationY"]);
        c.rotationY(((e.clientX - r.left) / r.width - 0.5) * 10);
        c.rotationX(-((e.clientY - r.top) / r.height - 0.5) * 10);
      }
    });
    document.addEventListener("pointerout", (e) => {
      const btn = e.target.closest(".btn, .order-pill, .mas");
      if (btn && !btn.contains(e.relatedTarget) && cache.has(btn)) { const c = cache.get(btn); c.x(0); c.y(0); }
      const card = e.target.closest(".grid-productos .producto");
      if (card && !card.contains(e.relatedTarget) && cache.has(card)) { const c = cache.get(card); c.rotationX(0); c.rotationY(0); }
    });
  }

  /* ======================================================
     Arranque (main.js lo llama al terminar de pintar)
     ====================================================== */
  Anim.iniciar = function () {
    loader();
    cursor();
    interaccionesDelegadas();
    gsap.from(".footer-grande", { yPercent: 60, ease: "none", scrollTrigger: { trigger: ".site-footer", start: "top bottom", end: "bottom bottom", scrub: true } });
    iniciado = true;
    if (vistaActual) montarVista(vistaActual);
    retrasoIntro = 0;
    const reubicar = () => Anim.indicador(q('#filtros .chip[aria-pressed="true"]'), true);
    window.addEventListener("resize", reubicar);
    if (document.fonts) document.fonts.ready.then(() => { reubicar(); ScrollTrigger.refresh(); });
  };
})();
