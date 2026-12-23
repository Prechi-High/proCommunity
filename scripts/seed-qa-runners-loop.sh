#!/usr/bin/env bash
# Sign up qa-runner-02..20 with auth rate-limit spacing. Then print confirm SQL.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${QA_TEST_PASSWORD:?Set QA_TEST_PASSWORD}"
END="${1:-20}"
for i in $(seq 2 "$END"); do
  echo "=== runner $i ==="
  node -e "
import { createClient } from '@supabase/supabase-js';
const url='https://aqdptcuwpneuyzjavjak.supabase.co';
const anon='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFxZHB0Y3V3cG5ldXl6amF2amFrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk0NjQzNjYsImV4cCI6MjEwNTA0MDM2Nn0.jbIzvkqQ7qnYhH45uvIwDI97-tjdHsPY4S-0yv9XBXg';
const pwd=process.env.QA_TEST_PASSWORD;
const n=String($i).padStart(2,'0');
const email='qa-runner-'+n+'@unmaskers.live';
const sb=createClient(url,anon);
const {error}=await sb.auth.signUp({email,password:pwd,options:{data:{full_name:'QA Runner '+n,handle:'qa_runner_'+n,country:'Nigeria',onboarding_completed:true}}});
if(error && !error.message.toLowerCase().includes('already')) throw error;
console.log(email, error?.message||'ok');
"
  sleep "${QA_SIGNUP_DELAY_SEC:-42}"
done
node scripts/seed-qa-test-users.mjs --confirm-sql-only --count="$END"