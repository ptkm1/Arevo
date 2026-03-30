const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || 'https://bmhtjxhrhedlopicvcaf.supabase.co';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJtaHRqeGhyaGVkbG9waWN2Y2FmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYwMzU1NTIsImV4cCI6MjA3MTYxMTU1Mn0.uPrzXJ6unGCqzabnEZ-EFYkPFTTahPNetGMwKQgAg2I';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

(async () => {
  const emailArg = process.env.TEST_EMAIL || process.argv[2] || '';
  const passwordArg = process.env.TEST_PASSWORD || process.argv[3] || '';
  console.log('[E2E] START');
  let email = emailArg;
  let password = passwordArg;

  let signInData = null;
  let signInErr = null;

  if (email && password) {
    console.log('[E2E] Using provided credentials');
    const res = await supabase.auth.signInWithPassword({ email, password });
    signInData = res.data;
    signInErr = res.error;
  } else {
    email = `qa.${Date.now()}@arevo.local`;
    password = 'ArevoQa123!';
    const { error: signUpErr } = await supabase.auth.signUp({ email, password });
    console.log('[E2E] signUp:', signUpErr ? signUpErr.message : 'ok');
    const res = await supabase.auth.signInWithPassword({ email, password });
    signInData = res.data;
    signInErr = res.error;
  }

  console.log('[E2E] signIn:', signInErr ? signInErr.message : 'ok');

  const user = signInData?.user;
  if (!user) {
    console.log('[E2E] No authenticated user; cannot proceed with protected operations');
    console.log('[E2E] DONE');
    process.exit(0);
  }

  const userId = user.id;

  // Create a feed post and cleanup
  const { data: postData, error: postErr } = await supabase
    .from('posts')
    .insert({ content: 'Teste automático E2E', user_id: userId })
    .select('id')
    .single();
  console.log('[E2E] postInsert:', postErr ? postErr.message : (postData ? postData.id : 'ok'));
  if (postData?.id) {
    const { error: postDelErr } = await supabase.from('posts').delete().eq('id', postData.id);
    console.log('[E2E] postDelete:', postDelErr ? postDelErr.message : 'ok');
  }

  // Fetch an arena
  const { data: arenas, error: arenaErr } = await supabase.from('arenas').select('id, nome').limit(1);
  console.log('[E2E] arenaFetch:', arenaErr ? arenaErr.message : (arenas?.length || 0));

  // Fetch a class
  const { data: aulas, error: classErr } = await supabase
    .from('aulas')
    .select('id, data, horario, arena_id')
    .eq('ativo', true)
    .order('data', { ascending: true })
    .limit(1);
  console.log('[E2E] classFetch:', classErr ? classErr.message : (aulas?.length || 0));

  if (aulas && aulas[0]) {
    const aula = aulas[0];
    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('nome, telefone')
      .eq('user_id', userId)
      .single();
    if (profileErr) {
      console.log('[E2E] profileFetch:', profileErr.message);
    }
    const { error: enrollErr } = await supabase
      .from('inscricoes_aulas')
      .insert({
        aula_id: aula.id,
        data_aula: aula.data,
        user_id: userId,
        nome_aluno: profile?.nome || user.email || 'Aluno',
        telefone_aluno: profile?.telefone || '',
      });
    console.log('[E2E] classEnroll:', enrollErr ? enrollErr.message : 'ok');

    const { data: insc, error: verifyErr } = await supabase
      .from('inscricoes_aulas')
      .select('id, aula_id, data_aula')
      .eq('user_id', userId)
      .eq('aula_id', aula.id)
      .order('created_at', { ascending: false })
      .limit(1);
    console.log('[E2E] classVerify:', verifyErr ? verifyErr.message : (insc && insc[0] ? insc[0].id : 'none'));

    if (insc && insc[0]) {
      const { error: cancelErr } = await supabase.from('inscricoes_aulas').delete().eq('id', insc[0].id);
      console.log('[E2E] classCancel:', cancelErr ? cancelErr.message : 'ok');
    }
  }

  console.log('[E2E] DONE');
})();
