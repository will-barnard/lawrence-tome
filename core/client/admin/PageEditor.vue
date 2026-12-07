<script setup>
// editor-preview patch: split-screen editor. Sections on the left, the real
// page on the right in an iframe that re-renders from the unsaved state on
// every keystroke (see the live-preview block in pages/PublicPage.vue).
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { api } from './api.js';
import { blocks } from '../blocks.js';
import { defaults } from '../../shared/schema.js';
import BlockForm from './BlockForm.vue';

const props = defineProps({ id: { type: String, required: true } });
const router = useRouter();

const page = ref(null);
const saved = ref({ json: '', status: 'draft', path: '/' });
const error = ref('');
const details = ref([]);
const notice = ref('');
const busy = ref(false);
const openIdx = ref(null);
const newType = ref('rich-text');
const revisions = ref([]);
const showRevisions = ref(false);
const showSettings = ref(false);
const device = ref('desktop');
const tab = ref('edit'); // narrow screens show one pane at a time
const types = computed(() => Object.entries(blocks).map(([type, b]) => ({ type, label: b.schema.label || type, source: b.source })));

// ── state + dirty tracking ──────────────────────────────────────────────
// Opening a section gives it an empty _style object (BlockForm); that alone
// isn't a change, so empty objects there don't count.
const snapshot = (p) => JSON.stringify({ title: p.title, path: p.path, seo: p.seo, blocks: p.blocks },
  (k, v) => (k === '_style' && v && typeof v === 'object' && !Object.values(v).some((x) => x !== '' && x != null) ? undefined : v));
const dirty = computed(() => Boolean(page.value) && snapshot(page.value) !== saved.value.json);
const live = computed(() => saved.value.status === 'published');

function adopt(p) {
  p.seo = p.seo || {};
  page.value = p;
  saved.value = { json: snapshot(p), status: p.status, path: p.path };
}
async function load() { adopt(await api.get(`/api/admin/pages/${props.id}`)); }

// ── preview iframe ──────────────────────────────────────────────────────
const frame = ref(null);
const pane = ref(null);
const paneSize = ref({ w: 800, h: 600 });
const previewSrc = computed(() => `${saved.value.path}?preview=1&live=1`);
// Desktop renders at a real desktop width and is scaled down to fit, so the
// site's own breakpoints show the desktop layout instead of the tablet one.
// The iframe is absolutely positioned so its (scaled-up) height can never
// feed back into the pane's size — otherwise pane grows → observer fires →
// iframe grows → pane grows, a resize loop that makes the editor flicker.
const frameStyle = computed(() => {
  const width = device.value === 'desktop' ? 1280 : 390;
  const scale = Math.min(1, paneSize.value.w / width);
  const left = Math.max(0, (paneSize.value.w - width * scale) / 2);
  return { width: `${width}px`, height: `${paneSize.value.h / scale}px`, left: `${left}px`, transform: `scale(${scale})` };
});

let sendTimer = null;
function sendPreview() {
  clearTimeout(sendTimer);
  sendTimer = setTimeout(() => {
    const win = frame.value?.contentWindow;
    if (!win || !page.value) return;
    // Reactive proxies can't be structured-cloned; send plain JSON.
    win.postMessage({ type: 'sp-preview', page: JSON.parse(JSON.stringify(page.value)) }, location.origin);
  }, 120);
}
function focusPreview(index, scroll = true) {
  frame.value?.contentWindow?.postMessage({ type: 'sp-focus', index, scroll }, location.origin);
}
function onMessage(e) {
  if (e.origin !== location.origin || e.source !== frame.value?.contentWindow) return;
  if (e.data?.type === 'sp-preview-ready') { sendPreview(); if (openIdx.value != null) setTimeout(() => focusPreview(openIdx.value), 200); }
  if (e.data?.type === 'sp-select' && e.data.index >= 0) select(e.data.index, { fromPreview: true });
}
watch(page, sendPreview, { deep: true });

// ── sections ────────────────────────────────────────────────────────────
// Plain (non-reactive) on purpose: the template's function ref writes here on
// every render, and writing into reactive state from a render re-triggers
// the render — an endless loop that makes the editor flicker.
const cards = [];
function setCard(i, el) { cards[i] = el; }
async function select(i, { fromPreview = false } = {}) {
  openIdx.value = openIdx.value === i && !fromPreview ? null : i;
  if (fromPreview) tab.value = 'edit';
  await nextTick();
  if (openIdx.value != null) {
    cards[i]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    focusPreview(i, !fromPreview);
  }
}
function add() {
  const def = blocks[newType.value];
  const at = openIdx.value != null ? openIdx.value + 1 : page.value.blocks.length;
  page.value.blocks.splice(at, 0, { type: newType.value, variant: (def.schema.variants || ['default'])[0], props: defaults(def.schema) });
  select(at);
}
function move(i, d) {
  const list = page.value.blocks;
  const j = i + d;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  if (openIdx.value === i) { openIdx.value = j; nextTick(() => focusPreview(j)); }
}
function remove(i) {
  if (!confirm('Remove this section? (Nothing changes on the site until you publish.)')) return;
  page.value.blocks.splice(i, 1);
  openIdx.value = null;
}
function label(b) {
  const def = blocks[b.type];
  return def ? def.schema.label : b.type;
}
function hint(b) {
  const p = b.props || {};
  return (p.heading || p.upcomingHeading || p.title || p.quote || (p.body || p.intro || '').replace(/<[^>]+>/g, ' ').trim() || p.text || '').slice(0, 70);
}

// ── saving ──────────────────────────────────────────────────────────────
// Publishing is the only way changes reach the site. A live page has no
// "Save draft": the CMS keeps one status per page, so saving a live page as
// a draft would take it off the site. Taking a page down is its own,
// confirmed action.
async function save(status) {
  busy.value = true; error.value = ''; details.value = []; notice.value = '';
  try {
    const out = await api.put(`/api/admin/pages/${props.id}`, { ...page.value, status });
    const keepOpen = openIdx.value;
    const pathChanged = out.path !== saved.value.path;
    adopt(out);
    openIdx.value = keepOpen;
    if (out.warnings?.length) details.value = out.warnings;
    notice.value = status === 'published' ? `Published ${new Date().toLocaleTimeString()}` : `Saved as draft ${new Date().toLocaleTimeString()}`;
    if (!pathChanged) sendPreview();
  } catch (e) {
    error.value = e.message;
    details.value = e.details || [];
  } finally { busy.value = false; }
}
function unpublish() {
  if (!confirm(`Take "${page.value.title}" off the site? Visitors will get "page not found" until you publish it again.`)) return;
  save('draft');
}
function discard() {
  if (!confirm('Throw away your unsaved changes?')) return;
  const keepOpen = openIdx.value;
  load().then(() => { openIdx.value = keepOpen; sendPreview(); });
}

// ── history ─────────────────────────────────────────────────────────────
async function loadRevisions() {
  revisions.value = await api.get(`/api/admin/pages/${props.id}/revisions`);
  showRevisions.value = !showRevisions.value;
}
// Loads an old version into the editor without saving, so it can be checked
// in the preview first. Publishing keeps it; the current version is in
// history either way.
async function useRevision(rev) {
  if (dirty.value && !confirm('Replace your unsaved changes with this older version?')) return;
  const snap = await api.get(`/api/admin/pages/${props.id}/revisions/${rev.id}`);
  page.value = { ...page.value, title: snap.title, seo: snap.seo || {}, blocks: snap.blocks || [] };
  openIdx.value = null;
  showRevisions.value = false;
  notice.value = `Showing the version from ${new Date(rev.created_at).toLocaleString()}. Publish to keep it, or discard.`;
}

// ── guards: unsaved changes, Cmd/Ctrl+S ────────────────────────────────
function onBeforeUnload(e) { if (dirty.value) { e.preventDefault(); e.returnValue = ''; } }
function onKey(e) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    if (dirty.value && !busy.value) save(saved.value.status);
  }
}
let removeGuard = null;
let ro = null;
onMounted(async () => {
  window.addEventListener('message', onMessage);
  window.addEventListener('beforeunload', onBeforeUnload);
  window.addEventListener('keydown', onKey);
  // The admin is one route (AdminRoot swaps views), so in-component route
  // guards never fire; a global guard scoped to this editor's lifetime does.
  removeGuard = router.beforeEach((to, from) => {
    if (from.path !== to.path && dirty.value && !confirm('You have unsaved changes. Leave without publishing?')) return false;
    return true;
  });
  try { await load(); } catch (e) { error.value = e.message; return; }
  await nextTick();
  ro = new ResizeObserver(([entry]) => {
    const { width: w, height: h } = entry.contentRect;
    if (Math.abs(w - paneSize.value.w) > 0.5 || Math.abs(h - paneSize.value.h) > 0.5) paneSize.value = { w, h };
  });
  if (pane.value) ro.observe(pane.value);
});
onBeforeUnmount(() => {
  window.removeEventListener('message', onMessage);
  window.removeEventListener('beforeunload', onBeforeUnload);
  window.removeEventListener('keydown', onKey);
  removeGuard?.();
  ro?.disconnect();
  clearTimeout(sendTimer);
});
</script>

<template>
  <div v-if="page" class="pe" :class="`pe--tab-${tab}`">
    <header class="pe-bar">
      <RouterLink to="/admin/pages" class="spa-muted pe-back">← Pages</RouterLink>
      <h1 class="pe-title">{{ page.title || 'Untitled page' }}</h1>
      <span class="pe-status" :class="live ? 'pe-status--live' : 'pe-status--draft'">{{ live ? 'Live' : 'Draft — not on the site' }}</span>
      <span v-if="dirty" class="pe-dirty">● Unsaved changes</span>
      <span v-else-if="notice" class="spa-ok pe-notice">{{ notice }}</span>
      <span class="spa-grow" />
      <div class="pe-tabs">
        <button type="button" :class="{ on: tab === 'edit' }" @click="tab = 'edit'">Edit</button>
        <button type="button" :class="{ on: tab === 'preview' }" @click="tab = 'preview'">Preview</button>
      </div>
      <button v-if="dirty" class="spa-btn spa-btn--ghost" type="button" :disabled="busy" @click="discard">Discard</button>
      <template v-if="live">
        <button class="spa-btn" type="button" :disabled="busy || !dirty" title="Cmd/Ctrl+S" @click="save('published')">{{ dirty ? 'Publish changes' : 'Published' }}</button>
      </template>
      <template v-else>
        <button class="spa-btn spa-btn--ghost" type="button" :disabled="busy || !dirty" title="Cmd/Ctrl+S" @click="save('draft')">Save draft</button>
        <button class="spa-btn" type="button" :disabled="busy" @click="save('published')">Publish</button>
      </template>
    </header>

    <div class="pe-body">
      <div class="pe-edit">
        <p v-if="dirty && notice" class="spa-ok" style="margin-top: 0">{{ notice }}</p>
        <p v-if="error" class="spa-error">{{ error }}</p>
        <ul v-if="details.length" class="spa-error"><li v-for="d in details" :key="d">{{ d }}</li></ul>

        <div class="spa-card pe-settings">
          <button type="button" class="pe-disclosure" @click="showSettings = !showSettings">{{ showSettings ? '▾' : '▸' }} Page settings <span class="spa-muted">— title, address, search description, history</span></button>
          <div v-if="showSettings" style="margin-top: 0.75rem">
            <label class="spa-field"><span>Title</span><input v-model="page.title" type="text" /></label>
            <label class="spa-field"><span>Address</span><input v-model="page.path" type="text" /></label>
            <label class="spa-field"><span>Search description</span><textarea v-model="page.seo.description" rows="2" /></label>
            <p class="spa-row" style="margin: 0">
              <a href="#" @click.prevent="loadRevisions">{{ showRevisions ? 'Hide history' : 'History' }}</a>
              <span class="spa-grow" />
              <a v-if="live" href="#" class="spa-muted" @click.prevent="unpublish">Take this page off the site…</a>
            </p>
            <table v-if="showRevisions" style="margin-top: 0.5rem">
              <tr v-for="r in revisions" :key="r.id">
                <td>{{ new Date(r.created_at).toLocaleString() }}</td><td class="spa-muted">{{ r.edited_by || 'import' }}</td>
                <td><button class="spa-btn spa-btn--ghost spa-btn--sm" type="button" @click="useRevision(r)">Load this version</button></td>
              </tr>
              <tr v-if="!revisions.length"><td class="spa-muted">No earlier versions yet.</td></tr>
            </table>
          </div>
        </div>

        <p class="spa-muted pe-tip">Click a section in the preview to edit it. Changes show in the preview right away and go live when you publish.</p>

        <div v-for="(b, i) in page.blocks" :key="b.id || `new-${i}`" :ref="(el) => setCard(i, el)" class="spa-card pe-section" :class="{ 'pe-section--open': openIdx === i }">
          <div class="pe-section__head">
            <button type="button" class="pe-section__title" @click="select(i)">
              <span class="pe-caret">{{ openIdx === i ? '▾' : '▸' }}</span>
              <span class="pe-section__label">{{ label(b) }}</span>
              <span v-if="hint(b)" class="spa-muted pe-section__hint">{{ hint(b) }}</span>
            </button>
            <span v-if="b.type === 'placeholder'" class="spa-badge spa-badge--draft">needs review</span>
            <button class="spa-btn spa-btn--ghost spa-btn--sm" type="button" title="Move up" :disabled="i === 0" @click="move(i, -1)">↑</button>
            <button class="spa-btn spa-btn--ghost spa-btn--sm" type="button" title="Move down" :disabled="i === page.blocks.length - 1" @click="move(i, 1)">↓</button>
            <button class="spa-btn spa-btn--ghost spa-btn--sm" type="button" title="Remove section" @click="remove(i)">✕</button>
          </div>
          <BlockForm v-if="openIdx === i" :block="b" style="margin-top: 1rem" />
        </div>

        <div class="spa-card spa-row">
          <select v-model="newType" style="max-width: 260px">
            <option v-for="t in types" :key="t.type" :value="t.type">{{ t.label }}{{ t.source === 'site' ? ' (custom)' : '' }}</option>
          </select>
          <button class="spa-btn" type="button" @click="add">{{ openIdx != null ? 'Add section below the open one' : 'Add section at the end' }}</button>
        </div>
      </div>

      <div class="pe-preview">
        <div class="pe-preview__bar">
          <div class="pe-tabs">
            <button type="button" :class="{ on: device === 'desktop' }" @click="device = 'desktop'">Desktop</button>
            <button type="button" :class="{ on: device === 'mobile' }" @click="device = 'mobile'">Phone</button>
          </div>
          <span class="spa-grow" />
          <a class="spa-muted" :href="`${saved.path}?preview=1`" target="_blank">Open saved version ↗</a>
        </div>
        <div ref="pane" class="pe-preview__pane" :class="`pe-preview__pane--${device}`">
          <iframe :key="previewSrc" ref="frame" :src="previewSrc" :style="frameStyle" title="Page preview" class="pe-frame" />
        </div>
      </div>
    </div>
  </div>
  <p v-else-if="error" class="spa-error">{{ error }}</p>
  <p v-else class="spa-muted">Loading…</p>
</template>

<style>
/* The editor takes the whole content area instead of the admin's 1100px column. */
.spa-main:has(> .pe) { max-width: none; padding: 0; }
.pe { display: flex; flex-direction: column; height: 100vh; }
.pe-bar { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; padding: 0.75rem 1.25rem; border-bottom: 1px solid #e2e5eb; background: #fff; }
.pe-back { text-decoration: none; font-size: 13px; }
.pe .pe-title { margin: 0; font-size: 1.15rem; }
.pe-status { font-size: 12px; padding: 0.15rem 0.55rem; border-radius: 999px; }
.pe-status--live { background: #e6f4ea; color: #067647; }
.pe-status--draft { background: #fff4e5; color: #8a4b00; }
.pe-dirty { font-size: 13px; color: #b54708; }
.pe-notice { font-size: 13px; }
.pe-body { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(380px, 480px) 1fr; grid-template-rows: minmax(0, 1fr); }
.pe-edit { overflow-y: auto; padding: 1rem 1.25rem 4rem; border-right: 1px solid #e2e5eb; }
.pe-tip { font-size: 13px; margin: 0 0 0.75rem; }
.pe-disclosure, .pe-section__title { background: none; border: 0; padding: 0; font: inherit; color: inherit; cursor: pointer; text-align: left; }
.pe-disclosure { font-weight: 600; }
.pe-section { padding: 0.75rem 1rem; margin-bottom: 0.5rem; }
.pe-section--open { border-color: #2557d6; box-shadow: 0 0 0 1px #2557d6; }
.pe-section__head { display: flex; align-items: center; gap: 0.35rem; }
.pe-section__title { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 0.5rem; }
.pe-caret { color: #6b7385; width: 0.8em; flex: none; }
.pe-section__label { font-weight: 600; flex: none; }
.pe-section__hint { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
.pe-preview { display: flex; flex-direction: column; min-width: 0; background: #e9ebef; }
.pe-preview__bar { display: flex; align-items: center; gap: 0.75rem; padding: 0.5rem 1rem; font-size: 13px; }
.pe-preview__pane { flex: 1; min-height: 0; overflow: hidden; position: relative; }
.pe-frame { position: absolute; top: 0; border: 0; background: #fff; transform-origin: top left; display: block; }
.pe-preview__pane--mobile .pe-frame { box-shadow: 0 0 0 1px #cdd2db; }
.pe-tabs { display: inline-flex; border: 1px solid #cdd2db; border-radius: 6px; overflow: hidden; }
.pe-tabs button { font: inherit; font-size: 13px; border: 0; background: #fff; padding: 0.3rem 0.7rem; cursor: pointer; }
.pe-tabs button.on { background: #1d2433; color: #fff; }
.pe-bar > .pe-tabs { display: none; }
@media (max-width: 1000px) {
  .pe { height: auto; min-height: 100vh; }
  .pe-bar > .pe-tabs { display: inline-flex; }
  .pe-body { grid-template-columns: 1fr; }
  .pe-edit { border-right: 0; overflow: visible; }
  .pe--tab-edit .pe-preview { display: none; }
  .pe--tab-preview .pe-edit { display: none; }
  .pe-preview__pane { height: calc(100vh - 140px); flex: none; }
}
</style>
