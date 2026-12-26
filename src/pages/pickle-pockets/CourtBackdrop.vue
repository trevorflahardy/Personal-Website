<!-- An out-of-focus court behind the product. Colours come from the page. -->
<template>
    <div class="court" aria-hidden="true">
        <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice">
            <rect class="sky" width="1600" height="400" />
            <g class="trees">
                <rect y="350" width="1600" height="100" />
                <circle cx="-50" cy="310" r="83" /><circle cx="8" cy="306" r="84" /><circle cx="100" cy="380" r="105" /><circle cx="134" cy="353" r="76" /><circle cx="194" cy="310" r="72" /><circle cx="287" cy="382" r="108" /><circle cx="344" cy="319" r="78" /><circle cx="399" cy="373" r="111" /><circle cx="471" cy="308" r="96" /><circle cx="524" cy="350" r="70" /><circle cx="578" cy="308" r="116" /><circle cx="656" cy="354" r="78" /><circle cx="720" cy="357" r="112" /><circle cx="779" cy="350" r="84" /><circle cx="831" cy="343" r="69" /><circle cx="882" cy="381" r="62" /><circle cx="933" cy="362" r="76" /><circle cx="1015" cy="347" r="80" /><circle cx="1095" cy="319" r="84" /><circle cx="1126" cy="363" r="76" /><circle cx="1194" cy="374" r="79" /><circle cx="1264" cy="390" r="66" /><circle cx="1306" cy="322" r="105" /><circle cx="1390" cy="323" r="79" /><circle cx="1435" cy="345" r="62" /><circle cx="1517" cy="389" r="117" /><circle cx="1581" cy="395" r="61" /><circle cx="1625" cy="396" r="106" />
            </g>
            <g class="lamps"><circle cx="230" cy="120" r="34" /><circle cx="300" cy="120" r="34" /><circle cx="1320" cy="120" r="34" /><circle cx="1390" cy="120" r="34" /></g>
            <rect class="apron" y="440" width="1600" height="560" />
            <path class="play" d="M430 500H1170L1760 1000H-160Z" />
            <g class="lines">
                <path d="M430 500H1170L1760 1000M430 500L-160 1000" /><path d="M800 500V570M190 700H1410" /><path d="M800 700V1000" />
            </g>
            <path class="net" d="M300 585H1300V640H300Z" /><path class="tape" d="M290 582H1310" />
        </svg>
    </div>
</template>

<style scoped>
.court { position: absolute; inset: 0; overflow: hidden; background: var(--play); }
svg { position: absolute; inset: -3%; width: 106%; height: 106%; filter: blur(11px); }
.sky { fill: var(--sky); }
.trees { fill: var(--trees); }
.lamps { fill: #fff8df; opacity: var(--lamps); }
.apron { fill: var(--apron); }
.play { fill: var(--play); }
.lines { fill: none; stroke: var(--line); stroke-width: 15; }
.net { fill: rgb(16 26 34 / 0.38); }
.tape { stroke: var(--line); stroke-width: 11; }
svg * { transition: fill 600ms ease, stroke 600ms ease, opacity 600ms ease; }
@media (prefers-reduced-motion: reduce) { svg * { transition: none; } }
</style>
