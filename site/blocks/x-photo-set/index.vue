<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps({ content: { type: Object, required: true }, variant: { type: String, default: 'default' } });
const photos = computed(() => (props.content.images || []).filter((i) => i.image && i.image.src));
const open = ref(-1);
const hasCaption = computed(() => props.content.title || props.content.date || props.content.credit);

function step(d) { open.value = (open.value + d + photos.value.length) % photos.value.length; }
function onKey(e) {
  if (open.value < 0) return;
  if (e.key === 'Escape') open.value = -1;
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
}
// Keyboard handling is browser-only; SSR never runs onMounted.
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <div class="ps">
    <div v-if="hasCaption && content.captionPosition !== 'below'" class="ps__cap sp-container">
      <p v-if="content.title">{{ content.title }}</p>
      <p v-if="content.date">{{ content.date }}</p>
      <SpRichText v-if="content.credit" :html="content.credit" />
    </div>
    <div class="ps__grid" :style="{ '--cols': content.columns || 3 }">
      <button v-for="(p, i) in photos" :key="i" type="button" class="ps__btn" :aria-label="`Open photo ${i + 1} of ${photos.length}`" @click="open = i">
        <SpMedia :value="p.image" />
      </button>
    </div>
    <div v-if="hasCaption && content.captionPosition === 'below'" class="ps__cap ps__cap--below sp-container">
      <p v-if="content.title">{{ content.title }}</p>
      <p v-if="content.date">{{ content.date }}</p>
      <SpRichText v-if="content.credit" :html="content.credit" />
    </div>

    <div v-if="open >= 0" class="ps__box" role="dialog" aria-modal="true" aria-label="Photo viewer" @click.self="open = -1">
      <SpMedia :value="photos[open].image" eager />
      <button type="button" class="ps__nav ps__nav--prev" aria-label="Previous photo" @click="step(-1)">‹</button>
      <button type="button" class="ps__nav ps__nav--next" aria-label="Next photo" @click="step(1)">›</button>
      <button type="button" class="ps__close" aria-label="Close" @click="open = -1">×</button>
    </div>
  </div>
</template>

<style scoped>
.ps__cap { text-align: center; margin-bottom: clamp(32px, 5vw, 80px); }
.ps__cap--below { margin: clamp(24px, 3vw, 48px) auto 0; font-size: 0.85em; }
.ps__cap p, .ps__cap :deep(p) { margin: 0 0 0.9em; }
.ps__cap :deep(a) { text-underline-offset: 0.2em; }
.ps__grid {
  display: grid;
  grid-template-columns: repeat(var(--cols), 1fr);
  gap: clamp(8px, 1vw, 16px);
  max-width: calc(var(--sp-content-width) + 2 * var(--sp-gutter));
  margin: 0 auto;
  padding: 0 var(--sp-gutter);
}
.ps__btn { padding: 0; border: 0; background: none; cursor: zoom-in; display: block; }
.ps__btn :deep(img) { width: 100%; height: 100%; aspect-ratio: 1; object-fit: cover; display: block; }
.ps__box { position: fixed; inset: 0; z-index: 1000; background: rgba(20, 28, 20, 0.94); display: grid; place-items: center; cursor: zoom-out; }
.ps__box :deep(img) { max-width: 92vw; max-height: 88vh; object-fit: contain; cursor: default; }
.ps__nav, .ps__close { position: absolute; background: none; border: 0; color: var(--lt-cream); font-size: 3rem; line-height: 1; cursor: pointer; padding: 1rem; }
.ps__nav--prev { left: 0.5rem; top: 50%; transform: translateY(-50%); }
.ps__nav--next { right: 0.5rem; top: 50%; transform: translateY(-50%); }
.ps__close { top: 0.5rem; right: 0.75rem; font-size: 2.5rem; }
@media (max-width: 767px) { .ps__grid { grid-template-columns: repeat(2, 1fr); } }
</style>
