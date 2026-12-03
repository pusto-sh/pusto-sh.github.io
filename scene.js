const button = document.querySelector(".circle");
const oracleEntry = document.querySelector(".oracle-entry");
const light = document.querySelector("#light");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const activePulses = new Set();
const svgNamespace = "http://www.w3.org/2000/svg";
let atmosphere;
let oracleReveal;
const canAnimate = typeof Element.prototype.animate === "function";

function revealScene() {
  document.documentElement.classList.remove("render-pending");
  button.disabled = !canAnimate;
}

function rendererReady() {
  settle();
  revealScene();
}

// iOS Safari paints behind its bars only when artwork extends past the scroll position.
if (CSS.supports("-webkit-touch-callout", "none")) {
  const browser = matchMedia("(pointer: coarse) and (display-mode: browser)");
  const root = document.documentElement;

  function fitBrowserEdges() {
    root.classList.toggle("browser-bleed", browser.matches);
    if (window.visualViewport?.scale > 1) return;
    const offset = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    if (Math.abs(scrollY - offset) > 0.5) {
      window.scrollTo({ top: offset, left: 0, behavior: "instant" });
    }
  }

  fitBrowserEdges();
  browser.addEventListener("change", fitBrowserEdges);
  window.addEventListener("pageshow", fitBrowserEdges);
  window.addEventListener("resize", fitBrowserEdges);
  window.addEventListener("scroll", fitBrowserEdges, { passive: true });
}

// Supply SVG wash spacing in browsers without typed CSS arithmetic.
if (!CSS.supports("width", "calc(1px / 1px * 1px)")) {
  const scene = document.querySelector(".scene");
  function fitWashes() {
    const { width, height } = scene.getBoundingClientRect();
    const depth = Math.max(0, (height / width * 1536 - 1024) * 0.23828125);
    scene.style.setProperty("--ground-extra-depth", depth);
  }
  fitWashes();
  window.addEventListener("resize", fitWashes);
  window.addEventListener("pageshow", fitWashes);
}

function circle(radius, fill) {
  const element = document.createElementNS(svgNamespace, "circle");
  element.setAttribute("r", radius);
  element.setAttribute("fill", `url(#${fill})`);
  element.style.transformOrigin = "0 0";
  element.style.opacity = "0";
  return element;
}

function waveTravel(age) {
  const t = age * 1.05;
  return 1 - (1 + t) * Math.exp(-t);
}

function waveRadius(age) {
  return 132 + 1560 * waveTravel(age);
}

function revealOracle() {
  document.documentElement.classList.remove("oracle-pending");
  button.setAttribute("aria-expanded", "true");
  button.setAttribute("aria-label", "Send a wave of light");
  if (reducedMotion.matches || matchMedia("(forced-colors: active)").matches) return;

  const ink = oracleEntry.querySelector(".oracle-ink");
  const box = ink.getBoundingClientRect();
  const brush = button.getBoundingClientRect();
  const x = brush.left + brush.width / 2 - box.left;
  const y = brush.top + brush.height * (113 / 230) - box.top;
  const solidStop = 0.62;
  const farCorner = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
  const fullRadius = farCorner / solidStop;
  // Follow the painted wave until the ink is opaque. Cap travel time in tall skies.
  const maxSteps = 30;
  const stepMs = 100;
  const scale = Math.max(button.offsetWidth / 240, fullRadius / waveRadius(maxSteps * stepMs / 1000));
  const radii = [];
  for (let i = 0; i <= maxSteps; i++) {
    const radius = scale * waveRadius(i * stepMs / 1000);
    radii.push(radius);
    if (radius >= fullRadius) break;
  }

  // Only mask the inscription. The soft edge follows the landscape's wave front.
  const wash = `radial-gradient(closest-side, black ${solidStop * 100}%, transparent 100%)`;
  oracleReveal = ink.animate({
    maskImage: [wash, wash],
    maskPosition: radii.map(r => `${x - r}px ${y - r}px`),
    maskSize: radii.map(r => `${2 * r}px ${2 * r}px`),
    color: ["#aa7452", "currentColor"],
    filter: ["blur(2px)", "blur(0px)"],
  }, { duration: (radii.length - 1) * stepMs });
  oracleEntry.addEventListener("focus", () => oracleReveal.cancel(), { once: true });
}

function releaseLight() {
  if (atmosphere?.pulse()) return;
  if (document.hidden || activePulses.size >= 3) return;

  const group = document.createElementNS(svgNamespace, "g");
  const bounds = document.querySelector(".scene").getBoundingClientRect();
  const scaleX = bounds.width / 1536, scaleY = bounds.height / 1024;
  const brushScale = Math.min(scaleY / scaleX, 1.5);
  group.setAttribute("transform", `translate(1168 437) scale(${brushScale} ${brushScale * scaleX / scaleY})`);
  light.append(group);

  const animations = [];
  const pulse = {
    dispose() {
      if (!activePulses.delete(pulse)) return;
      group.remove();
      for (const animation of animations) animation.cancel();
    },
  };
  activePulses.add(pulse);

  const bloom = circle(440, "bloom");
  group.append(bloom);
  animations.push(bloom.animate(
    [{ opacity: 0 }, { opacity: reducedMotion.matches ? 0.35 : 0.18, offset: 0.15 }, { opacity: 0 }],
    { duration: reducedMotion.matches ? 700 : 1700, easing: "ease-out" },
  ));

  if (!reducedMotion.matches) {
    const wave = circle(680, "wave-warm");
    group.append(wave);
    const frames = Array.from({ length: 61 }, (_, i) => {
      const age = i / 60 * 7.5;
      const travel = waveTravel(age);
      const scale = 0.30 + travel * 2.9;
      const fade = Math.max(0, Math.min(1, (age - 5) / 2.5));
      return {
        offset: i / 60,
        transform: `scale(${scale * 1.06}, ${scale * 0.96})`,
        opacity: 0.65 * (1 - Math.exp(-age * 10)) * Math.exp(-age * 0.28)
          * (1 - fade * fade * (3 - 2 * fade)),
      };
    });
    animations.push(wave.animate(frames, {
      duration: 7500,
      easing: "linear",
      fill: "both",
    }));
  }

  // Cancellation rejects finished; handle it so pulse disposal still runs.
  Promise.all(animations.map(animation => animation.finished.catch(() => {})))
    .then(() => pulse.dispose());
}

function settle() {
  oracleReveal?.cancel();
  for (const pulse of activePulses) pulse.dispose();
}

if (canAnimate) {
  button.disabled = document.documentElement.classList.contains("render-pending");
  button.setAttribute("aria-expanded", "false");
  button.addEventListener("click", releaseLight);
  button.addEventListener("click", revealOracle, { once: true });
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) settle();
});
window.addEventListener("pagehide", settle);
window.addEventListener("resize", settle);
reducedMotion.addEventListener("change", settle);

const atmosphereURL = new URL("./atmosphere.js", import.meta.url);
atmosphereURL.search = new URL(import.meta.url).search;
import(atmosphereURL)
  .then(({ createAtmosphere }) => createAtmosphere(document.querySelector("main"), button, reducedMotion, rendererReady))
  .then(renderer => {
    atmosphere = renderer;
    if (!renderer) revealScene();
  })
  .catch(error => {
    console.warn("Using the SVG landscape:", error);
    revealScene();
  });
