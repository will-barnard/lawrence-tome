<script setup>
defineProps({ content: { type: Object, required: true }, variant: { type: String, default: 'default' } });
</script>

<template>
  <div
    class="ft"
    :class="[`ft--img-${content.imageSide || 'right'}`, `ft--${content.imageShape || 'plain'}`, `ft--${content.imageWidth || 'half'}`, `ft--asp-${content.imageAspect || 'natural'}`, { 'ft--no-img': !content.image }]"
    :data-divider="content.divider && content.divider !== 'none' ? content.divider : undefined"
  >
    <div class="ft__text">
      <h2 v-if="content.heading" class="ft__heading">{{ content.heading }}</h2>
      <h2 v-if="content.subheading" class="ft__heading ft__heading--sub">{{ content.subheading }}</h2>
      <SpRichText v-if="content.body" class="ft__body" :html="content.body" />
      <div v-if="content.button && content.button.href" class="ft__button">
        <SpButtons :buttons="[{ link: content.button }]" />
      </div>
    </div>
    <div v-if="content.image" class="ft__media">
      <SpMedia class="ft__img" :value="content.image" />
    </div>
  </div>
</template>

<style scoped>
/* A five-track grid: gutter | text | image | gutter, where the outer tracks
   soak up whatever is left of the viewport. "bleed" lets the image span into
   its outer track so it touches the screen edge, as on the original. */
.ft {
  --half: calc(var(--sp-content-width) / 2 - var(--sp-gutter));
  display: grid;
  grid-template-columns: [full-start] minmax(var(--sp-gutter), 1fr) [text-start] minmax(0, var(--half)) [mid] minmax(0, var(--half)) [text-end] minmax(var(--sp-gutter), 1fr) [full-end];
  column-gap: 0;
  align-items: center;
}
.ft__text { grid-column: text-start / mid; grid-row: 1; padding-right: var(--sp-gap); }
.ft__media { grid-column: mid / text-end; grid-row: 1; }
.ft--img-left .ft__text { grid-column: mid / text-end; padding: 0 0 0 var(--sp-gap); }
.ft--img-left .ft__media { grid-column: text-start / mid; }
.ft--bleed.ft--img-right .ft__media { grid-column: mid / full-end; }
.ft--bleed.ft--img-left .ft__media { grid-column: full-start / mid; }
.ft--no-img .ft__text { grid-column: text-start / text-end; padding: 0; }
.ft--narrow .ft__media { justify-self: center; width: min(100%, 31rem); }

.ft__heading { margin: 0 0 0.5em; white-space: pre-line; line-height: 1.35; }
.ft__heading--sub { margin-top: -0.1em; }
.ft__body { font-size: 0.9em; line-height: 1.85; }
.ft__body :deep(p) { margin-bottom: 0.55em; }
.ft__button { margin-top: 1.2rem; }
.ft__img { display: block; width: 100%; height: auto; }
/* The volunteer photo's soft "arched square": wide horizontal radii, short vertical ones. */
.ft--arch .ft__img { border-radius: 42% 42% 42% 42% / 14% 14% 14% 14%; aspect-ratio: 1; object-fit: cover; }
.ft--bleed .ft__img { aspect-ratio: 2 / 1; object-fit: cover; }
/* An explicit crop wins over the shape's default (declared after it). */
.ft--asp-portrait .ft__img { aspect-ratio: 5 / 8; object-fit: cover; }
.ft--asp-square .ft__img { aspect-ratio: 1; object-fit: cover; }
.ft--asp-wide .ft__img { aspect-ratio: 2 / 1; object-fit: cover; }

@media (max-width: 767px) {
  .ft { grid-template-columns: var(--sp-gutter) 1fr var(--sp-gutter); row-gap: 2rem; }
  .ft__text, .ft--img-left .ft__text, .ft--no-img .ft__text { grid-column: 2; grid-row: 1; padding: 0; }
  .ft__media, .ft--img-left .ft__media { grid-column: 2; grid-row: 2; }
  .ft--bleed .ft__media, .ft--bleed.ft--img-left .ft__media, .ft--bleed.ft--img-right .ft__media { grid-column: 1 / -1; }
}
</style>
