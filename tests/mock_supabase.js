// 테스트용 가짜 Supabase. 실제 계정·DB를 건드리지 않는다.
(function(){
  let cb = null, user = null;
  const M = window.__mock = { rows: window.__rows || {}, log: [], signupOpen: false, users: {}, emit(ev, s){ cb && cb(ev, s); } };
  const q = (tbl) => { let F = [], patch = null; const run = () => { let d = (M.rows[tbl] || []).filter(r => F.every(f => f(r))); if (patch) { d.forEach(r => Object.assign(r, patch)); M.log.push('update ' + tbl + ' ' + JSON.stringify(patch)); } return {data: JSON.parse(JSON.stringify(d)), error: null}; };
    const o = { insert(p){ M.log.push('insert ' + tbl + ' ' + (p && p.challenge_id)); return Promise.resolve({data:[p], error:null}); }, select(){return o}, order(){return o}, limit(){return o},
    eq(k, v){ F.push(r => r[k] === v); return o; }, in(k, v){ F.push(r => v.includes(r[k])); return o; }, update(p){ patch = p; return o; },
    maybeSingle(){ return Promise.resolve({data:null, error:null}); },
    upsert(p){ if (Array.isArray(p)) { const T = M.rows[tbl] = M.rows[tbl] || []; for (const x of p) { const e = T.find(r => r.url === x.url); if (e) Object.assign(e, x); else T.push({id: T.length + 1, title: '', channel: '', country: 'ETC', memo: '', ...x}); } M.log.push('upsert ' + tbl + ' ' + p.length); } return Promise.resolve({error:null}); },
    then(r, j){ return Promise.resolve(run()).then(r, j); } }; return o; };
  window.supabase = { createClient(){ return { from: q, async rpc(n){ return {data: n === 'is_admin' && !!user && user.email === 'qorwhddhks28@gmail.com', error: null}; }, functions: { async invoke(n){ M.log.push('invoke ' + n); return M.invoke || {data: {added: 0, errors: []}, error: null}; } }, auth: {
    onAuthStateChange(f){ cb = f; setTimeout(() => f('INITIAL_SESSION', user ? {user} : null), 10); },
    async signInWithPassword({email, password}){ M.log.push('signIn ' + email);
      const u = M.users[email];
      if (!u || u.password !== password) return {error:{message:'Invalid login credentials'}};
      if (!u.confirmed) return {error:{message:'Email not confirmed'}};
      user = {id:'u-' + email, email}; cb('SIGNED_IN', {user}); return {error:null}; },
    async signUp({email, password}){ M.log.push('signUp ' + email);
      if (!M.signupOpen) return {data:{}, error:{message:'Signups not allowed for this instance'}};
      // 실제 GoTrue: 이미 있는 이메일이면 에러 없이 identities가 빈 가짜 사용자를 돌려준다
      if (M.users[email]) return {data:{user:{id:'fake', email, identities:[]}, session:null}, error:null};
      M.users[email] = {password, confirmed:false}; return {data:{user:{id:'n', email}, session:null}, error:null}; },
    async resetPasswordForEmail(e){ M.log.push('reset ' + e); return {error:null}; },
    async updateUser(){ M.log.push('updateUser'); return {error:null}; },
    async signOut(){ M.log.push('signOut'); user = null; cb('SIGNED_OUT', null); }
  } }; } };
  window.__login = (email) => { user = {id:'u-' + email, email}; cb && cb('SIGNED_IN', {user}); };
})();
