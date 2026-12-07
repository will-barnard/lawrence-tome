<script setup>
defineProps({ content: { type: Object, required: true }, variant: { type: String, default: 'default' } });
</script>

<template>
  <div
    class="rh"
    :class="[`rh--${content.height || 'tall'}`, `rh--${content.align || 'center'}`, { 'rh--img': content.image }]"
    :data-divider="content.divider && content.divider !== 'none' ? content.divider : undefined"
  >
    <SpMedia v-if="content.image" class="rh__bg" :value="content.image" eager />
    <div v-if="content.heading || (content.buttons && content.buttons.length)" class="rh__inner sp-container">
      <h1 v-if="content.heading" class="rh__heading" :class="`rh__heading--${content.headingStyle || 'plain'}`">{{ content.heading }}</h1>
      <div :class="{ 'rh__buttons--yellow': content.buttonColor === 'yellow' }">
        <SpButtons :buttons="content.buttons" />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Full-bleed: the section's padding is zeroed in theme.css and the photo
   fills the block. The dark green behind it comes from the section's
   _style.bg, so a slow image still reads as the original's dark band. */
.rh {
  position: relative;
  display: flex;
  align-items: center;
  overflow: hidden;
  color: var(--lt-cream);
  padding: calc(var(--sp-header-height) + 2rem) 0 clamp(64px, 8vw, 150px);
}
.rh--tall { min-height: clamp(440px, 46vw, 900px); }
.rh--medium { min-height: clamp(380px, 38vw, 720px); }
.rh--short { min-height: clamp(260px, 22vw, 420px); }
.rh__bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.rh--img::before { content: ''; position: absolute; inset: 0; background: #000; opacity: var(--sp-overlay, 0); z-index: 1; }
/* The site header floats over this block in cream. On a bright photo (sky,
   daylight water) it disappears, so shade just the strip it sits in. */
.rh--img::after { content: ''; position: absolute; left: 0; right: 0; top: 0; height: calc(var(--sp-header-height) * 1.6); background: linear-gradient(rgba(20, 28, 20, 0.55), rgba(20, 28, 20, 0)); z-index: 1; pointer-events: none; }
.rh__inner { position: relative; z-index: 2; }
.rh--center .rh__inner { text-align: center; }
.rh--center :deep(.sp-buttons) { justify-content: center; }
.rh__heading { font-size: var(--sp-h1-size); font-weight: 600; line-height: 1.15; margin: 0; display: inline-block; }
.rh__heading--underline { box-shadow: inset 0 -0.07em 0 var(--lt-yellow); padding: 0 0.08em 0.02em; }
.rh__heading--boxed { background: var(--lt-cream); color: var(--lt-green); padding: 0.05em 0.15em; font-weight: 500; }
.rh__buttons--yellow :deep(.sp-button) { --sp-btn-bg: var(--lt-yellow); --sp-btn-color: #000; }
.rh :deep(.sp-buttons) { margin-top: 0.4rem; }
.rh :deep(.sp-button) { max-width: 11em; font-size: 0.9em; }
@media (max-width: 767px) {
  .rh { padding-top: calc(var(--sp-header-height) + 1rem); }
}
</style>
