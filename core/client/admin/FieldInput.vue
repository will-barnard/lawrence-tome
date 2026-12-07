<script setup>
import { ref } from 'vue';
import { defaults } from '../../shared/schema.js';
import MediaPicker from './MediaPicker.vue';
import RichTextInput from './RichTextInput.vue';

defineOptions({ name: 'FieldInput' });
const props = defineProps({ field: { type: Object, required: true }, name: { type: String, required: true }, modelValue: { default: undefined } });
const emit = defineEmits(['update:modelValue']);
const set = (v) => emit('update:modelValue', v);

function ensureLink() { return props.modelValue && typeof props.modelValue === 'object' ? props.modelValue : { label: '', href: '' }; }
function list() { return Array.isArray(props.modelValue) ? props.modelValue : []; }

// editor-preview patch: long lists (85 shows, 29 photos) are unworkable fully
// expanded, so items fold to a one-line summary once a list passes a few
// entries. Open state lives here and follows items when they move.
const FOLD_AFTER = 3;
const open = ref(new Set());
const folds = () => list().length > FOLD_AFTER;
const isOpen = (i) => !folds() || open.value.has(i);
function toggle(i) { const s = new Set(open.value); if (s.has(i)) s.delete(i); else s.add(i); open.value = s; }
function summary(item) {
  const parts = [];
  for (const [key, f] of Object.entries(props.field.fields || {})) {
    const v = item?.[key];
    if (!v) continue;
    if (['text', 'textarea', 'select', 'number'].includes(f.type)) parts.push(String(v));
    else if (f.type === 'link' && v.label) parts.push(v.label);
    else if (f.type === 'richtext') parts.push(String(v).replace(/<[^>]+>/g, ' ').trim());
    if (parts.length === 2) break;
  }
  return parts.join(' · ').slice(0, 90);
}
const thumb = (item) => Object.entries(props.field.fields || {}).find(([k, f]) => f.type === 'media' && item?.[k]?.src)?.[0];

function addItem() {
  const l = [...list(), defaults({ fields: props.field.fields })];
  set(l);
  const s = new Set(open.value); s.add(l.length - 1); open.value = s;
}
function removeItem(i) {
  if (!confirm('Remove this item?')) return;
  const l = [...list()]; l.splice(i, 1); set(l);
  open.value = new Set([...open.value].filter((x) => x !== i).map((x) => (x > i ? x - 1 : x)));
}
function moveItem(i, d) {
  const l = [...list()]; const j = i + d; if (j < 0 || j >= l.length) return;
  [l[i], l[j]] = [l[j], l[i]]; set(l);
  const s = new Set(open.value); const a = s.has(i); const b = s.has(j);
  s.delete(i); s.delete(j); if (a) s.add(j); if (b) s.add(i); open.value = s;
}
function setItem(i, key, v) { const l = [...list()]; l[i] = { ...l[i], [key]: v }; set(l); }
</script>

<template>
  <div class="spa-field">
    <span>{{ field.label || name }}<template v-if="field.required"> *</template></span>
    <small v-if="field.hint" class="spa-muted spa-hint">{{ field.hint }}</small>
    <input v-if="field.type === 'text'" type="text" :value="modelValue" @input="set($event.target.value)" />
    <textarea v-else-if="field.type === 'textarea'" :value="modelValue" rows="3" @input="set($event.target.value)" />
    <RichTextInput v-else-if="field.type === 'richtext'" :model-value="modelValue" @update:model-value="set" />
    <input v-else-if="field.type === 'number'" type="number" :min="field.min" :max="field.max" :step="field.max === 1 ? 0.05 : 1" :value="modelValue" @input="set($event.target.value === '' ? null : Number($event.target.value))" />
    <label v-else-if="field.type === 'boolean'" class="spa-row"><input type="checkbox" :checked="modelValue" @change="set($event.target.checked)" /> Yes</label>
    <select v-else-if="field.type === 'select'" :value="modelValue" @change="set($event.target.value)">
      <option v-if="!field.required" value="" />
      <option v-for="o in field.options" :key="o" :value="o">{{ o }}</option>
    </select>
    <div v-else-if="field.type === 'color'" class="spa-row">
      <input type="color" :value="/^#[0-9a-f]{6}$/i.test(modelValue || '') ? modelValue : '#ffffff'" @input="set($event.target.value)" />
      <input type="text" :value="modelValue" placeholder="none" style="max-width: 140px" @input="set($event.target.value)" />
    </div>
    <MediaPicker v-else-if="field.type === 'media'" :model-value="modelValue" @update:model-value="set" />
    <div v-else-if="field.type === 'link'" class="spa-row">
      <input type="text" placeholder="Label" :value="ensureLink().label" style="max-width: 220px" @input="set({ ...ensureLink(), label: $event.target.value })" />
      <input type="text" placeholder="/page or https://…" :value="ensureLink().href" class="spa-grow" @input="set({ ...ensureLink(), href: $event.target.value })" />
    </div>
    <div v-else-if="field.type === 'list'" class="spa-list">
      <div v-for="(item, i) in list()" :key="i" class="spa-list__item" :class="{ 'spa-list__item--open': isOpen(i) }">
        <div class="spa-row spa-list__head">
          <button v-if="folds()" type="button" class="spa-list__toggle" :aria-expanded="isOpen(i)" @click="toggle(i)">
            <span class="spa-list__caret">{{ isOpen(i) ? '▾' : '▸' }}</span>
            <img v-if="thumb(item)" :src="item[thumb(item)].src" alt="" class="spa-list__thumb" />
            <span class="spa-list__summary">{{ summary(item) || `Item ${i + 1}` }}</span>
          </button>
          <span v-else class="spa-muted spa-grow">#{{ i + 1 }}</span>
          <button class="spa-btn spa-btn--ghost spa-btn--sm" type="button" title="Move up" :disabled="i === 0" @click="moveItem(i, -1)">↑</button>
          <button class="spa-btn spa-btn--ghost spa-btn--sm" type="button" title="Move down" :disabled="i === list().length - 1" @click="moveItem(i, 1)">↓</button>
          <button class="spa-btn spa-btn--ghost spa-btn--sm" type="button" title="Remove" @click="removeItem(i)">✕</button>
        </div>
        <div v-if="isOpen(i)" class="spa-list__body">
          <FieldInput v-for="(sub, key) in field.fields" :key="key" :field="sub" :name="key" :model-value="item[key]" @update:model-value="setItem(i, key, $event)" />
        </div>
      </div>
      <button class="spa-btn spa-btn--ghost spa-btn--sm" type="button" :disabled="field.max && list().length >= field.max" style="justify-self: start" @click="addItem">+ Add</button>
    </div>
  </div>
</template>

<style>
.spa-hint { font-weight: 400; font-size: 12px; margin-top: -0.15rem; }
.spa-list { display: grid; gap: 0.35rem; }
.spa-list__item { border: 1px solid #e2e5eb; border-radius: 8px; background: #fafbfc; }
.spa-list__item--open { background: #fff; border-color: #cdd2db; }
.spa-list__head { padding: 0.35rem 0.5rem; gap: 0.35rem; flex-wrap: nowrap; }
.spa-list__toggle { flex: 1; min-width: 0; display: flex; align-items: center; gap: 0.5rem; background: none; border: 0; padding: 0.15rem 0; font: inherit; text-align: left; cursor: pointer; color: inherit; }
.spa-list__caret { color: #6b7385; width: 0.8em; flex: none; }
.spa-list__thumb { width: 36px; height: 28px; object-fit: cover; border-radius: 4px; flex: none; }
.spa-list__summary { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.spa-list__body { padding: 0.25rem 0.75rem 0.5rem; border-top: 1px solid #eef0f4; }
</style>
