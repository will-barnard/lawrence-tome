<script setup>
import { computed } from 'vue';

const props = defineProps({ content: { type: Object, required: true }, variant: { type: String, default: 'default' } });

// Editors paste whatever link the share button gave them. Turn it into an
// embed address on an allowed host; anything else renders nothing rather
// than framing an arbitrary site on Lawrence's domain.
function resolve(raw) {
  const src = String(raw || '').trim();
  if (!src) return null;
  if (/^\/media\/[^/]+\.(mp4|webm|mov|m4v)$/i.test(src)) return { kind: 'file', src };
  let u;
  try { u = new URL(src); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  const host = u.hostname.replace(/^www\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.slice(1);
  else if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
    id = u.searchParams.get('v') || (u.pathname.match(/^\/(embed|shorts|live)\/([\w-]+)/) || [])[2];
  }
  if (id && /^[\w-]{6,20}$/.test(id)) return { kind: 'frame', src: `https://www.youtube-nocookie.com/embed/${id}` };
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const vid = (u.pathname.match(/(\d{5,})/) || [])[1];
    if (vid) return { kind: 'frame', src: `https://player.vimeo.com/video/${vid}` };
  }
  return null;
}

const items = computed(() => (props.content.videos || []).map((v) => ({ ...v, r: resolve(v.src) })).filter((v) => v.r));
const tag = computed(() => (['h1', 'h2', 'h3'].includes(props.content.headingLevel) ? props.content.headingLevel : 'h2'));
</script>

<template>
  <div class="vd" :class="[`vd--${content.size || 'medium'}`, { 'vd--pair': items.length > 1 }]">
    <div v-if="content.heading || content.body" class="vd__intro sp-container">
      <component :is="tag" v-if="content.heading" class="vd__heading">{{ content.heading }}</component>
      <p v-if="content.body" class="vd__body">{{ content.body }}</p>
    </div>
    <div v-if="items.length" class="vd__list">
      <figure v-for="(v, i) in items" :key="i" class="vd__item">
        <div class="vd__frame">
          <iframe
            v-if="v.r.kind === 'frame'"
            :src="v.r.src"
            :title="v.title || content.heading || 'Video'"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowfullscreen
          />
          <video v-else :src="v.r.src" controls preload="metadata" playsinline />
        </div>
        <figcaption v-if="v.credit">{{ v.credit }}</figcaption>
      </figure>
    </div>
  </div>
</template>

<style scoped>
.vd__intro { text-align: center; max-width: 46rem; margin-bottom: clamp(24px, 3vw, 48px); }
.vd__heading { margin-bottom: 0.4em; }
h1.vd__heading { font-size: var(--sp-h2-size); }
h3.vd__heading { font-size: var(--sp-h3-size); }
.vd__body { font-size: 0.82em; line-height: 1.9; margin: 0; }
.vd__list { display: grid; gap: var(--sp-gap); margin: 0 auto; padding: 0 var(--sp-gutter); }
.vd--medium .vd__list { max-width: calc(44rem + 2 * var(--sp-gutter)); }
.vd--wide .vd__list { max-width: calc(68rem + 2 * var(--sp-gutter)); }
.vd--full .vd__list { padding: 0; }
.vd--pair .vd__list { grid-template-columns: 1fr 1fr; max-width: var(--sp-content-width); }
.vd__item { margin: 0; }
.vd__frame { position: relative; aspect-ratio: 16 / 9; background: #000; }
.vd__frame iframe, .vd__frame video { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
figcaption { margin-top: 0.4rem; font-size: 0.95em; }
.vd--full figcaption { padding: 0 var(--sp-gutter); }
@media (max-width: 767px) { .vd--pair .vd__list { grid-template-columns: 1fr; } }
</style>
