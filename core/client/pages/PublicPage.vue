<script setup>
import { computed, onBeforeUnmount, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useContentStore } from '../stores/content.js';
import SiteHeader from '../components/SiteHeader.vue';
import SiteFooter from '../components/SiteFooter.vue';
import BlockRenderer from '../components/BlockRenderer.vue';

const route = useRoute();
const store = useContentStore();
const path = computed(() => normalise(route.path));
const page = computed(() => store.pages[path.value]);
const missing = computed(() => store.missing[path.value]);

function normalise(p) {
  const s = decodeURIComponent(p).replace(/\/+$/, '');
  return s === '' ? '/' : s;
}

async function load() {
  await Promise.all([store.ensureSite(), store.ensurePage(path.value)]);
  if (typeof document !== 'undefined' && page.value) {
    const site = store.site?.siteTitle || '';
    document.title = page.value.seo?.title || [page.value.title, site].filter(Boolean).join(' — ');
  }
}

// On the server, content is injected into the store before render
// (entry-server.js), so only the client ever fetches.
if (typeof window !== 'undefined') watch(path, load, { immediate: true });

// ── live preview (editor-preview patch) ─────────────────────────────────
// The admin's page editor shows this page in an iframe with ?live=1 and
// posts its unsaved state here on every edit, so the preview is the real
// site's components and CSS, not an approximation. Only a same-origin
// parent is listened to: another site framing this page can't inject
// content. Links and forms are inert so a click selects a section instead
// of navigating the preview away.
let live = false;
const sections = () => [...document.querySelectorAll('main > section.sp-section')];

function onMessage(e) {
  if (e.origin !== location.origin || e.source !== window.parent) return;
  const d = e.data || {};
  if (d.type === 'sp-preview' && d.page) {
    store.pages[path.value] = d.page;
    if (d.site) store.site = d.site;
  }
  if (d.type === 'sp-focus') {
    for (const s of sections()) s.classList.remove('sp-live-selected');
    const el = sections()[d.index];
    if (el) {
      el.classList.add('sp-live-selected');
      if (d.scroll !== false) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
function onClick(e) {
  if (e.target.closest('a')) e.preventDefault();
  const sec = e.target.closest('main > section.sp-section');
  if (sec) window.parent.postMessage({ type: 'sp-select', index: sections().indexOf(sec) }, location.origin);
}
function onSubmit(e) { e.preventDefault(); }

onMounted(() => {
  live = new URLSearchParams(location.search).has('live') && window.parent !== window;
  if (!live) return;
  document.documentElement.classList.add('sp-live');
  window.addEventListener('message', onMessage);
  document.addEventListener('click', onClick, true);
  document.addEventListener('submit', onSubmit, true);
  window.parent.postMessage({ type: 'sp-preview-ready' }, location.origin);
});
onBeforeUnmount(() => {
  if (!live) return;
  window.removeEventListener('message', onMessage);
  document.removeEventListener('click', onClick, true);
  document.removeEventListener('submit', onSubmit, true);
});
</script>

<template>
  <div class="sp-site">
    <a class="sp-skip" href="#main">Skip to content</a>
    <SiteHeader :site="store.site" />
    <main id="main">
      <template v-if="page">
        <BlockRenderer v-for="(block, i) in page.blocks" :key="block.id ?? `new-${i}`" :block="block" />
      </template>
      <section v-else-if="missing" class="sp-section"><div class="sp-container">
        <h1>Page not found</h1>
        <p><SpLink to="/">Back to the home page</SpLink></p>
      </div></section>
    </main>
    <SiteFooter :site="store.site" />
  </div>
</template>

<style>
/* Live-preview affordances; .sp-live is only ever set inside the editor's iframe. */
.sp-live main > section.sp-section { cursor: pointer; }
.sp-live main > section.sp-section:hover { outline: 2px dashed #2557d6; outline-offset: -2px; }
.sp-live main > section.sp-section.sp-live-selected { outline: 3px solid #2557d6; outline-offset: -3px; }
</style>
