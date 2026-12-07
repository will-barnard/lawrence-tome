<script setup>
import { computed } from 'vue';

const props = defineProps({ content: { type: Object, required: true }, variant: { type: String, default: 'default' } });

// How the loop stays seamless: the path is two identical wave periods wide
// (0–1800, 1800–3600) and every phrase is pinned to a fixed fraction of the
// path's length, so the second half is an exact copy of the first. Sliding
// the whole SVG left by half its width lands it back where it started.
const PHRASES_PER_PERIOD = 3;
const unit = computed(() => `${'\\'.repeat(10)} ${props.content.text || ''} ${'/'.repeat(10)}`);
const offsets = computed(() => Array.from({ length: PHRASES_PER_PERIOD * 2 }, (_, i) => `${(i * 50) / PHRASES_PER_PERIOD}%`));
const duration = computed(() => ({ slow: '60s', normal: '40s', fast: '24s' }[props.content.speed] || '40s'));
// A sine-ish wave from smooth cubic segments: 3600 wide, wavelength 600,
// so each half (0–1800, 1800–3600) holds three whole waves.
const WAVE = 'M0 60 C150 0 150 0 300 60 S450 120 600 60 S750 0 900 60 S1050 120 1200 60 S1350 0 1500 60 S1650 120 1800 60 S1950 0 2100 60 S2250 120 2400 60 S2550 0 2700 60 S2850 120 3000 60 S3150 0 3300 60 S3450 120 3600 60';
</script>

<template>
  <div class="cm" :style="{ '--cm-duration': duration }" role="img" :aria-label="content.text">
    <svg class="cm__svg" viewBox="0 0 3600 120" aria-hidden="true" focusable="false">
      <defs><path id="lt-river-wave" :d="WAVE" /></defs>
      <text v-for="(o, i) in offsets" :key="i" class="cm__text">
        <textPath href="#lt-river-wave" :startOffset="o">{{ unit }}</textPath>
      </text>
    </svg>
  </div>
</template>

<style scoped>
/* Full-bleed strip; the edges fade out like the original's marquee mask. */
.cm {
  overflow: hidden;
  -webkit-mask-image: linear-gradient(to right, transparent 0%, #000 15%, #000 85%, transparent 100%);
  mask-image: linear-gradient(to right, transparent 0%, #000 15%, #000 85%, transparent 100%);
}
.cm__svg { display: block; width: 200%; height: auto; animation: cm-drift var(--cm-duration) linear infinite; overflow: visible; }
.cm__text { font-family: var(--sp-font-heading); font-weight: 500; font-size: 28px; fill: currentColor; letter-spacing: 0.02em; }
@keyframes cm-drift { from { transform: translateX(0); } to { transform: translateX(-50%); } }
@media (max-width: 767px) { .cm__svg { width: 480%; } }
@media (prefers-reduced-motion: reduce) { .cm__svg { animation: none; } }
</style>
