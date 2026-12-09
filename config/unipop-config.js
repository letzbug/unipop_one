/*
 * UniPop ONE — central configuration (edit this file on the network drive).
 *
 *  mode: 'demo'      → fictional data in this browser only, no server (clearly labelled).
 *        'supabase'  → shared backend; requires supabaseUrl + supabasePublishableKey.
 *
 * Put ONLY the publishable ("anon") key here. Never the service_role / secret key, never a
 * database password: this file is readable by anyone who can open the network share.
 */
window.UNIPOP_CONFIG = {
  mode: 'demo',
  supabaseUrl: '',               // e.g. https://abcdefghijkl.supabase.co
  supabasePublishableKey: '',    // Project Settings → API Keys → publishable / anon key
  functions: { sync: 'trula-sync', adminUsers: 'one-admin-users' },
  session: { idleMinutes: 90 },  // automatic sign-out after inactivity
  refreshMinutes: 5,             // background check for changes made by colleagues (visible tab only)
};
