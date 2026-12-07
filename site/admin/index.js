import { defineAsyncComponent } from 'vue';

// Extra admin sections, picked up by the site-ext patch in
// core/client/admin/AdminRoot.vue. Components load lazily, like core's admin.
export default [
  { key: 'email-list', label: 'Email list', component: defineAsyncComponent(() => import('./EmailList.vue')) },
];
