/* AssetBox backend config.
   Leave SUPABASE_URL / SUPABASE_ANON_KEY empty = local demo mode (localStorage).
   Fill both = live multi-device mode (Supabase Auth + assetbox_events table). See README.md. */
window.AB_CONFIG = {
  SUPABASE_URL: '',             // e.g. https://abcd1234.supabase.co
  SUPABASE_ANON_KEY: '',        // Project Settings > API > anon public key
  ADMIN_EMAIL: 'admin@assetbox.io',
  ADMIN_PASSWORD_SHA256: 'ba527a2abeaafdf737628ae833e46fbb6ca3964740ad0932d04937ff3ef70238' // local mode only: SHA-256 of the admin password (see README to change)
};
window.AB_DB = {
  enabled: false, client: null,
  async init() { // loads the Supabase client only when configured
    const c = window.AB_CONFIG;
    if (!c.SUPABASE_URL || !c.SUPABASE_ANON_KEY) return;
    await new Promise((ok, no) => { const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    this.client = supabase.createClient(c.SUPABASE_URL, c.SUPABASE_ANON_KEY); this.enabled = true;
  },
  async insert(e) { // anyone may insert (RLS insert policy)
    await this.client.from('assetbox_events').insert({ ts: new Date(e.ts).toISOString(), type: e.type, user_email: e.user, detail: e.detail });
  },
  async fetchAll() { // RLS: only the admin's signed-in session can read
    const { data, error } = await this.client.from('assetbox_events').select('*').order('ts', { ascending: false }).limit(5000);
    if (error) throw error;
    return data.map(r => ({ ts: Date.parse(r.ts), type: r.type, user: r.user_email, detail: r.detail || {} }));
  },
  async reset() { const { error } = await this.client.from('assetbox_events').delete().gt('id', 0); if (error) throw error; },
  async signUp(email, password) { const { data, error } = await this.client.auth.signUp({ email, password }); if (error) throw error.message; return data.session; },
  async signIn(email, password) { const { error } = await this.client.auth.signInWithPassword({ email, password }); if (error) throw error.message; },
  async signOut() { await this.client.auth.signOut(); }
};
