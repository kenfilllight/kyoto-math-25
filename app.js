const $=s=>document.querySelector(s),main=$('main'),modal=$('dialog')
const KEY='kyomath-25-v1'
const fresh=()=>({version:1,day:1,tasks:{},stars:[],weak:[],notes:{},seen:[],log:[],stats:range(30).map(()=>[0,0]),active:null,papers:[],proofs:[]})
let db=fresh(),storageOK=true
try{const d=JSON.parse(localStorage.getItem(KEY));if(d?.version===1)db=d}catch{storageOK=false}
let tab=0,view='main',filter=0,section=0,n=5,examN=12,minutes=120,examScope=-1,toastTimer,report
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const pad=x=>String(x).padStart(2,'0')
const ico=(i,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[i]||''}</svg>`
const btn=(a,label,cls='btn',icon='',title='')=>`<button data-a="${a}" class="${cls}" ${title?'aria-label="'+esc(title)+'" title="'+esc(title)+'"':''}>${icon?ico(icon):''}${label}</button>`
const tile=(ic,c)=>`<span class="tile ${c}">${ico(ic,24)}</span>`
const math=text=>text.split('$').map((s,i)=>i%2?katex.renderToString(s.replaceAll('@','\\'),{throwOnError:false}):esc(s)).join('')
const phase=d=>['基礎建立','核心定理','整合應用','歷年實戰','衝刺收尾'][Math.floor((d-1)/5)]
const subject=t=>t%2?'微積分':'線性代數'
const examday=d=>[16,17,18,19,24].includes(d)
const done=(d,i)=>!!db.tasks[d]?.includes(i)
const count=d=>db.tasks[d]?.length||0
const full=d=>count(d)===(examday(d)?2:4)
const total=()=>range(25).filter(i=>full(i+1)).length
const marked=t=>db.stars.includes(t)
const weak=t=>db.weak.includes(t)
const info=t=>{const [all,ok]=db.stats[t];return all?`${all} 題・答對 ${Math.round(100*ok/all)}%`:'尚未練習'}
const menus=['今日學習','讀書計畫','章節練習','模擬考','弱點本']
const mi=['house','calendar-days','book-open','timer','bookmark']
const heading=(title,sub)=>`<div class="heading"><h1>${title}</h1><p>${sub}</p></div>`
const tick=(d,i)=>btn('tick:'+d+':'+i,done(d,i)?ico('check',16):'','tick '+(done(d,i)?'checked':''),'',done(d,i)?'取消完成':'標記完成')
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2800)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(db));storageOK=true}catch{storageOK=false;toast('無法儲存到瀏覽器，請從設定匯出備份。')}}
function toggle(list,id){if(list.includes(id))list.splice(list.indexOf(id),1);else list.push(id)}
function pop(title,body){$('#inner').innerHTML=`<div class="row between"><h2>${title}</h2>${btn('close','','plain','x','關閉')}</div>${body}`;if(!modal.open)modal.showModal();modal.scrollTop=0}
function navigate(t){tab=t;view='main';section=filter=0;render(true)}
function render(top=false){
 $('nav').innerHTML=menus.map((x,i)=>btn('nav:'+i,x,i===tab?'selected':'',mi[i])).join('')
 $('#settings').innerHTML=ico('settings',22)
 const floating=db.active&&view!=='quiz'?`<div class="resume row between"><strong>${esc(db.active.name)}　${db.active.pos+1} / ${db.active.qs.length} ${db.active.end?'<span class="time"></span>':''}</strong>${btn('continue','繼續作答','btn small','play')}</div>`:''
 main.innerHTML=(!storageOK?'<p>瀏覽器限制儲存，請匯出進度備份。</p>':'')+floating+(view==='quiz'?quiz():view==='report'?summary():[home,plan,library,exam,notebook][tab]())
 if(top)window.scrollTo(0,0)
 clock()
}
const titles=['矩陣運算與函數極限','高斯消去與微分','行列式與泰勒展開','向量空間與不定積分','線性映射與廣義積分','換基底與數列迭代','特徵值與單變數最值','對角化與條件極值','冪零矩陣與切平面','內積與鏈鎖律','正交化與二重積分','正交投影與變數變換','最佳近似與積分收斂','矩陣範數與橢圓距離','雅可比法與曲面極值','2021 年度模擬考','2022 年度模擬考','2023 年度模擬考','2024 年度模擬考','2025 重點題型','代數基礎補強','特徵值與收斂補強','正交與多變數補強','最終限時模擬','考前總複習']
function home(){
 const d=db.day, is=examday(d),dd=days[d-1],daysDone=total()
 const stats=db.stats.reduce(([a,b],[x,y])=>[a+x,b+y],[0,0])
 const a=d<=15?dd[0].split('｜'):['依弱點優先抽題','依弱點優先抽題']
 const tasks=is?[['timer','green','閉卷限時模擬',dd[0]+' · 12 題',120,'daily'],['notebook-pen','gold','訂正與回讀','逐題核對詳解並記錄失分原因',60,'review']]:
 [['book-open','green','閱讀與重寫定義','查看指定頁碼與今日學習重點',45,'detail:'+d],['layout-grid','blue','線性代數',a[0],60,'daily:0'],['chart-spline','gold','微積分',a[1],60,'daily:1'],['notebook-pen','violet','閉卷回想與訂正','檢查完成標準，整理錯題與弱點',15,'review']]
 const next=range(25).map(i=>(d+i)%25+1).find(j=>!full(j))
 return `<section class="hero"><div class="copy"><div class="dayline"><span>DAY ${pad(d)} <em>/ 25</em></span>${phase(d)}</div>
 <h1>${titles[d-1]}</h1>
 <div class="meta">${ico('clock-3',17)}建議 3 小時<i></i>${ico('clipboard-list',17)}${is?'限時模擬 12':d===20||d===25?'重點練習 4':'今日練習 10'} 題</div>
 <div class="actions">${full(d)&&next?btn('day:'+next,'前往第 '+next+' 天','btn','calendar-check'):btn('daily',is?'開始模擬考':'開始練習','btn','play')}${btn('detail:'+d,'今日計畫','outline','book-open')}</div>
 </div></section>
 <div class="dashboard"><section class="card tasks"><div class="row between"><h2>今日任務</h2><span class="counter">已完成 ${count(d)} / ${tasks.length}</span></div>
 ${tasks.map(([ic,c,title,sub,min,act],i)=>`<div class="task ${done(d,i)?'done':''}">${tick(d,i)}<button class="taskbtn" data-a="${act}">${tile(ic,c)}<span class="grow"><b>${title}</b><small>${sub}</small></span><span class="mins">${min} 分鐘</span>${ico('chevron-right',18)}</button></div>`).join('')}</section>
 <aside><section class="card overview"><div class="row between"><h2>學習概況</h2>${btn('nav:1','全部計畫','link')}</div>
 <div class="metrics"><div class="donut" style="--pct:${daysDone*4}%"><div><strong>${daysDone}<em> / 25</em></strong>完成天數</div></div><div class="numbers">
 <div>累計作答<b>${stats[0]} 題</b></div><div>答對率<b>${stats[0]?Math.round(stats[1]*100/stats[0])+'%':'—'}</b></div>
 <div>標註章節<b>${db.stars.length} 章</b></div></div></div></section>
 <button class="card weakness" data-a="nav:4">${tile('bookmark','red')}<span class="grow"><b>弱點複習</b><small>${db.weak.length?db.weak.length+' 個章節待加強':'答錯或標記後，在這裡加強練習'}</small></span>${ico('chevron-right')}</button></aside></div>`
}
function plan(){
 return heading('25 天讀書計畫','已完成 '+total()+' 天。點選任一天查看指定閱讀、考古題索引與完成標準。')+
 range(5).map(i=>`<section class="card list"><h2><span class="phase">第 ${i+1} 階段</span>${phase(i*5+1)}</h2>${range(5).map(j=>{
 const d=i*5+j+1
 return `<button class="line ${db.day===d?'current':''}" data-a="detail:${d}"><strong>Day ${pad(d)}</strong><span class="grow">${days[d-1][0]}</span><small>${full(d)?'完成':db.day===d?'今天':count(d)+' / '+(examday(d)?2:4)}</small>${ico('chevron-right',18)}</button>`
 }).join('')}</section>`).join('')
}
function detail(d){
 const day=days[d-1]
 pop('Day '+pad(d)+'　'+phase(d),`<h3>${day[0]}</h3>${d<=15?pool(d).map(tip).join(''):''}${['數學Ⅰ · 線性代數','數學Ⅱ · 微積分','原計畫指定練習','完成標準'].map((s,i)=>`<h4>${s}</h4><p>${day[i+1]}</p>`).join('')}
 <p class="muted">H 原稿 · N 線代筆記 · S 線代詳解 · P 考題 · C 微積筆記 · D 微積詳解。頁碼對應原教材，站內提供同主題自編題。</p>
 <div class="actions">${d===db.day?btn('tick:'+d+':0',done(d,0)?'取消完成':examday(d)?'已完成模擬':'已完成閱讀','btn','check'):btn('day:'+d,'設為今日','btn','calendar-days')}${btn('topics:'+d,'查看章節','outline','library')}</div>`)
}
const chips=(names,act,id)=>`<div class="chips">${names.map((s,i)=>btn(act+':'+i,s,i===id?'chip on':'chip')).join('')}</div>`
function listTopics(ts){
 return ts.map(t=>`<div class="topic">
 ${btn('star:'+t,'','plain '+(marked(t)?'star':''),marked(t)?'bookmark-check':'bookmark',marked(t)?'取消章節標註':'標註章節')}
 <button data-a="chapter:${t}" class="grow"><b>${chapters[t]}</b><small>${subject(t)} · Day ${pad(1+Math.floor(t/2))} · ${info(t)}${db.proofs.includes(t)?' · 證明已掌握':''}${weak(t)?' · 待加強':''}</small>${db.notes[t]?' <small class="excerpt">'+esc(db.notes[t])+'</small>':''}</button>
 ${btn('drill:'+t,'練習','outline small')}</div>`).join('')
}
function library(){
 let ts=range(30).filter(t=>[true,t%2===0,t%2===1,marked(t),!!proofs[t]][filter])
 return heading('章節練習','點選章節名稱寫筆記或標記弱點。用書籤收藏整章，隨時回來複習。')+
 chips(['全部','線性代數','微積分','已標註 '+db.stars.length,'證明自測'],'filter',filter)+
 `<section class="card list"><div class="row between"><h2>${ts.length} 個章節</h2>${filter===4?'<small>開啟章節挑戰證明</small>':ts.length?btn('mix','混合練習','btn small','play'):''}</div>${listTopics(ts)||empty('尚未標註章節','在全部章節點選書籤即可收藏。')}</section>`
}
function note(t){return `<textarea data-note="${t}" maxlength="1800" placeholder="記下卡住的步驟、頁碼或下次要注意的地方…">${esc(db.notes[t])}</textarea>`}
function tip(t){return `<div class="keypoint"><h4>${chapters[t]}</h4>${math(tips[t])}</div>`}
function chapter(t){
 pop(chapters[t],`<p>${subject(t)} · Day ${pad(1+Math.floor(t/2))} · ${info(t)}</p>
 <div class="actions">${btn('starp:'+t,marked(t)?'已標註':'標註章節',marked(t)?'btn small':'outline small','bookmark')}${btn('weakp:'+t,weak(t)?'已列入弱點':'標記弱點',weak(t)?'btn small':'outline small','flag')}</div>
 ${tip(t)}<h4>閱讀重點</h4><p>${days[Math.floor(t/2)][1+t%2]}</p>
 <label>章節筆記${note(t)}</label><small>筆記會自動儲存</small>
 <div class="actions">${btn('drill:'+t,'本章練習','btn','play')}${proofs[t]?btn('proof:'+t,'證明自測','outline','pen-line'):''}</div>`)
}
function proof(t,reveal=false){
 const [prompt,...steps]=proofs[t]
 pop('證明自測',`<p>${math(prompt)}</p>${reveal?solution({steps})+`<div class="actions">${btn('pass:'+t,'已掌握','btn','check')}${btn('fail:'+t,'需要加強','outline','flag')}</div>`:'<p class="muted">在紙上寫出完整推導後，再核對下方詳解。證明題採自評，不列入答對率。</p>'+btn('reveal:'+t,'查看逐步詳解','btn','eye')}`)
}
const empty=(a,b)=>`<div class="empty">${ico('book-marked',34)}<h3>${a}</h3><p>${b}</p>${btn('nav:2','前往章節練習','outline')}</div>`
const opt=(v,txt,sel)=>`<option value="${v}" ${sel===v?'selected':''}>${txt}</option>`
function exam(){
 return heading('限時模擬考','依歷年主題自編計算題，與平日練習分開出題。交卷或時間到後才公開詳解。')+
 `<section class="card setup"><h2>設定考卷</h2><div class="fields">
 <label>考試範圍<select id="scope">${['全範圍混合','數學Ⅰ 線性代數','數學Ⅱ 微積分','2021 年度主題','2022 年度主題','2023 年度主題','2024 年度主題','2025 年度主題'].map((s,i)=>opt(i-1,s,examScope)).join('')}</select></label>
 <label>題數<select id="length">${[5,10,12,20].map(v=>opt(v,v+' 題',examN)).join('')}</select></label>
 <label>作答時間<select id="minutes">${[10,20,30,60,90,120].map(v=>opt(v,v+' 分鐘',minutes)).join('')}</select></label></div>
 <p>離開畫面仍會計時。題目為原創變式，歷年原卷的頁碼可在讀書計畫查閱。</p>${btn('startExam','開始考試','btn','timer')}</section>
 <section class="card list"><h2>考試紀錄</h2>${db.papers.length?db.papers.map((p,i)=>`<button class="line" data-a="paper:${i}"><span class="grow">${esc(p.name)}<small>${stamp(p.date)} · ${p.minutes} 分鐘</small></span><strong>${p.qs.filter(q=>q.ok).length} / ${p.qs.length}</strong>${ico('chevron-right')}</button>`).join(''):'<p>交卷後可在這裡回看最近 20 份考卷與詳解。</p>'}</section>`
}
function stamp(t){return new Date(t).toLocaleDateString('zh-TW',{month:'short',day:'numeric',year:'numeric'})}
const wrong=()=>db.log.filter(q=>!q.ok&&!q.fixed)
function notebook(){
 let ts=section===0?db.weak:section===2?db.stars:[]
 let logs=section===1?wrong():db.log
 return heading('弱點本','答錯的章節會自動列入。用新題加強，或回看原題訂正。確認掌握後可自行移除弱點。')+
 chips(['待加強 '+db.weak.length,'錯題 '+wrong().length,'已標註 '+db.stars.length,'作答紀錄'],'section',section)+
 `<section class="card list"><div class="row between"><h2>${['弱點章節','待訂正','標註章節','近期作答'][section]}</h2>
 ${ts.length?btn('reinforce','抽新題練習','btn small','play'):section===1&&logs.length?btn('redo','重做錯題','outline small','rotate-ccw'):''}</div>
 ${section%2===0?listTopics(ts)||empty(section?'尚未標註章節':'目前沒有待加強章節','可在章節頁自行標記，或從今日練習開始。'):
 logs.length?logs.slice(0,60).map(q=>`<button class="line" data-a="inspect:${db.log.indexOf(q)}"><span class="${q.ok?'good':'bad'}">${ico(q.ok?'circle-check':'circle-x')}</span><span class="grow">${chapters[q.t]}<small>${stamp(q.date)} · ${q.redo?'錯題重做':q.f===2?'模擬考':'練習'} · ${q.fixed?'已訂正':q.ok?'答對':'答錯'}</small></span>${ico('chevron-right')}</button>`).join('')+'<p class="muted">顯示最新 60 筆，保留最近 500 筆作答。</p>':empty('暫無紀錄','完成作答後就能查看每道題的解析。')}</section>`
}
function review(){
 const d=db.day,i=examday(d)?1:3,ts=pool(d).filter(t=>proofs[t])
 pop('閉卷回想與訂正',`<h4>今日完成標準</h4><p>${days[d-1][4]}</p>${ts.length?'<h4>證明自測</h4>'+ts.map(t=>btn('proof:'+t,chapters[t],'textline','pen-line')).join(''):''}<div class="actions">${btn('nav:4','回看弱點本','outline','bookmark')}${btn('tick:'+d+':'+i,done(d,i)?'取消完成':'已完成訂正','btn','check')}</div>`)
}
function settings(){
 pop('進度與備份',`<p>目前為第 ${db.day} 天，已完成 ${total()} 天。可在讀書計畫手動切換日期。</p>
 <h4>換裝置繼續讀書</h4><p>進度只存在此瀏覽器。請先匯出 JSON 檔案，在另一台裝置開啟本頁後匯入。匯入會取代目前紀錄。</p>
 <div class="actions">${btn('export','匯出進度','btn','download')}${btn('import','匯入進度','outline','upload')}</div>
 <h4>題目與計分</h4><p>練習與模擬考採不同題型，同類題優先使用未見過的參數組合，耗盡後才輪替舊題。指定重做錯題會保留原題。證明題採自評。</p>
 <p class="muted">依京都大學系統科學 25 天數學讀書計畫編排 · 非官方練習工具</p>`)
}
const shuffle=arr=>{const x=arr.slice();for(let i=x.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]]}return x}
const read=q=>question(q.t,q.f,q.a,q.b)
const key=q=>[q.t,q.f,q.a,q.b].join('-')
function draw(ts,num,is=false,priority=false){
 let qs=[],order=[],used=new Set(),seen=new Map(db.seen.map((v,i)=>[v,i])),first=Math.random()<.5?0:1
 const weight=t=>weak(t)?2+(db.stats[t][0]-db.stats[t][1])/(1+db.stats[t][0]):marked(t)?1:0
 while(qs.length<num){
  if(!order.length){order=shuffle(ts);if(priority)order.sort((a,b)=>weight(b)-weight(a))}
  const t=order.shift(), count=qs.filter(q=>q.t===t).length
  const choices=is?[2]:[(first+count)%2,(1+first+count)%2]
  let best,age=Infinity
  for(let f of choices){
   for(let j of shuffle(range(121))){
    let q={t,f,a:2+Math.floor(j/11),b:2+j%11}
    if(t===6&&f===2&&q.a>q.b){continue}
    if((t===0&&f===1||t===27&&f===1)&&q.a>q.b)continue
    if(used.has(read(q).prompt))continue
    let idx=seen.get(key(q))??-1
    if(idx<age){best=q;age=idx}
    if(age===-1)break
   }
   if(age===-1)break
  }
  if(!best)break
  used.add(read(best).prompt);qs.push(best)
 }
 return qs
}
function markSeen(q){
 const k=key(q)
 db.seen=db.seen.filter(x=>x!==k);db.seen.push(k)
}
function drill(ts,label,priority=false){
 pop(esc(label),`<p>${ts.length} 個章節 · 不限時，逐題批改並附詳解</p><label>練習題數<select id="qty">${[3,5,10,15].map(v=>opt(v,v+' 題',n)).join('')}</select></label><div class="actions">${btn('go','開始練習','btn','play')}</div>`)
 $('[data-a="go"]').onclick=()=>{n=+$('#qty').value;start(label,draw(ts,n,false,priority))}
}
function daily(side){
 const d=db.day,ts=pool(d),num=d===25||d===20?2:5
 const name='Day '+pad(d)+' · '
 if(examday(d)){
  pop(name+'年度模擬考',`<p>依 ${d===24?2025:d+2005} 年主題自編 12 題，限時 120 分鐘，交卷後另留 60 分鐘訂正。原卷請參閱計畫的 P 頁碼。</p>${btn('timed','確認開始','btn','timer')}`)
  return
 }
 const half=i=>{
  const slice=ts.filter(t=>t%2===i)
  if(d!==25)return draw(slice,num,false,d>=20)
  const redo=[]
  for(const {t,f,a,b} of db.log.filter(q=>!q.ok&&q.t%2===i)){
   if(!redo.some(q=>key(q)===key({t,f,a,b})))redo.push({t,f,a,b,redo:true})
   if(redo.length===2)break
  }
  return [...redo,...draw(slice,num-redo.length,false,true)]
 }
 start(name+(side===undefined?'今日練習':subject(side)),side===undefined?[...half(0),...half(1)]:half(side),0,d)
}
function start(name,qs,min=0,day=0){
 if(!qs.length)return toast('目前沒有可練習的題目')
 if(db.active){
  pop('還有一份作答未完成',`<p>${esc(db.active.name)} 尚未完成。若改開新題，已批改的練習紀錄會保留，未交卷的答案會捨棄。</p><div class="actions">${btn('continue','繼續原作答','btn')}${btn('replace','捨棄並開始新題','outline')}</div>`)
  $('[data-a="replace"]').onclick=()=>{db.active=null;start(name,qs,min,day)}
  return
 }
 modal.close()
 db.active={name,qs,pos:0,minutes:min,day,end:min?Date.now()+min*60000:0}
 showQuiz()
}
function showQuiz(){
 modal.close();view='quiz'
 const s=db.active
 markSeen(s.qs[s.pos]);save();render(true)
}
function parse(s){
 let x=String(s||'').normalize('NFKC').replace(/[−–]/g,'-').trim().replace(/\s*[/÷]\s*/g,'/')
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(\/[+-]?(?:\d+(?:\.\d*)?|\.\d+))?$/.test(x))return NaN
 let [a,b=1]=x.split('/')
 return Number(a)/Number(b)
}
function grade(q){
 const expected=parse(read(q).ans)
 q.ok=Number.isFinite(parse(q.value))&&Math.abs(parse(q.value)-expected)<=0.00005000001
 q.date=Date.now()
 db.stats[q.t][0]++;if(q.ok)db.stats[q.t][1]++
 else if(!weak(q.t))db.weak.push(q.t)
 if(q.ok&&q.redo)db.log.forEach(old=>{if(!old.ok&&key(old)===key(q))old.fixed=true})
 db.log.unshift({...q});db.log=db.log.slice(0,500)
}
function checkAnswer(skip=false){
 const s=db.active,q=s.qs[s.pos]
 if(s.end||q.ok!==undefined)return
 if(skip)q.value=''
 else if(!Number.isFinite(parse(q.value))){toast('請輸入有效數字或分數，例如 -3/4');$('#answer').focus();return}
 grade(q)
 if(s.day&&s.qs.filter(x=>x.t%2===q.t%2).every(x=>x.ok!==undefined))complete(s.day,1+q.t%2)
 save();render()
 $('.solution')?.scrollIntoView({block:'nearest'})
}
function complete(d,i){if(!done(d,i))(db.tasks[d]??=[]).push(i)}
function finish(auto=false){
 const s=db.active;if(!s)return
 modal.close()
 if(s.end){
  s.qs.forEach(q=>{markSeen(q);grade(q)})
  s.date=Date.now()
  if(s.day)complete(s.day,0)
  db.papers.unshift(s);db.papers=db.papers.slice(0,20)
 }
 report=s;db.active=null;save();view='report';render(true)
 if(auto)toast('時間到，已自動交卷')
}
function solution(r){
 return `<div class="solution"><h3>${ico('lightbulb')} 逐步詳解</h3>${r.steps.map((x,i)=>`<div class="step"><strong>${i+1}</strong><div>${math(x)}</div></div>`).join('')}</div>`
}
function feedback(q){
 const r=read(q)
 return `<div class="feedback ${q.ok?'pass':'miss'}">${ico(q.ok?'circle-check':'circle-x')}<div><b>${q.ok?'答對了':q.value?'答案有誤':'未作答'}</b>　正確答案 <strong>${r.ans}</strong><small>你的答案　${esc(q.value)||'未作答'}</small></div></div>${solution(r)}`
}
const flags=t=>`<div class="actions flags">${btn('star:'+t,marked(t)?'已標註章節':'標註章節',marked(t)?'chip on':'chip','bookmark')}${btn('weak:'+t,weak(t)?'已列入弱點':'標記弱點',weak(t)?'chip on':'chip','flag')}</div>`
function quiz(){
 const s=db.active,q=s.qs[s.pos],r=read(q),last=s.pos===s.qs.length-1,graded=q.ok!==undefined
 return `<div class="quiz"><div class="row between"><h2>${esc(s.name)}</h2>${btn('exit','稍後繼續','link','pause')}</div>
 <section class="card question"><div class="row between"><strong>第 ${s.pos+1} / ${s.qs.length} 題</strong>${s.end?'<b class="time"></b>':subject(q.t)}</div>
 <progress value="${s.pos+1}" max="${s.qs.length}"></progress>
 <div class="row between wrap"><h3>${chapters[q.t]}</h3>${flags(q.t)}</div>
 <div class="formula">${math(r.prompt)}</div>
 ${graded?feedback(q):`<label>你的答案<input id="answer" type="text" autocomplete="off" autocapitalize="off" maxlength="40" value="${esc(q.value)}" placeholder="輸入數字或分數"></label><small>可填整數、分數或小數（四捨五入至小數第 4 位）。</small>`}
 ${s.end?'':`<details class="foot"><summary>章節筆記 · 自動儲存</summary>${note(q.t)}</details>`}
 <div class="actions end">${s.end?`${s.pos?btn('prev','上一題','outline'):''}${!last?btn('next','下一題','btn'):''}${btn('submit','交卷',last?'btn':'outline','check')}`:graded?btn('next',last?'查看結果':'下一題','btn'):btn('skip','不會，查看詳解','link')+btn('check','確認答案','btn','check')}</div></section>
 ${s.end?`<section class="card pager"><h3>答題卡</h3><div>${s.qs.map((v,i)=>btn('jump:'+i,i+1,'chip '+(i===s.pos?'on':v.value?'filled':''))).join('')}</div><small>綠底為目前題目，淺綠底為已填答。</small></section>`:''}</div>`
}
function summary(){
 const ok=report.qs.filter(q=>q.ok).length,ts=[...new Set(report.qs.filter(q=>!q.ok).map(q=>q.t))]
 return `<div class="quiz">${heading(esc(report.name),'本次共 '+report.qs.length+' 題，答對 '+ok+' 題。點選題目可查看完整解法。')}
 <section class="card results"><strong>${Math.round(100*ok/report.qs.length)}%</strong><div class="actions">${ts.length?btn('again','弱點新題','btn','target'):btn('nav:2','繼續練習','btn','book-open')}${btn('nav:0','回今日學習','outline')}</div></section>
 <section class="card list"><h2>逐題檢討</h2>${report.qs.map((q,i)=>`<button class="line" data-a="result:${i}"><span class="${q.ok?'good':'bad'}">${ico(q.ok?'circle-check':'circle-x')}</span><span class="grow">${i+1}. ${chapters[q.t]}</span><b>${read(q).ans}</b>${ico('chevron-right')}</button>`).join('')}</section></div>`
}
function inspect(q,index){
 pop(chapters[q.t],`<div class="formula">${math(read(q).prompt)}</div>${feedback(q)}<div class="actions">${btn('chapter:'+q.t,'章節筆記','outline','bookmark')}${btn('drill:'+q.t,'練同章新題','btn','play')}${index!==undefined&&!q.ok?btn('fixed:'+index,q.fixed?'取消訂正':'標為已訂正','outline','check'):''}</div>`)
}
function clock(){
 const s=db.active;if(!s?.end)return
 const rem=Math.ceil((s.end-Date.now())/1000)
 if(rem<=0)return finish(true)
 document.querySelectorAll('.time').forEach(el=>el.textContent='剩餘 '+pad(Math.floor(rem/60))+':'+pad(rem%60))
}
setInterval(clock,1000)
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-a]');if(!el)return
 const [a,raw,second]=el.dataset.a.split(':'),x=raw===undefined?undefined:Number(raw),y=Number(second),s=db.active
 if(a==='go'||a==='replace'||a==='restore')return
 if(s?.end&&Date.now()>=s.end)return finish(true)
 if(a==='close'){modal.close();return}
 if(a==='nav'){modal.close();navigate(x);return}
 if(a==='settings')return settings()
 if(a==='detail')return detail(x)
 if(a==='topics'){modal.dataset.day=x;return pop('Day '+pad(x)+' · 相關章節',listTopics(pool(x)))}
 if(a==='day'){db.day=x;save();modal.close();return navigate(0)}
 if(a==='tick'){
  toggle(db.tasks[x]??=[],y);modal.close();save();render()
  if(full(x))toast('第 '+x+' 天已完成！')
  return
 }
 if(a==='review')return review()
 if(a==='chapter')return chapter(x)
 if(a==='filter'){filter=x;return render()}
 if(a==='section'){section=x;return render()}
 if(['star','starp','weak','weakp'].includes(a)){
  const star=a.startsWith('star')
  toggle(star?db.stars:db.weak,x);save();render()
  if(a.endsWith('p'))chapter(x)
  else if(modal.open)pop('相關章節',listTopics(pool(+modal.dataset.day||db.day)))
  toast(star?(marked(x)?'已標註章節':'已取消標註'):(weak(x)?'已加入弱點本':'已移除弱點'));return
 }
 if(a==='proof'||a==='reveal')return proof(x,a==='reveal')
 if(a==='pass'||a==='fail'){
  if(a==='fail'){if(!weak(x))db.weak.push(x);db.proofs=db.proofs.filter(t=>t!==x)}
  if(a==='pass'&&!db.proofs.includes(x))db.proofs.push(x)
  modal.close();save();render();toast(a==='pass'?'已記錄自測':'已加入弱點本');return
 }
 if(a==='drill')return drill([x],chapters[x])
 if(a==='mix')return drill(filter===3?db.stars:range(30).filter(t=>!filter||filter-1===t%2),'混合練習')
 if(a==='reinforce')return drill(section===2?db.stars:db.weak,section===2?'標註章節':'弱點加強',true)
 if(a==='daily')return daily(x)
 if(a==='timed')return start(titles[db.day-1],draw(pool(db.day),12,true),120,db.day)
 if(a==='startExam'){
  const ts=examScope===-1?range(30):examScope<2?range(30).filter(t=>t%2===examScope):sets[examScope-2]
  return start($('#scope').selectedOptions[0].textContent+' · 模擬考',draw(ts,examN,true),minutes)
 }
 if(a==='continue')return showQuiz()
 if(a==='exit'){view='main';return render(true)}
 if(a==='check'||a==='skip')return checkAnswer(a==='skip')
 if(['next','prev','jump','submit'].includes(a)){
  if(s.end&&s.qs[s.pos].value&&!Number.isFinite(parse(s.qs[s.pos].value)))return toast('請改填有效數字、分數，或留白。')
  if(a==='submit')return pop('確認交卷',`<p>已填答 ${s.qs.filter(q=>q.value).length} / ${s.qs.length} 題，空白題將計為未答。</p><div class="actions">${btn('close','繼續檢查','outline')}${btn('finish','確認交卷','btn','check')}</div>`)
  if(a==='next'&&s.pos===s.qs.length-1)return finish()
  s.pos=a==='jump'?x:s.pos+(a==='prev'?-1:1);return showQuiz()
 }
 if(a==='finish')return finish()
 if(a==='paper'){report=db.papers[x];view='report';return render(true)}
 if(a==='again')return drill([...new Set(report.qs.filter(q=>!q.ok).map(q=>q.t))],'錯題章節加強')
 if(a==='result')return inspect(report.qs[x])
 if(a==='inspect')return inspect(db.log[x],x)
 if(a==='fixed'){db.log[x].fixed=!db.log[x].fixed;modal.close();save();return render()}
 if(a==='redo'){
  let seen=new Set()
  const qs=wrong().filter(q=>{if(seen.has(key(q)))return false;seen.add(key(q));return true}).slice(0,10)
  return start('錯題重做',qs.map(({t,f,a,b})=>({t,f,a,b,redo:true})))
 }
 if(a==='export'){
  const file=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'})),link=document.createElement('a')
  link.download='KyotoMath-'+new Date().toISOString().slice(0,10)+'.json';link.href=file;link.click();setTimeout(()=>URL.revokeObjectURL(file),5000)
 }
 if(a==='import')$('#restore').click()
})
document.addEventListener('input',e=>{
 const el=e.target
 if(el.id==='answer'){db.active.qs[db.active.pos].value=el.value;save()}
 if(el.dataset.note!==undefined){db.notes[el.dataset.note]=el.value;save();if(modal.open&&view==='main')render()}
})
document.addEventListener('keydown',e=>{
 if(e.key!=='Enter'||e.isComposing||e.target.id!=='answer')return
 const s=db.active
 if(!s.end)checkAnswer()
 else if(s.pos<s.qs.length-1)$('[data-a="next"]').click()
})
document.addEventListener('change',e=>{
 const el=e.target
 if(el.id==='scope')examScope=+el.value
 if(el.id==='minutes')minutes=+el.value
 if(el.id==='length')examN=+el.value
})
function valid(d){
 const int=(x,m)=>Number.isInteger(x)&&x>=0&&x<m,tid=x=>int(x,30)
 const q=x=>tid(x.t)&&int(x.f,3)&&[x.a,x.b].every(y=>int(y,13)&&y>=2)&&(!x.value||typeof x.value==='string')
 const paper=p=>Array.isArray(p.qs)&&p.qs.length>0&&p.qs.length<=20&&p.qs.every(q)&&int(p.pos,p.qs.length)&&int(p.minutes,121)&&int(p.day,26)&&Number.isFinite(p.end)&&typeof p.name==='string'
 return d.version===1&&int(d.day,26)&&d.day>0&&d.stats.length===30&&d.stats.every(row=>row.length===2&&row.every(v=>int(v,1e9)))&&
 [d.proofs,d.weak,d.stars].every(l=>Array.isArray(l)&&l.every(tid))&&d.log.every(q)&&d.papers.every(paper)&&
 (!d.active||paper(d.active))&&d.seen.every(x=>typeof x==='string')&&Object.values(d.notes).every(x=>typeof x==='string')&&
 Object.values(d.tasks).every(l=>Array.isArray(l)&&l.every(v=>int(v,4)))
}
$('#restore').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 try{
  const d=JSON.parse(await file.text())
  if(!valid(d))throw Error()
  pop('匯入進度',`<p>備份位於第 ${d.day} 天，含 ${d.weak.length} 個弱點章節。匯入將取代此瀏覽器目前的進度。</p><div class="actions">${btn('close','取消','outline')}${btn('restore','確認取代','btn')}</div>`)
  $('[data-a="restore"]').onclick=()=>{db=d;save();modal.close();navigate(0);toast('已匯入進度')}
 }catch{toast('無法匯入，請選擇本程式匯出的 JSON 檔。')}
}
render()
