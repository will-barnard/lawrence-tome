<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { api } from '../../core/client/admin/api.js';

const rows = ref([]);
const counts = ref({});
const sending = ref(null);
const filter = reactive({ status: 'subscribed', q: '' });
const error = ref('');
const notice = ref('');
const loading = ref(false);
const add = reactive({ email: '', firstName: '', lastName: '' });
const importText = ref('');
const showImport = ref(false);

const LABELS = { subscribed: 'Subscribed', pending: 'Pending', unsubscribed: 'Unsubscribed', bounced: 'Bounced', complained: 'Marked as spam' };
const total = computed(() => Object.values(counts.value).reduce((a, b) => a + b, 0));
const csvHref = computed(() => `/api/admin/site/subscribers.csv${filter.status ? `?status=${filter.status}` : ''}`);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const qs = new URLSearchParams();
    if (filter.status) qs.set('status', filter.status);
    if (filter.q) qs.set('q', filter.q);
    const data = await api.get(`/api/admin/site/subscribers?${qs}`);
    rows.value = data.rows;
    counts.value = data.counts;
    sending.value = data.sending;
  } catch (e) { error.value = e.message; } finally { loading.value = false; }
}

async function addOne() {
  error.value = ''; notice.value = '';
  try {
    const r = await api.post('/api/admin/site/subscribers', { ...add });
    notice.value = r.inserted ? `Added ${add.email}.` : `${add.email} was already on the list — they're subscribed now.`;
    Object.assign(add, { email: '', firstName: '', lastName: '' });
    await load();
  } catch (e) { error.value = e.message; }
}

async function runImport() {
  error.value = ''; notice.value = '';
  try {
    const r = await api.post('/api/admin/site/subscribers', { csv: importText.value });
    notice.value = `Imported: ${r.added} new, ${r.updated} already on the list.${r.skipped.length ? ` Skipped ${r.skipped.length}: ${r.skipped.slice(0, 5).join('; ')}${r.skipped.length > 5 ? '…' : ''}` : ''}`;
    importText.value = '';
    showImport.value = false;
    await load();
  } catch (e) { error.value = e.message; }
}

async function setStatus(row, status) {
  try { await api.patch(`/api/admin/site/subscribers/${row.id}`, { status }); await load(); } catch (e) { error.value = e.message; }
}

async function remove(row) {
  if (!window.confirm(`Delete ${row.email} completely? Use this for "delete my data" requests — to take someone off the list, unsubscribe them instead.`)) return;
  try { await api.del(`/api/admin/site/subscribers/${row.id}`); await load(); } catch (e) { error.value = e.message; }
}

onMounted(load);
</script>

<template>
  <div>
    <div class="spa-row" style="margin-bottom: 1rem">
      <h1 class="spa-grow" style="margin: 0">Email list</h1>
      <a class="spa-btn spa-btn--ghost" :href="csvHref">Download CSV</a>
    </div>
    <p v-if="error" class="spa-error">{{ error }}</p>
    <p v-if="notice" class="spa-ok">{{ notice }}</p>

    <div class="spa-card">
      <div class="spa-row">
        <button
          v-for="(label, key) in LABELS" :key="key" type="button"
          class="spa-btn spa-btn--sm" :class="{ 'spa-btn--ghost': filter.status !== key }"
          @click="filter.status = key; load()"
        >{{ label }} ({{ counts[key] || 0 }})</button>
        <button type="button" class="spa-btn spa-btn--sm" :class="{ 'spa-btn--ghost': filter.status !== '' }" @click="filter.status = ''; load()">All ({{ total }})</button>
        <span class="spa-grow" />
        <input v-model="filter.q" type="text" placeholder="Search name or email" style="max-width: 240px" @keyup.enter="load" />
      </div>
    </div>

    <div class="spa-card">
      <p v-if="loading" class="spa-muted">Loading…</p>
      <p v-else-if="!rows.length" class="spa-muted">Nobody here yet.</p>
      <table v-else>
        <thead><tr><th>Email</th><th>Name</th><th>Status</th><th>Signed up</th><th>From</th><th /></tr></thead>
        <tbody>
          <tr v-for="r in rows" :key="r.id">
            <td>{{ r.email }}</td>
            <td>{{ [r.first_name, r.last_name].filter(Boolean).join(' ') }}</td>
            <td><span class="spa-badge" :class="{ 'spa-badge--draft': r.status !== 'subscribed' }">{{ LABELS[r.status] }}</span></td>
            <td class="spa-muted" style="white-space: nowrap">{{ new Date(r.created_at).toLocaleDateString() }}</td>
            <td class="spa-muted"><code>{{ r.source }}</code></td>
            <td style="white-space: nowrap">
              <button v-if="r.status === 'subscribed'" class="spa-btn spa-btn--ghost spa-btn--sm" type="button" @click="setStatus(r, 'unsubscribed')">Unsubscribe</button>
              <button v-else-if="r.status === 'unsubscribed'" class="spa-btn spa-btn--ghost spa-btn--sm" type="button" @click="setStatus(r, 'subscribed')">Resubscribe</button>
              <button class="spa-btn spa-btn--ghost spa-btn--sm" type="button" title="Delete completely" @click="remove(r)">Delete</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="spa-card">
      <h2>Add someone</h2>
      <form class="spa-row" @submit.prevent="addOne">
        <input v-model="add.email" type="email" required placeholder="Email" style="max-width: 260px" />
        <input v-model="add.firstName" type="text" placeholder="First name" style="max-width: 160px" />
        <input v-model="add.lastName" type="text" placeholder="Last name" style="max-width: 160px" />
        <button class="spa-btn" type="submit">Add</button>
        <button class="spa-btn spa-btn--ghost" type="button" @click="showImport = !showImport">Import a list…</button>
      </form>
      <div v-if="showImport" style="margin-top: 1rem">
        <p class="spa-muted">One person per line: <code>email,first name,last name</code>. Only import people who agreed to get emails from Lawrence.</p>
        <textarea v-model="importText" rows="8" placeholder="river@example.com,Ada,Lovelace" />
        <button class="spa-btn" type="button" style="margin-top: 0.5rem" :disabled="!importText.trim()" @click="runImport">Import</button>
      </div>
    </div>

    <div class="spa-card">
      <h2>Send an email</h2>
      <p class="spa-muted">{{ sending ? sending.reason : '' }} Until one is connected, download the CSV to mail the list from another tool.</p>
      <button class="spa-btn" type="button" disabled>Write an email</button>
    </div>
  </div>
</template>
