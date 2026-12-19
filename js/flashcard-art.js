// Desene pentru fundalul flashcard-urilor: 60 de compoziții (una pe întrebare),
// făcute din ~25 de forme de bază în stil contur. Totul e SVG inline mic
// (sub 10 KB în total), fără imagini de descărcat. Sunt constante proprii,
// nu date introduse de utilizatori.
const FlashcardArt = (() => {
  // Formele sunt desenate într-un pătrat 64×64, în stil plat cu culori pline.
  const D = "#4a3b2a"; // contur
  const P = {
    person: '<path d="M32 22l-12 34h24z" fill="#3f6fb5"/><path d="M26 30l-8 14M38 30l8 14" /><path d="M20 24v34" stroke="#8a5a2b" stroke-width="2.5"/><circle cx="32" cy="14" r="8" fill="#f0c8a0"/><path d="M24 12a8 8 0 0 1 16 0c-4-2-12-2-16 0z" fill="#5a3a22"/><path d="M26 34h12" stroke="#e3b341" stroke-width="3"/>',
    crown: '<path d="M8 50l-2-28 14 12 12-18 12 18 14-12-2 28z" fill="#e3b341"/><path d="M8 50h48v6H8z" fill="#c98f1f"/><circle cx="32" cy="26" r="3" fill="#c8553d"/><circle cx="14" cy="42" r="2.5" fill="#3f9b5a"/><circle cx="50" cy="42" r="2.5" fill="#3f6fb5"/>',
    castle: '<path d="M6 58V24h9v-6h6v6h6v-6h6v6h6v-6h6v6h9v34z" fill="#d6c5a2"/><path d="M26 58V44a6 6 0 0 1 12 0v14z" fill="#5a4630"/><path d="M12 32h5v7h-5zM47 32h5v7h-5zM30 28h4v6h-4z" fill="#5a4630"/><path d="M32 18V4" /><path d="M32 4l12 4-12 5z" fill="#c8553d"/><path d="M6 36h52M6 48h20M38 48h20" stroke="#bba982" stroke-width="1.2"/>',
    house: '<path d="M10 58V30h44v28z" fill="#ead6ac"/><path d="M4 32L32 8l28 24z" fill="#b5533c"/><path d="M26 58V42h12v16z" fill="#6b4a2b"/><path d="M14 36h8v8h-8zM42 36h8v8h-8z" fill="#9fd0e8"/><path d="M18 36v8M14 40h8M46 36v8M42 40h8" stroke="#4a3b2a" stroke-width="1"/>',
    tent: '<path d="M2 58L32 8l30 50z" fill="#c9a46a"/><path d="M32 8l30 50H32z" fill="#b48c52"/><path d="M32 58L22 40h20z" fill="#4a3322"/><path d="M32 8V2M2 58h60" /><path d="M20 58L14 46M44 58l6-12" stroke="#8a5a2b"/>',
    stone: '<path d="M8 56l-4-22 14-20 24 4 14 16-4 22z" fill="#b4ab9c"/><path d="M18 14l6 20 10 4-4 18M44 18l-8 18" stroke="#8d8576" stroke-width="1.5"/><path d="M12 56h42" stroke="#6b8f4e" stroke-width="4"/>',
    tomb: '<path d="M12 58V28a20 20 0 0 1 40 0v30z" fill="#bfb9ad"/><path d="M2 58h60" stroke="#6b8f4e" stroke-width="4"/><path d="M18 58V32a14 14 0 0 1 28 0" stroke="#a09a8d" stroke-width="1.2"/>',
    sword: '<g transform="rotate(45 32 32)"><path d="M29 4h6l2 38h-10z" fill="#c9ced6"/><path d="M32 4v38" stroke="#8d95a2" stroke-width="1"/><path d="M20 42h24v5H20z" fill="#e3b341"/><path d="M29 47h6v12h-6z" fill="#8a5a2b"/></g><g transform="rotate(-45 32 32)"><path d="M29 4h6l2 38h-10z" fill="#c9ced6"/><path d="M32 4v38" stroke="#8d95a2" stroke-width="1"/><path d="M20 42h24v5H20z" fill="#e3b341"/><path d="M29 47h6v12h-6z" fill="#8a5a2b"/></g>',
    ark: '<path d="M2 36h8M54 36h8" stroke="#8a5a2b" stroke-width="3"/><rect x="8" y="28" width="48" height="26" rx="2" fill="#d9a93b"/><rect x="6" y="22" width="52" height="8" rx="2" fill="#f0c95a"/><path d="M8 40h48" stroke="#b9852a" stroke-width="1.5"/><path d="M16 22c-4-8 2-14 8-10M48 22c4-8-2-14-8-10" fill="#fff6d8"/><path d="M26 22c2-4 10-4 12 0" fill="#fff6d8"/><circle cx="20" cy="47" r="2.2" fill="#c8553d"/><circle cx="44" cy="47" r="2.2" fill="#3f6fb5"/>',
    altar: '<path d="M8 58h48V46H8z" fill="#bcb3a2"/><path d="M12 46V34h40v12z" fill="#cfc7b6"/><path d="M12 40h40" stroke="#9b9382" stroke-width="1"/><path d="M32 6c4 8 12 10 8 22-3 6-13 6-16 0-4-8 4-12 8-22z" fill="#f08a2b"/><path d="M32 16c2 6 7 8 4 14-2 3-8 3-9-1-1-5 3-8 5-13z" fill="#ffd45a"/>',
    tree: '<path d="M29 60V36l-8-8M35 60V34l8-6" fill="none" stroke="#7a5230" stroke-width="5"/><circle cx="32" cy="20" r="13" fill="#5e9a4c"/><circle cx="19" cy="28" r="10" fill="#6fae58"/><circle cx="45" cy="28" r="10" fill="#6fae58"/><circle cx="32" cy="30" r="9" fill="#4f8a40"/>',
    forest: '<path d="M14 60V46M32 60V44M50 60V46" stroke="#7a5230" stroke-width="4"/><path d="M14 8l-12 28h24zM14 24L0 50h28z" fill="#3f7d3c"/><path d="M32 6L18 34h28zM32 22L14 52h36z" fill="#4f9448"/><path d="M50 10L38 36h24zM50 26L36 52h28z" fill="#3f7d3c"/>',
    mountain: '<path d="M0 58L24 12l14 22 8-12 18 36z" fill="#a1957f"/><path d="M24 12l-8 14 6-3 4 6 4-6 4 4z" fill="#fff"/><path d="M24 12l14 22 8-12 18 36H38z" fill="#8c8069"/><path d="M0 58h64" stroke="#6b8f4e" stroke-width="5"/>',
    wave: '<path d="M0 16q8-8 16 0t16 0 16 0 16 0v12H0z" fill="#7cc0e8"/><path d="M0 32q8-8 16 0t16 0 16 0 16 0v12H0z" fill="#5fa8d3"/><path d="M0 48q8-8 16 0t16 0 16 0 16 0v16H0z" fill="#4b93c2"/><path d="M8 22q4-3 8 0M36 38q4-3 8 0" stroke="#fff" stroke-width="1.5"/>',
    well: '<path d="M10 62V32M54 62V32" stroke="#8a5a2b" stroke-width="4"/><path d="M4 34L32 8l28 26z" fill="#b5533c"/><path d="M8 62V48h48v14z" fill="#bcb3a2"/><path d="M12 54h40M24 48v14M40 48v14" stroke="#9b9382" stroke-width="1.2"/><path d="M32 34v12" stroke="#4a3b2a" stroke-width="1.5"/><path d="M27 44h10v6H27z" fill="#8a5a2b"/>',
    cloud: '<path d="M14 38a11 11 0 0 1 2-22 15 15 0 0 1 28 4 10 10 0 0 1 4 18z" fill="#dfe6ee"/><path d="M18 46l-3 10M32 48l-3 10M46 46l-3 10" stroke="#5fa8d3" stroke-width="3"/>',
    eye: '<path d="M2 32Q32 2 62 32 32 62 2 32z" fill="#fff"/><circle cx="32" cy="32" r="12" fill="#6b8f4e"/><circle cx="32" cy="32" r="6" fill="#222"/><circle cx="36" cy="28" r="2.5" fill="#fff"/>',
    helmet: '<path d="M12 42a20 20 0 0 1 40 0z" fill="#b9c0cc"/><path d="M12 42v16h40V42z" fill="#9aa2b0"/><path d="M32 22V8l10 8-10 2z" fill="#c8553d"/><path d="M20 50h24M32 42v16" stroke="#6b7280" stroke-width="2"/>',
    table: '<path d="M4 28h56v6H4z" fill="#8a5a2b"/><path d="M10 34v24M54 34v24" stroke="#6b4423" stroke-width="5"/><path d="M14 28c0-8 10-8 10 0M30 28h6v-8h-6z" fill="#e8c27a"/><path d="M42 28a6 6 0 0 1 12 0z" fill="#d9503a"/>',
    pillar: '<path d="M16 8h32v6H16zM22 14h20v36H22zM16 50h32v6H16zM12 56h40v6H12z" fill="#d1c8b6"/><path d="M28 14v36M36 14v36" stroke="#a89f8c" stroke-width="1.5"/>',
    cow: '<path d="M8 26h38l8 8v12H8z" fill="#a8683a"/><path d="M14 30h14v10H14z" fill="#f4ead8"/><path d="M46 24l6-8 8 4-4 14-10 2z" fill="#b97544"/><path d="M52 16l-2-6M58 20l4-4" stroke="#4a3b2a" stroke-width="2"/><path d="M14 46v14M26 46v14M38 46v14M48 46v14" stroke="#6b4423" stroke-width="4"/><path d="M8 28q-6 4-4 14" stroke="#6b4423" stroke-width="2.5" fill="none"/><circle cx="55" cy="22" r="1.5" fill="#222"/>',
    bones: '<path d="M14 22a5 5 0 1 1 6-8l30 30a5 5 0 1 1 8 6 5 5 0 1 1-6-8L16 22z" fill="#f2ead2"/><path d="M50 22a5 5 0 1 0-6-8L14 44a5 5 0 1 0-8 6 5 5 0 1 0 6 8l32-30z" fill="#e8dfc3"/><circle cx="32" cy="32" r="7" fill="#f2ead2"/>',
    arrow: '<path d="M4 24h38V10l20 22-20 22V40H4z" fill="#d9503a"/>',
    pin: '<path d="M32 62C18 44 12 36 12 26a20 20 0 0 1 40 0c0 10-6 18-20 36z" fill="#d9503a"/><circle cx="32" cy="26" r="8" fill="#fff"/>',
    harp: '<path d="M16 58V12c20-6 34 2 34 18 0 10-8 18-14 28z" fill="#b8793a"/><path d="M24 20v34M30 18v32M36 20v26M42 26v16" stroke="#f3e3b0" stroke-width="1.6"/>',
    heart: '<path d="M32 56C10 40 6 28 10 20a12 12 0 0 1 22 2 12 12 0 0 1 22-2c4 8 0 20-22 36z" fill="#d9503a"/>',
    scroll: '<rect x="14" y="10" width="36" height="44" rx="3" fill="#f2e6c2"/><path d="M20 20h24M20 28h24M20 36h24M20 44h16"/><ellipse cx="14" cy="32" rx="3" ry="22" fill="#d9b86a"/><ellipse cx="50" cy="32" rx="3" ry="22" fill="#d9b86a"/>',
    bread: '<ellipse cx="32" cy="38" rx="26" ry="16" fill="#d9a05b"/><path d="M18 32l6 8M30 28l6 10M42 30l6 8"/>',
    sheep: '<path d="M19 46v13M27 49v12M36 49v12M44 45v13" stroke="#4a3b2a" stroke-width="4"/><circle cx="20" cy="30" r="11" fill="#fffdf6"/><circle cx="31" cy="25" r="12" fill="#fffdf6"/><circle cx="42" cy="30" r="10" fill="#fffdf6"/><circle cx="40" cy="39" r="10" fill="#fffdf6"/><circle cx="28" cy="41" r="11" fill="#fffdf6"/><circle cx="17" cy="39" r="9" fill="#fffdf6"/><circle cx="20" cy="30" r="11" fill="#fffdf6" stroke="none"/><circle cx="31" cy="25" r="12" fill="#fffdf6" stroke="none"/><circle cx="42" cy="30" r="10" fill="#fffdf6" stroke="none"/><circle cx="40" cy="39" r="10" fill="#fffdf6" stroke="none"/><circle cx="28" cy="41" r="11" fill="#fffdf6" stroke="none"/><circle cx="17" cy="39" r="9" fill="#fffdf6" stroke="none"/><path d="M10 34q-6 0-5 6" fill="none"/><ellipse cx="42" cy="24" rx="7" ry="3.5" fill="#6b5340" transform="rotate(25 42 24)"/><ellipse cx="62" cy="24" rx="7" ry="3.5" fill="#6b5340" transform="rotate(-25 62 24)"/><ellipse cx="52" cy="31" rx="9" ry="12" fill="#6b5340"/><circle cx="48.5" cy="28" r="2.4" fill="#fff" stroke="none"/><circle cx="55.5" cy="28" r="2.4" fill="#fff" stroke="none"/><circle cx="48.8" cy="28.4" r="1.2" fill="#222" stroke="none"/><circle cx="55.2" cy="28.4" r="1.2" fill="#222" stroke="none"/><path d="M49 37q3 3 6 0" stroke="#fffdf6" stroke-width="1.5" fill="none"/><circle cx="48" cy="19" r="5" fill="#fffdf6"/><circle cx="55" cy="19" r="4.5" fill="#fffdf6"/>',
    shield: '<path d="M12 10h40v22c0 14-10 22-20 26C22 54 12 46 12 32z" fill="#4f7cc4"/><path d="M32 16v36M18 28h28" stroke="#e3b341" stroke-width="4"/>',
    spear: '<path d="M10 58L48 14" stroke="#8a5a2b" stroke-width="3"/><path d="M44 6l14 4-4 14-10-6z" fill="#c9ced4"/>',
    cup: '<path d="M16 16h32l-4 22a12 12 0 0 1-24 0z" fill="#e3b341"/><path d="M32 42v10M22 56h20"/><path d="M48 20h6a6 6 0 0 1 0 14h-8"/>',
    sling: '<path d="M10 52c8-30 28-40 42-36" stroke="#8a5a2b" stroke-width="2.5"/><ellipse cx="30" cy="38" rx="8" ry="6" fill="#d9c9a6"/><circle cx="44" cy="22" r="6" fill="#8d8d8d"/>',
    warrior: '<path d="M8 62c0-16 9-21 21-21s21 5 21 21z" fill="#3f6fb5"/><path d="M29 42v20M16 52h26" stroke="#e3b341" stroke-width="3"/><circle cx="29" cy="28" r="12" fill="#f0c8a0"/><circle cx="24.5" cy="28" r="1.6" fill="#222" stroke="none"/><circle cx="33.5" cy="28" r="1.6" fill="#222" stroke="none"/><path d="M24 34q5 4 10 0" fill="none"/><path d="M15 26a14 14 0 0 1 28 0z" fill="#c9ced6"/><path d="M15 26h28" stroke="#8d95a2" stroke-width="3"/><path d="M22 12q7-14 20-6-8 0-10 9z" fill="#d9503a"/><path d="M53 4l4 6v30h-8V10z" fill="#dfe4ec"/><path d="M53 8v32" stroke="#8d95a2" stroke-width="1"/><path d="M44 40h18v5H44z" fill="#e3b341"/><path d="M50 45h6v10h-6z" fill="#8a5a2b"/><circle cx="53" cy="47" r="5" fill="#f0c8a0"/>',
    star: '<path d="M32 6l7 18 19 2-14 13 5 19-17-10-17 10 5-19L6 26l19-2z" fill="#f2c94c"/>',
    hand: '<path d="M18 58V30l-4-10a3 3 0 0 1 6-2l4 8V12a3 3 0 0 1 6 0v16V8a3 3 0 0 1 6 0v20V12a3 3 0 0 1 6 0v22l4-6a3 3 0 0 1 5 3l-8 20c-2 6-6 9-12 9z" fill="#f0c8a0"/>',
    book: '<path d="M8 14c10-4 18-4 24 2 6-6 14-6 24-2v38c-10-4-18-4-24 2-6-6-14-6-24-2z" fill="#f2e6c2"/><path d="M32 16v38M14 24c6-2 10-2 14 0M14 32c6-2 10-2 14 0M36 24c4-2 8-2 14 0M36 32c4-2 8-2 14 0"/>',
  };

  // [formă, x, y, scară] — fiecare întrebare e o mică scenă.
  const S = (...items) => items;
  const G = {
    // Cardul 1
    "geografie-1-1": S(["pillar", -4, 0, 1], ["mountain", 26, 22, .6]),
    "geografie-1-2": S(["stone", 0, 0, 1]),
    "geografie-1-3": S(["person", 0, 6, .9], ["crown", 30, -2, .6]),
    "geografie-1-4": S(["castle", 0, 14, .8], ["helmet", 30, 18, .6]),
    "geografie-1-5": S(["sword", 0, 0, 1]),
    "geografie-1-6": S(["helmet", 0, 0, .8], ["castle", 26, 20, .7]),
    // Cardul 2
    "geografie-2-1": S(["house", 0, 6, .9], ["person", 34, 20, .6]),
    "geografie-2-2": S(["well", 0, 0, 1]),
    "geografie-2-3": S(["eye", 0, 0, 1]),
    "geografie-2-4": S(["person", 0, 6, .8], ["arrow", 28, 24, .6]),
    "geografie-2-5": S(["house", 0, 6, .7], ["house", 30, 18, .6]),
    "geografie-2-6": S(["altar", 0, 4, .8], ["person", 34, 12, .7]),
    // Cardul 3
    "geografie-3-1": S(["cow", 0, 0, 1]),
    "geografie-3-2": S(["castle", 0, 4, .55], ["castle", 32, 4, .55], ["castle", 16, 32, .55]),
    "geografie-3-3": S(["ark", 0, 6, .9], ["eye", 34, 34, .5]),
    "geografie-3-4": S(["castle", 0, 4, .6], ["castle", 32, 4, .6], ["castle", 16, 34, .6]),
    "geografie-3-5": S(["house", 0, 4, .8], ["ark", 34, 28, .5]),
    "geografie-3-6": S(["stone", 0, 0, 1]),
    // Cardul 4
    "geografie-4-1": S(["tree", 0, 0, 1], ["person", 36, 12, .7]),
    "geografie-4-2": S(["house", 0, 4, .9], ["eye", 36, 34, .5]),
    "geografie-4-3": S(["castle", 0, 6, 1], ["sword", 34, 30, .5]),
    "geografie-4-4": S(["person", 0, 6, .8], ["person", 30, 12, .7]),
    "geografie-4-5": S(["castle", 0, 14, .8], ["crown", 28, -2, .6]),
    "geografie-4-6": S(["tree", 8, 0, 1]),
    // Cardul 5
    "geografie-5-1": S(["mountain", 0, 22, .6], ["sword", 24, 0, .7]),
    "geografie-5-2": S(["table", 0, 4, 1]),
    "geografie-5-3": S(["ark", 0, 4, 1]),
    "geografie-5-4": S(["wave", 0, 0, 1]),
    "geografie-5-5": S(["house", 0, 0, 1]),
    "geografie-5-6": S(["ark", 0, 8, .9], ["person", 36, 6, .6]),
    // Cardul 6
    "geografie-6-1": S(["forest", 0, 0, 1]),
    "geografie-6-2": S(["altar", 0, 8, .8], ["crown", 30, -2, .6]),
    "geografie-6-3": S(["person", 6, 4, 1], ["table", 32, 24, .5]),
    "geografie-6-4": S(["well", 0, 8, .9], ["person", 36, 14, .6]),
    "geografie-6-5": S(["forest", 0, 8, .8], ["sword", 32, 0, .6]),
    "geografie-6-6": S(["altar", 0, 0, 1]),
    // Cardul 7
    "geografie-7-1": S(["ark", 0, 8, .9], ["helmet", 34, 6, .6]),
    "geografie-7-2": S(["tent", 0, 0, 1]),
    "geografie-7-3": S(["mountain", 0, 8, .7], ["arrow", 30, 30, .6]),
    "geografie-7-4": S(["ark", 0, 8, .8], ["arrow", 32, 28, .6]),
    "geografie-7-5": S(["house", 0, 0, 1]),
    "geografie-7-6": S(["mountain", 0, 16, .8], ["house", 34, 4, .5]),
    // Cardul 8
    "geografie-8-1": S(["well", 0, 10, .8], ["wave", 32, 30, .5]),
    "geografie-8-2": S(["mountain", 0, 0, 1]),
    "geografie-8-3": S(["cow", 0, 6, .8], ["arrow", 36, 28, .5]),
    "geografie-8-4": S(["person", 0, 6, .8], ["well", 30, 10, .6]),
    "geografie-8-5": S(["house", 0, 4, .8], ["person", 38, 12, .6]),
    "geografie-8-6": S(["mountain", 0, 16, .7], ["person", 32, 6, .6]),
    // Cardul 9
    "geografie-9-1": S(["castle", 0, 0, 1]),
    "geografie-9-2": S(["castle", 0, 10, .9], ["crown", 32, -2, .6]),
    "geografie-9-3": S(["crown", 0, 0, 1]),
    "geografie-9-4": S(["castle", 0, 6, .7], ["sword", 30, 26, .6]),
    "geografie-9-5": S(["mountain", 0, 24, .9], ["cloud", 22, -4, .6]),
    "geografie-9-6": S(["tomb", 0, 0, 1]),
    // Cardul 10
    "geografie-10-1": S(["person", 0, 6, .8], ["arrow", 28, 26, .6]),
    "geografie-10-2": S(["castle", 4, 6, 1]),
    "geografie-10-3": S(["wave", 0, 22, .9], ["person", 28, 0, .5]),
    "geografie-10-4": S(["pillar", 0, 0, 1]),
    "geografie-10-5": S(["person", 6, 6, 1], ["house", 36, 26, .5]),
    "geografie-10-6": S(["tomb", 0, 6, .8], ["bones", 30, 26, .6]),
  };

  function svgFor(id, own) {
    const scene = own || G[id];
    if (!scene) return null;
    const water = scene.some(([n]) => n === "wave");
    const sky = '<rect x="-60" y="-4" width="184" height="72" fill="#e3f2fb"/>';
    const ground = water ? "" : '<path d="M-60 50q40-12 92-2t92-6v26H-60z" fill="#ecd9a6"/><path d="M-60 58q50-8 92 0t92-4v14H-60z" fill="#dcc48a"/>';
    const body = scene.filter(([name]) => P[name]).map(([name, x, y, s]) =>
      `<g transform="translate(${x} ${y}) scale(${s})" stroke-width="${(1 / s).toFixed(1)}">${P[name]}</g>`).join("");
    return sky + ground + body;
  }

  const icon = (name) => P[name] || "";

  return { svgFor, icon, ids: Object.keys(G), shapes: Object.keys(P) };
})();

if (typeof module !== "undefined") module.exports = FlashcardArt;
