const app = document.querySelector('#app');
const rules = ['授業中はスマートフォンを使わない', '制服の着こなしについて決まりがある', '髪の色について決まりがある', 'アルバイトには届け出が必要', '校則の見直しについて生徒が意見を出せる'];
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let round = 0, score = 0, selected = '', history = [], participants = [], waiting = false, timer;
const page = html => { app.innerHTML = `<section class="panel">${html}<p id="error" class="error" role="alert"></p></section>`; };
function home() {
  page(`<span class="eyebrow">SCHOOL RULES × DIALOGUE</span><h1>同じルール、<br><span class="accent">ちがうものさし。</span></h1><p>校則をきっかけに、自分や友だちの感じ方を知る。<br>正解を決めない、小さな対話のゲーム。</p><div class="notice"><strong>操作イメージ</strong><span>ほかの参加者は見本です。回答するまで約3秒待ちます。学校とルールも架空です。</span></div><div class="actions"><span></span><button class="primary" id="start">見本で遊んでみる →</button></div>`);
  document.querySelector('#start').onclick = begin;
}
function begin() {
  clearTimeout(timer); round++; score = 1 + Math.floor(Math.random() * 100); selected = '';
  participants = [{name:'あなた', score, rule:''}, {name:'あおい', score:1+Math.floor(Math.random()*100), rule:rules[0], done:false}, {name:'ひなた', score:1+Math.floor(Math.random()*100), rule:rules[2], done:false}];
  waiting = true; answer();
  timer = setTimeout(() => { participants[1].done = true; participants[2].done = true; waiting = false; updateBoard(); }, 3000);
}
function board() {
  const done = participants.filter(p => p.rule && (p.name === 'あなた' || p.done)).sort((a,b)=>a.score-b.score);
  const groups = [];
  for (const p of done) { let g = groups[groups.length-1]; if (!g || g.score !== p.score) groups.push(g={score:p.score, people:[]}); g.people.push(p); }
  const pending = participants.filter(p => !p.rule || (p.name !== 'あなた' && !p.done));
  return `<p class="hint">上ほど低い点数。点数は公開まで見えません。同じ点数は同じ位置です。</p><div class="axis-end"><b>1</b><span>時代に合っていないと思う</span></div><div class="results axis-answers">${groups.map((g,i)=>`<div class="result"><span class="tag">${i+1}番目</span><div>${g.people.map(p=>`<p><b>${esc(p.name)}</b>：${esc(p.rule)}</p>`).join('')}</div></div>`).join('') || '<p class="hint">まだ回答はありません。</p>'}</div><div class="axis-end"><b>100</b><span>時代に合っていると思う</span></div>${pending.length ? `<div class="results" style="margin-top:12px">${pending.map(p=>`<div class="result"><span class="avatar">…</span><b>${esc(p.name)}</b><span class="hint">回答中</span></div>`).join('')}</div>` : ''}${!waiting && participants[0].rule ? '<div class="actions"><span></span><button class="primary" id="reveal">点数を公開する →</button></div>' : ''}`;
}
function updateBoard() { const el=document.querySelector('#board'); if(!el)return; el.innerHTML=board(); const btn=document.querySelector('#reveal'); if(btn)btn.onclick=reveal; }
function answer() {
  page(`<span class="eyebrow">ROUND ${round} · 見本の3人</span><h2>それぞれの、ものさし。</h2><p>お題：<strong>このルールは時代に合っている？</strong></p><div class="card"><div class="label">あなたに配られた点数 <span class="hint">自分だけに見えます</span></div><div class="number-card"><div class="number">${score}</div><div class="scale"><span>1<br>時代に合っていない<br>と思う</span><span>100<br>時代に合っている<br>と思う</span></div></div><div id="form"><p class="label">この点数に合うルールを選んでください</p><div class="rules">${rules.map((r,i)=>`<button class="rule" data-rule="${i}"><span class="dot"></span><span>${esc(r)}<small>架空の見本</small></span></button>`).join('')}</div><div style="margin-top:18px"><label class="label" for="custom">明言されていないルール（任意入力）</label><input id="custom" type="text" maxlength="80" placeholder="自分で入力"><p class="hint">入力したルールは、回答後にほかの参加者にも見える想定です。</p></div><button style="margin-top:18px" class="primary" id="submit">このルールで回答する</button><p id="answer-error" class="error" role="alert"></p></div></div><div class="card"><span class="eyebrow">みんなの回答状況</span><h3>途中のならび</h3><div id="board">${board()}</div></div>`);
  document.querySelectorAll('[data-rule]').forEach(b => b.onclick = () => { selected=rules[+b.dataset.rule]; document.querySelector('#custom').value=''; document.querySelectorAll('[data-rule]').forEach(x=>x.classList.toggle('selected',x===b)); });
  document.querySelector('#custom').oninput = e => { selected=e.target.value.trim(); document.querySelectorAll('[data-rule]').forEach(x=>x.classList.remove('selected')); };
  document.querySelector('#submit').onclick = () => { if(!selected){document.querySelector('#answer-error').textContent='ルールを選ぶか入力してください。';return;} participants[0].rule=selected; document.querySelector('#form').innerHTML='<p>回答しました。全員の回答がそろったら点数を公開できます。</p>'; updateBoard(); };
}
function reveal() {
  if (!history.some(h=>h.round===round)) history.push({round,score,rule:participants[0].rule});
  page(`<span class="eyebrow">ROUND ${round} · ふりかえり</span><h2>点数をひらいてみよう。</h2><p>なぜそのルールを選んだのか、話してみよう。正解はありません。</p><div class="card"><p class="label">お題：このルールは時代に合っている？</p><div class="axis-end"><b>1</b><span>時代に合っていないと思う</span></div><div class="results axis-answers">${[...participants].sort((a,b)=>a.score-b.score).map(p=>`<div class="result"><span class="avatar">${p.score}</span><div><b>${esc(p.name)}</b><p>${esc(p.rule)}</p></div></div>`).join('')}</div><div class="axis-end"><b>100</b><span>時代に合っていると思う</span></div><div class="actions"><button class="secondary" id="private">自分だけの振り返り</button><button class="primary" id="again">もう一度遊ぶ →</button></div></div>`);
  document.querySelector('#private').onclick=privateView; document.querySelector('#again').onclick=begin;
}
function privateView() {
  page(`<span class="eyebrow">PRIVATE · あなただけ</span><h2>自分の選択を、振り返る。</h2><p>本人だけが見る画面のイメージです。これは診断ではなく、自分の考えに気づくための記録です。</p><div class="card"><p class="label">お題：このルールは時代に合っている？</p><div class="axis-end"><b>1</b><span>時代に合っていないと思う</span></div><div class="results axis-answers">${[...history].sort((a,b)=>a.score-b.score).map(h=>`<div class="result"><span class="avatar">${h.score}</span><div><b>ラウンド ${h.round}</b><p>${esc(h.rule)}</p></div></div>`).join('')}</div><div class="axis-end"><b>100</b><span>時代に合っていると思う</span></div><p class="hint">色分けや傾向の文章は、仕組みを検討中です。</p><div class="actions"><button class="secondary" id="back">結果に戻る</button><button class="primary" id="again">もう一度遊ぶ →</button></div></div>`);
  document.querySelector('#back').onclick=reveal; document.querySelector('#again').onclick=begin;
}
home();
