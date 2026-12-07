<script setup>
defineProps({ content: { type: Object, required: true }, variant: { type: String, default: 'default' } });
</script>

<template>
  <div class="cl sp-container" :class="{ 'cl--single': content.images && content.images.length === 1 }">
    <figure v-for="(item, i) in content.images" :key="i" class="cl__item">
      <SpMedia :value="item.image" />
      <figcaption v-if="item.caption">{{ item.caption }}</figcaption>
    </figure>
  </div>
</template>

<style scoped>
.cl { display: flex; flex-direction: column; gap: 0.6rem; }
.cl__item { margin: 0; width: 50%; }
.cl__item:nth-child(even) { align-self: flex-end; }
.cl--single .cl__item { width: min(100%, 60rem); align-self: center; }
.cl__item :deep(img) { display: block; width: 100%; height: auto; }
figcaption { font-size: 0.85em; margin-top: 0.3rem; }
@media (max-width: 767px) { .cl__item { width: 100%; } }
</style>
