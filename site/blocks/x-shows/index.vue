<script setup>
import { computed } from 'vue';

const props = defineProps({ content: { type: Object, required: true }, variant: { type: String, default: 'full' } });

// Dates are typed by hand in the admin, so accept the forms people actually
// type (11/20/26, 11/20/2026, 2026-11-20) and keep the original text when a
// date can't be read, rather than dropping the show.
function parse(raw) {
  const s = String(raw || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return { y: +m[1], mo: +m[2], d: +m[3] };
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (m) return { y: m[3].length === 2 ? 2000 + +m[3] : +m[3], mo: +m[1], d: +m[2] };
  return null;
}
const key = (p) => p.y * 10000 + p.mo * 100 + p.d;
const label = (p) => `${p.mo}/${p.d}/${String(p.y).slice(-2)}`;

// "Today" is Chicago's today, the same on the server render and in the
// browser, so a show stays upcoming through the whole night of the show.
function todayKey() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return Number(parts.replace(/-/g, ''));
}

const split = computed(() => {
  const today = todayKey();
  const upcoming = [];
  const past = [];
  for (const show of props.content.shows || []) {
    const p = parse(show.date);
    const item = { ...show, when: p ? label(p) : show.date, k: p ? key(p) : null };
    // An unreadable date stays visible under upcoming, where it gets noticed.
    if (item.k === null || item.k >= today) upcoming.push(item);
    else past.push(item);
  }
  upcoming.sort((a, b) => (a.k ?? 0) - (b.k ?? 0));
  past.sort((a, b) => b.k - a.k);
  return { upcoming, past };
});
</script>

<template>
  <div class="sh sp-container" :class="[`sh--${variant}`, `sh--img-${content.imageSide || 'right'}`, { 'sh--has-img': content.image }]">
    <div class="sh__lists">
      <!-- With nothing coming up and no fallback text, drop the heading rather
           than leave "Upcoming Shows" over an empty list. -->
      <component :is="variant === 'next' ? 'p' : 'h3'" v-if="split.upcoming.length || content.emptyText" class="sh__heading">{{ content.upcomingHeading }}</component>
      <ul v-if="split.upcoming.length" class="sh__list">
        <li v-for="(s, i) in split.upcoming" :key="`u${i}`">
          {{ s.when }} <SpLink v-if="s.url" :to="s.url">{{ s.title }}</SpLink><template v-else>{{ s.title }}</template>
        </li>
      </ul>
      <p v-else-if="content.emptyText" class="sh__empty">{{ content.emptyText }}</p>

      <template v-if="variant === 'full' && split.past.length">
        <h3 class="sh__heading sh__heading--past">{{ content.pastHeading }}</h3>
        <ul class="sh__list">
          <li v-for="(s, i) in split.past" :key="`p${i}`">
            {{ s.when }} <SpLink v-if="s.url" :to="s.url">{{ s.title }}</SpLink><template v-else>{{ s.title }}</template>
          </li>
        </ul>
      </template>
    </div>
    <SpMedia v-if="content.image" class="sh__img" :value="content.image" />
  </div>
</template>

<style scoped>
.sh { display: grid; gap: var(--sp-gap); align-items: start; }
.sh--has-img { grid-template-columns: 1fr 1fr; }
.sh--img-left .sh__img { order: -1; }
.sh--next { align-items: center; }
.sh--next .sh__lists { justify-self: center; }
.sh__heading { margin: 0 0 0.8em; }
.sh--next .sh__heading { font-size: inherit; text-align: center; }
.sh__heading--past { margin-top: 1.2em; }
.sh__list { margin: 0; padding-left: 1.2em; }
.sh__list li { margin: 0 0 0.75em; line-height: 1.6; }
.sh__list li::marker { font-size: 0.8em; }
.sh__list a { text-underline-offset: 0.2em; text-decoration-thickness: 1px; }
.sh__img { width: 100%; height: auto; }
.sh--full .sh__img { width: min(100%, 300px); justify-self: center; position: sticky; top: 2rem; }
@media (max-width: 767px) {
  .sh--has-img { grid-template-columns: 1fr; }
  .sh--img-left .sh__img { order: 0; }
  .sh--full .sh__img { position: static; }
}
</style>
