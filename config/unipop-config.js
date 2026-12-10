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
  mode: 'supabase',
  supabaseUrl: 'https://qscqfvdhuozwktlzuhmt.supabase.co',
  supabasePublishableKey: 'sb_publishable_6AopKDWm__c0xPUm13qpFQ_RFa9YVel',
  functions: { sync: 'trula-sync', adminUsers: 'one-admin-users' },
  session: { idleMinutes: 90 },  // automatic sign-out after inactivity
  refreshMinutes: 5,             // background check for changes made by colleagues (visible tab only)
};
