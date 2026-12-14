/*
 * UniPop ONE — module artwork ("planches").
 * One drawing language for the whole ecosystem: technical line drawings on a 320 × 180 plate,
 * primary lines in light turquoise, secondary lines at low opacity, ONE module accent colour.
 * Configured modules are "inked" (accent fills); unconfigured ones stay as blueprints (.draft).
 * Animated details (class h-*) play only on hover/focus and never loop.
 */
(function (root) {
  'use strict';
  const U = (root.UniPop = root.UniPop || {});

  const ART = {
    trula: `
      <rect class="ln" x="58" y="24" width="176" height="132" rx="6"/>
      <path class="ln2" d="M58 46h176"/>
      <rect class="ln2 fill-soft" x="70" y="32" width="54" height="6" rx="3"/>
      <g class="row">
        <rect class="ln" x="72" y="60" width="13" height="13" rx="3"/><path class="stroke-a" d="M75 66.5l3 3 5-6"/>
        <rect class="ln2 fill-soft" x="96" y="63" width="78" height="6" rx="3"/><rect class="ln2" x="196" y="61" width="26" height="10" rx="5"/>
      </g>
      <g class="row h-row">
        <rect class="fill-a hl" x="64" y="84" width="164" height="25" rx="5"/>
        <rect class="ln" x="72" y="90" width="13" height="13" rx="3"/><path class="stroke-a" d="M75 96.5l3 3 5-6"/>
        <rect class="ln2 fill-soft" x="96" y="93" width="62" height="6" rx="3"/><rect class="fill-a" x="196" y="91" width="26" height="10" rx="5"/>
      </g>
      <g class="row">
        <rect class="ln" x="72" y="120" width="13" height="13" rx="3"/><path class="stroke-a h-check" pathLength="1" d="M75 126.5l3 3 5-6"/>
        <rect class="ln2 fill-soft" x="96" y="123" width="92" height="6" rx="3"/><rect class="ln2" x="196" y="121" width="26" height="10" rx="5"/>
      </g>
      <path class="ln2 dash" d="M234 66h20v-8"/>
      <g class="h-bell" style="transform-origin:258px 36px">
        <path class="ln" d="M248 54v-8a10 10 0 0 1 20 0v8l3 4h-26z"/><path class="ln" d="M255 62a3.5 3.5 0 0 0 6 0"/><path class="ln" d="M258 30v4"/>
      </g>
      <text class="label-a" x="278" y="52">J−2</text>
      <circle class="ln2" cx="262" cy="118" r="20"/><path class="ln" d="M262 104v14l9 6"/><path class="ln2" d="M262 94v4M262 138v4M238 118h4M282 118h4"/>`,

    command: `
      <rect class="ln" x="36" y="28" width="248" height="124" rx="6"/>
      <rect class="fill-soft" x="36" y="28" width="248" height="20" rx="6"/>
      <path class="ln2" d="M36 48h248M71.4 48v104M106.9 48v104M142.3 48v104M177.7 48v104M213.1 48v104M248.6 48v104M36 82h248M36 116h248"/>
      <g class="ln2">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<circle cx="${53.7 + i * 35.4}" cy="38" r="2.2"/>`).join('')}</g>
      <rect class="fill-a h-bar b1" x="42" y="57" width="124" height="16" rx="4"/>
      <rect class="fill-a soft h-bar b2" x="112" y="91" width="130" height="16" rx="4"/>
      <rect class="fill-a h-bar b3" x="77" y="125" width="60" height="16" rx="4"/>
      <rect class="fill-a soft h-bar b4" x="184" y="125" width="94" height="16" rx="4"/>
      <g class="h-today"><path class="stroke-a strong" d="M160 50v100"/><path class="fill-a" d="M160 44l5 6h-10z"/></g>`,

    go: `
      <path class="ln" d="M30 26h186v128H30z"/>
      <path class="ln2" d="M30 74h70M120 74h96M100 26v20M100 58v16M150 26v48M30 112h56M106 112h110M86 112v42M150 112v16M150 140v14"/>
      <rect class="fill-soft" x="152" y="28" width="62" height="44" rx="2"/>
      <path class="ln" d="M44 154h22"/>
      <path class="stroke-a dotted h-path" d="M55 152V93h126V60"/>
      <g class="h-pin"><path class="fill-a" d="M181 26c-7 0-12 5-12 11.5 0 8 12 19 12 19s12-11 12-19C193 31 188 26 181 26z"/><circle class="dot-w" cx="181" cy="37.5" r="4"/></g>
      <circle class="ln" cx="266" cy="72" r="26"/><circle class="ln2" cx="266" cy="72" r="18"/>
      <g class="h-needle" style="transform-origin:266px 72px"><path class="fill-a" d="M266 52l5 20h-10z"/><path class="ln2 fill-soft" d="M266 92l5-20h-10z"/></g>
      <text class="label" x="261.5" y="42">N</text>
      <path class="ln2" d="M240 132h52M240 142h36"/>`,

    boost: `
      <path class="ln2" d="M60 150h232M60 30v120"/>
      <path class="ln2 dash" d="M60 120h232M60 90h232M60 60h232"/>
      <g class="h-bars">
        <rect class="fill-a soft b" x="78" y="116" width="26" height="34" rx="3"/>
        <rect class="fill-a soft b" x="120" y="102" width="26" height="48" rx="3"/>
        <rect class="fill-a b" x="162" y="86" width="26" height="64" rx="3"/>
        <rect class="fill-a b" x="204" y="66" width="26" height="84" rx="3"/>
        <rect class="fill-a b" x="246" y="44" width="26" height="106" rx="3"/>
      </g>
      <path class="ln strong h-trend" pathLength="1" d="M91 104L133 92L175 74L217 54L259 32"/>
      <g class="ln"><circle cx="91" cy="104" r="3.5"/><circle cx="133" cy="92" r="3.5"/><circle cx="175" cy="74" r="3.5"/><circle cx="217" cy="54" r="3.5"/></g>
      <circle class="fill-w" cx="259" cy="32" r="4.5"/>
      <g class="h-mega"><path class="ln" d="M16 58h10l18-12v36L26 70H16z"/><path class="ln" d="M22 70l4 14h6l-2-14"/>
        <path class="ln2 w1" d="M50 56a10 10 0 0 1 0 16"/><path class="ln2 w2" d="M54 50a18 18 0 0 1 0 28"/></g>`,

    inventory: `
      <path class="ln" d="M44 22v140M214 22v140M44 30h170M44 74h170M44 118h170M44 160h170"/>
      <rect class="ln" x="56" y="44" width="40" height="30" rx="2"/><rect class="fill-a soft" x="102" y="52" width="34" height="22" rx="2"/>
      <rect class="ln" x="142" y="40" width="58" height="34" rx="2"/><path class="ln2" d="M142 50h58"/>
      <g class="h-box"><rect class="fill-a" x="56" y="86" width="52" height="32" rx="2"/><path class="dot-line" d="M70 96h24"/></g>
      <rect class="ln" x="116" y="92" width="30" height="26" rx="2"/><rect class="ln" x="152" y="80" width="48" height="38" rx="2"/>
      <path class="ln2" d="M164 94h24M164 102h16"/>
      <rect class="ln" x="56" y="134" width="70" height="26" rx="2"/><rect class="fill-a soft" x="134" y="128" width="30" height="32" rx="2"/><rect class="ln" x="170" y="140" width="30" height="20" rx="2"/>
      <rect class="ln" x="232" y="56" width="68" height="62" rx="5"/>
      <path class="ln strong" d="M242 68v28M247 68v28M250 68v28M256 68v28M259 68v28M265 68v28M270 68v28M274 68v28M280 68v28M283 68v28M289 68v28"/>
      <path class="ln2" d="M242 106h46"/>
      <path class="stroke-a strong h-scan" d="M236 70h60"/>
      <path class="ln2 dash" d="M232 87h-18"/>`,

    studio: `
      <rect class="ln" x="52" y="28" width="164" height="124" rx="2"/>
      <path class="ln2" d="M52 18v6M42 28h6M216 18v6M226 28h-6M52 162v-6M42 152h6M216 162v-6M226 152h-6"/>
      <circle class="ln2 fill-soft" cx="104" cy="74" r="26"/><path class="ln2" d="M150 120l30-52 30 52z"/>
      <path class="stroke-a strong h-curve" pathLength="1" d="M70 130C96 66 132 150 158 92S196 48 206 46"/>
      <g class="h-handles"><path class="ln2" d="M70 130l-6-36M158 92l-18 24M158 92l18-24"/>
        <rect class="fill-w" x="61" y="90" width="6" height="6"/><rect class="fill-w" x="137" y="113" width="6" height="6"/><rect class="fill-w" x="173" y="65" width="6" height="6"/>
        <circle class="ln fill-n" cx="70" cy="130" r="4"/><circle class="ln fill-n" cx="158" cy="92" r="4"/></g>
      <g class="h-swatches">
        <rect class="sw s1" x="248" y="58" width="30" height="74" rx="6"/>
        <rect class="sw s2" x="248" y="58" width="30" height="74" rx="6"/>
        <rect class="sw s3" x="248" y="58" width="30" height="74" rx="6"/>
      </g>`,

    local: `
      <path class="ln2 dash" d="M24 148h272M46 34v114M224 34v114"/>
      <path class="ln" d="M44 145V60l90-36 90 36v85H44zM36 60l98-40 98 40"/>
      <path class="ln2" d="M44 99h180M134 60v85M44 60h180"/>
      <rect class="ln" x="58" y="72" width="28" height="17" rx="2"/>
      <rect class="fill-a soft" x="96" y="72" width="26" height="17" rx="2"/>
      <rect class="ln" x="146" y="72" width="28" height="17" rx="2"/>
      <rect class="fill-a soft" x="184" y="72" width="26" height="17" rx="2"/>
      <rect class="ln" x="58" y="112" width="28" height="20" rx="2"/>
      <rect class="ln" x="146" y="112" width="28" height="20" rx="2"/>
      <rect class="fill-a h-local-door" x="96" y="112" width="26" height="33" rx="2"/>
      <rect class="ln2" x="96" y="112" width="26" height="33" rx="2"/>
      <path class="ln2" d="M224 111h14v-22h13"/>
      <rect class="ln" x="251" y="64" width="46" height="54" rx="4"/>
      <path class="ln2" d="M257 77h34M257 88h34M257 99h34"/>
      <circle class="fill-a" cx="261" cy="72" r="2.5"/>
      <path class="stroke-a h-check" pathLength="1" d="M260 105l7 6 15-15"/>
      <path class="ln2" d="M44 154v5M224 154v5M44 157h180"/>`,

    newsletter: `
      <rect class="ln" x="48" y="24" width="148" height="132" rx="5"/>
      <path class="ln2" d="M48 45h148"/>
      <rect class="ln2 fill-soft" x="61" y="32" width="55" height="5" rx="2.5"/>
      <rect class="fill-a soft" x="61" y="57" width="53" height="39" rx="3"/>
      <path class="ln" d="M67 89l13-16 12 11 15-19"/>
      <path class="ln2" d="M125 61h58M125 71h47M125 81h55M61 108h122M61 119h98M61 130h112"/>
      <rect class="fill-a" x="61" y="139" width="49" height="8" rx="3"/>
      <path class="ln2 dash" d="M196 94h17"/>
      <g class="h-box">
        <rect class="ln fill-n" x="213" y="66" width="75" height="54" rx="5"/>
        <path class="ln" d="M216 71l34.5 26L285 71M216 115l22-27M285 115l-22-27"/>
        <circle class="fill-a" cx="279" cy="71" r="5"/>
      </g>
      <path class="ln2 dash" d="M218 135h65"/>
      <path class="stroke-a h-trend" pathLength="1" d="M228 147h48l-8-7m8 7-8 7"/>`,

    pictures: `
      <rect class="ln2" x="32" y="23" width="162" height="124" rx="5"/>
      <rect class="ln fill-n" x="42" y="33" width="162" height="124" rx="5"/>
      <rect class="ln2" x="52" y="43" width="142" height="100" rx="2"/>
      <circle class="fill-a" cx="159" cy="68" r="11"/>
      <path class="fill-a soft" d="M53 142v-22l38-43 34 36 22-24 46 42v11z"/>
      <path class="ln" d="M53 120l38-43 34 36 22-24 46 42"/>
      <path class="ln2" d="M42 25v-6h10M194 19h10v6M34 147h-6v10h6M212 147h6v10h-6"/>
      <path class="ln2 dash" d="M204 94h19"/>
      <path class="stroke-a h-trend" pathLength="1" d="M208 84h17l-5-5m5 5-5 5"/>
      <g class="h-box">
        <rect class="ln fill-n" x="230" y="65" width="62" height="54" rx="4"/>
        <circle class="fill-a" cx="277" cy="78" r="4.5"/>
        <path class="fill-a soft" d="M235 113v-10l13-14 14 15 9-11 16 15v5z"/>
        <path class="ln2" d="M235 103l13-14 14 15 9-11 16 15"/>
        <path class="ln2" d="M233 128v4h56v-4"/>
      </g>
      <path class="ln2" d="M42 166v5h162v-5"/>`,

    generic: `
      <rect class="ln" x="96" y="34" width="128" height="112" rx="8"/>
      <path class="ln2" d="M96 72h128M96 108h128M138.7 34v112M181.3 34v112"/>
      <rect class="fill-a" x="140" y="74" width="40" height="32" rx="3"/>`,
  };

  /** Inline SVG for a module ('icon' from the registry, or its id). */
  function art(m) {
    const key = ART[m.icon] ? m.icon : ART[m.id] ? m.id : 'generic';
    return `<svg class="art art-${key}" viewBox="0 0 320 180" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">${ART[key]}</svg>`;
  }

  /** Dark-stage accent per module (registry colours are tuned for light backgrounds). */
  const ACCENT = { trula: '#7FD3CF', command: '#93ADF4', go: '#6FCB9E', boost: '#E8B566', inventory: '#A3C2D6', studio: '#E79DB8', local: '#C0B0F0', newsletter: '#83D6F0', pictures: '#F1B38E' };
  function accent(m) {
    if (ACCENT[m.id]) return ACCENT[m.id];
    const hex = /^#([0-9a-f]{6})$/i.exec(m.accent || '');
    if (!hex) return '#B6DEDF';
    // lighten a registry colour for the dark stage
    const n = parseInt(hex[1], 16), mix = (c) => Math.round(c + (255 - c) * 0.45);
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((c) => mix(c).toString(16).padStart(2, '0')).join('');
  }

  U.portalArt = { art, accent, keys: Object.keys(ART) };
})(typeof globalThis !== 'undefined' ? globalThis : this);
