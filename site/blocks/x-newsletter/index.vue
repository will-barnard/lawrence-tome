<script setup>
import { reactive, ref } from 'vue';

const props = defineProps({ content: { type: Object, required: true }, variant: { type: String, default: 'default' } });
const form = reactive({ firstName: '', lastName: '', email: '' });
const hp = ref('');
const state = ref('idle');
const error = ref('');

// Posts to site/server/newsletter.js. The server answers the same way for a
// new address and one already on the list, so the form can't be used to
// check who's subscribed.
async function submit() {
  state.value = 'sending';
  error.value = '';
  try {
    const res = await fetch('/api/site/newsletter', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...form, _hp: hp.value, source: typeof location !== 'undefined' ? location.pathname : '' }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    state.value = 'sent';
  } catch (e) {
    error.value = e.message;
    state.value = 'idle';
  }
}
</script>

<template>
  <div class="nl sp-container">
    <h2 v-if="content.heading" class="nl__heading">{{ content.heading }}</h2>
    <SpRichText v-if="content.intro" class="nl__intro" :html="content.intro" />
    <p v-if="state === 'sent'" class="nl__done" role="status">{{ content.successMessage }}</p>
    <form v-else class="nl__form" @submit.prevent="submit">
      <div v-if="content.askName" class="nl__row">
        <label class="nl__field">
          <span class="sp-visually-hidden">{{ content.firstNameLabel }}</span>
          <input v-model="form.firstName" type="text" name="fname" autocomplete="given-name" maxlength="100" :placeholder="content.firstNameLabel" />
        </label>
        <label class="nl__field">
          <span class="sp-visually-hidden">{{ content.lastNameLabel }}</span>
          <input v-model="form.lastName" type="text" name="lname" autocomplete="family-name" maxlength="100" :placeholder="content.lastNameLabel" />
        </label>
      </div>
      <label class="nl__field nl__field--email">
        <span class="sp-visually-hidden">{{ content.emailLabel }}</span>
        <input v-model="form.email" type="email" name="email" autocomplete="email" required maxlength="254" :placeholder="content.emailLabel" />
      </label>
      <!-- Honeypot: hidden from people, irresistible to form bots. -->
      <input v-model="hp" class="nl__hp" type="text" name="company_website" tabindex="-1" autocomplete="off" aria-hidden="true" />
      <p v-if="error" class="nl__error" role="alert">{{ error }}</p>
      <button class="sp-button" type="submit" :disabled="state === 'sending'">{{ content.buttonLabel || 'Sign Up' }}</button>
    </form>
    <p v-if="content.footnote" class="nl__foot">{{ content.footnote }}</p>
  </div>
</template>

<style scoped>
.nl { text-align: center; max-width: 46rem; }
.nl__heading { margin-bottom: 0.5em; }
.nl__intro { font-size: 0.82em; }
.nl__form { display: grid; justify-items: center; gap: 1.1rem; margin-top: 2rem; }
.nl__row { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; width: min(100%, 40rem); }
.nl__field { display: block; width: 100%; }
.nl__field--email { width: min(100%, 19.5rem); }
.nl__field input {
  width: 100%;
  font: inherit;
  font-size: 0.82em;
  padding: 1.1em 1.4em;
  border: 1px solid #d8d6cc;
  background: #fff;
  color: var(--lt-green);
  border-radius: 0;
}
.nl__field input::placeholder { color: #a9a99f; }
.nl__field input:focus { outline: 2px solid var(--lt-green); outline-offset: 1px; }
.nl .sp-button { margin-top: 0.6rem; font-size: 0.82em; }
.nl__done { font-size: 1.1em; margin-top: 2rem; }
.nl__error { color: #8b1d12; margin: 0; }
.nl__foot { font-size: 0.6em; margin: 2.5rem 0 0; opacity: 0.85; }
.nl__hp { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
@media (max-width: 767px) { .nl__row { grid-template-columns: 1fr; } .nl__field--email { width: 100%; } }
</style>
