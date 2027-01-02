// The public client has no embedded GitHub credentials. Only encrypted progress is put in Git.
window.kyotoProgressBackup = function(api){
  'use strict'
  const repo='kenfilllight/kyoto-math-progress'
  const repoID=1520600711
  const endpoint='https://api.github.com/repos/'+repo
  const file='/contents/progress.kym'
  const authKey='kyomath-github-access-v1', checkpoint='kyomath-github-checkpoint-v1'
  const newToken='https://github.com/settings/personal-access-tokens/new?target_name=kenfilllight&contents=write&expires_in=90&name=Kyoto-Math-'+Date.now()
  const states={
    off:'尚未連接 GitHub', busy:'正在同步…', ready:'已開啟自動備份', saved:'已備份至 GitHub',
    restored:'已從 GitHub 還原', pending:'有變更待備份', conflict:'兩台裝置的進度不同',
    offline:'網路未連線，進度已留在本機', retry:'暫時連不上 GitHub，稍後自動重試',
    denied:'授權無效或已到期，請重新連接',
    account:'這組權杖的帳號不符，請用 kenfilllight 建立權杖',
    access:'權杖無法查看私人備份庫，請確認只勾選 kyoto-math-progress',
    read:'已找到私人備份庫，但無法讀取內容，請檢查 Contents 權限',
    write:'可以讀取備份庫，但 GitHub 拒絕寫入，請檢查 Contents 讀寫權限',
    wrongRepo:'備份庫未通過私人權限檢查，已停止同步',
    damaged:'無法驗證雲端備份，已保留兩邊的資料', missing:'找不到原有的備份，已暫停上傳',
    failed:'未能儲存，請檢查瀏覽器空間或匯出備份', differentTab:'另一分頁已變更進度，請重新載入',
    changed:'同步期間發現新進度，正在重新比對', wait:'GitHub 暫時限制寫入，稍後重試'
  }
  let hooks, token='', state='off', busy=null, timer=0, firstChange=0, lastWrite=0, conflict=null
  let operation=0, controller, lastSync=0, started=false, unsent=false, tries=0, pendingAuth=false
  const date=t=>new Date(t).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
  const status=()=>states[state]+(lastSync&&['saved','restored'].includes(state)?' · '+date(lastSync):'')
  const blocked=()=>['wrongRepo','denied','account','access','read','write','damaged','missing','differentTab','failed'].includes(state)
  function set(next) {
    state=next
    document.querySelectorAll('[data-cloud-state]').forEach(el=>{el.textContent=status();el.classList.toggle('cloudWarn',blocked()||!!conflict)})
    const box=document.getElementById('githubPanel')
    if(box)box.innerHTML=panel()
  }
  function panel(){
    const linked=!!token, disabled=state==='busy'?' disabled':''
    const btn=(action,label,cls='outline small')=>'<button data-remote="'+action+'" class="'+cls+'" type="button"'+disabled+'>'+label+'</button>'
    const setup='<div class="backupSetup"><ol><li>用 <b>kenfilllight</b> 開啟 <a href="'+newToken+'" target="_blank" rel="noopener noreferrer">GitHub 細部權杖設定 ↗</a>。</li>'+
      '<li>在 Repository access 選 <b>Only select repositories</b>，只勾選私人庫 <b>kyoto-math-progress</b>。請勿授權公開網站 kyoto-math-25。</li>'+
      '<li>確認 Contents 為 <b>Read and write</b>，保留預設的 Metadata 讀取權限，建立後貼到下方。</li></ol>'+
      '<label for="backupSecret">這台裝置的專用權杖</label><input type="password" id="backupSecret" autocapitalize="none" spellcheck="false" autocomplete="off" maxlength="255" placeholder="github_pat_…">'+
      '<small>只傳給 GitHub API，加密保存在此瀏覽器。請勿貼入聊天或使用帳號密碼。</small>'+
      '<div class="actions">'+btn('connect','連接並同步','btn small')+'</div></div>'
    const fix=['access','read','write'].includes(state)
    const text=fix?'<a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener noreferrer">管理現有權杖 ↗</a>。選擇這台裝置的權杖，點 Edit。只授權 <b>kenfilllight/kyoto-math-progress</b>，移除公開網站 <b>kyoto-math-25</b>，將 Contents 設為 Read and write。儲存後回到此頁按「立即同步」。':
      linked?'變更後自動備份，登入時會核對最新進度。請等到顯示「已備份」再換裝置。':'每台裝置首次連接一次，就能在登入時還原學習進度。'
    return '<div class="backupHead"><b>GitHub 私人備份</b><small data-cloud-state class="'+(blocked()||conflict?'cloudWarn':'')+'" role="status">'+status()+'</small></div>'+
      (pendingAuth?'<small>尚未驗證權杖，連線成功後才會保存在此裝置。</small>':'')+
      '<p>'+text+'</p>'+
      (conflict?'<div class="cloudConflict"><b>兩份進度都已保留</b><p>本機 '+conflict.local+'<br>雲端 '+conflict.remote+'</p><p>請先匯出要保留的進度，再選擇使用哪一份。兩份不會合併。</p><div class="actions">'+btn('pull','使用雲端進度')+btn('push','使用本機進度')+'</div></div>':'')+
      (linked?'<div class="actions">'+btn('sync','立即同步','btn small')+btn('unlink','中斷連線')+'</div>':'')+
      (!linked?setup:'<details class="backupReplace"'+(['account','denied'].includes(state)?' open':'')+'><summary>更新專用權杖</summary>'+setup+'</details>')+
      '<a class="backupRepo" target="_blank" rel="noopener noreferrer" href="https://github.com/'+repo+'">查看私人備份庫 ↗</a>'
  }
  function stop(code){throw new Error(code)}
  async function request(path='',options={}){
    const ctl=new AbortController()
    controller=ctl
    const expire=setTimeout(()=>ctl.abort(),13000)
    try{
      const response=await fetch(options.identity?'https://api.github.com/user':endpoint+path,{
        method:options.body?'PUT':'GET',body:options.body?JSON.stringify(options.body):undefined,
        headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',...(options.body?{'Content-Type':'application/json'}:{})},
        credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:ctl.signal
      })
      const code=response.status
      if(code===404&&options.allowMissing)return null
      if(code===401)stop('denied')
      if(code===429||code===403&&response.headers.get('x-ratelimit-remaining')==='0')stop('wait')
      if(code===403||code===404)stop(options.body?'write':path?'read':'access')
      if(code===409||code===422)stop('changed')
      if(!response.ok)stop('retry')
      return await response.json()
    }finally{clearTimeout(expire);controller=null}
  }
  async function checkPrivate(){
    let info
    try{info=await request()}catch(err){
      if(err.message!=='access')throw err
      // Only check the account on a repository access failure. Never persist profile data.
      const me=await request('',{identity:true})
      if(me.login&&me.login.toLowerCase()!==repo.split('/')[0])stop('account')
      throw err
    }
    if(info.id!==repoID||info.full_name!==repo||info.private!==true||info.visibility!=='private'||info.archived)stop('wrongRepo')
  }
  function marker(){
    try{return JSON.parse(localStorage.getItem(checkpoint))||{}}catch{return {}}
  }
  function synced(sha,record,mode){
    lastSync=Date.now()
    localStorage.setItem(checkpoint,JSON.stringify({sha,iv:JSON.parse(record).iv,at:lastSync}))
    tries=firstChange=0;conflict=null;set(mode)
  }
  async function readRemote(){
    const fileInfo=await request(file+'?ref=main',{allowMissing:true})
    if(!fileInfo)return null
    if(fileInfo.type!=='file'||!/^([a-f0-9]{40}|[a-f0-9]{64})$/.test(fileInfo.sha)||fileInfo.size>8000000)stop('damaged')
    const data=fileInfo.encoding==='base64'?fileInfo:await request('/git/blobs/'+fileInfo.sha)
    try{
      if(data.encoding!=='base64'||data.sha!==fileInfo.sha||!data.content)stop('damaged')
      const raw=atob(data.content)
      const {iv,body}=JSON.parse(raw)
      if(typeof iv!=='string'||typeof body!=='string'||JSON.stringify({iv,body})!==raw)stop('damaged')
      const db=JSON.parse(await api.unpack(raw))
      if(!hooks.valid(db))stop('damaged')
      return {sha:fileInfo.sha,raw,db}
    }catch{stop('damaged')}
  }
  async function write(local,sha){
    // Never upload a database, token, or backup file directly. Only accept the local ciphertext envelope.
    const {iv,body}=JSON.parse(local)
    if(!iv||!body||JSON.stringify({iv,body})!==local)stop('failed')
    const payload={message:'Save encrypted study progress',branch:'main',content:btoa(local)}
    if(sha)payload.sha=sha
    const saved=await request(file,{body:payload})
    if(!saved.content?.sha)stop('retry')
    lastWrite=Date.now()
    synced(saved.content.sha,local,'saved')
  }
  function describe(d){
    const days=Object.keys(d.diary||{}).sort()
    const count=d.stats.reduce((sum,r)=>sum+r[0],0)
    return '第 '+Number(d.day)+' 天 · '+Number(count)+' 題 · '+d.weak.length+' 個弱點'+(days.length?' · '+days[days.length-1]:'')
  }
  async function reconcile(choice,op){
    const oldConflict=conflict
    const local=await api.snapshot(), base=marker()
    const check=()=>{if(op!==operation)stop('cancelled')}
    if(!navigator.onLine)stop('offline')
    await checkPrivate();check()
    const remote=await readRemote();check()
    if(pendingAuth){
      const sealed=await api.seal(token);check()
      localStorage.setItem(authKey,sealed)
      pendingAuth=false
    }
    if(await api.snapshot()!==local)stop('changed')
    const previous=local?JSON.parse(local).iv:null
    if(!remote){
      if(base.sha)stop('missing')
      if(!local){conflict=null;set('ready');return}
      await write(local);return
    }
    if(local===remote.raw){synced(remote.sha,local,'saved');return}
    const confirmed=oldConflict&&oldConflict.sha===remote.sha&&oldConflict.iv===previous
    if(!local||previous===base.iv||confirmed&&choice==='pull'){
      if(!hooks.canRestore())stop('changed')
      api.replace(local,remote.raw)
      synced(remote.sha,remote.raw,'restored')
      hooks.restore(remote.db)
      return
    }
    if(remote.sha===base.sha||confirmed&&choice==='push'){
      await write(local,remote.sha);return
    }
    const localDB=JSON.parse(await api.unpack(local))
    conflict={sha:remote.sha,iv:previous,local:describe(localDB),remote:describe(remote.db)}
    set('conflict')
  }
  function later(ms){
    clearTimeout(timer)
    timer=setTimeout(()=>sync(),ms)
  }
  function sync(choice=''){
    if(busy||!token)return busy||Promise.resolve()
    clearTimeout(timer)
    unsent=false
    const op=operation
    set('busy')
    busy=reconcile(choice,op).catch(err=>{
      if(op!==operation)return
      const code=err.name==='QuotaExceededError'?'failed':Object.hasOwn(states,err.message)?err.message:
        err.message==='stale'?'changed':navigator.onLine?'retry':'offline'
      set(code)
      if(code==='changed'||code==='retry'||code==='wait'){
        tries++
        later(code==='wait'?90000:Math.min(240000,Math.pow(2,Math.min(tries,6))*3000))
      }
    }).finally(()=>{
      busy=null
      if(unsent&&!blocked()&&!conflict)changed()
    })
    return busy
  }
  function changed(){
    if(!token||conflict||blocked())return
    unsent=true
    if(busy)return
    if(!firstChange)firstChange=Date.now()
    set(navigator.onLine?'pending':'offline')
    if(navigator.onLine)later(Math.max(0,lastWrite+20000-Date.now(),Math.min(5500,firstChange+30000-Date.now())))
  }
  async function flush(){
    if(!token||blocked()||conflict||!navigator.onLine)return
    const draining=async()=>{
      if(busy)await busy
      if(!blocked()&&!conflict&&(unsent||state==='pending'))await sync()
    }
    await Promise.race([draining(),new Promise(resolve=>setTimeout(resolve,8500))])
  }
  async function start(adapter){
    if(started)return
    started=true;hooks=adapter
    document.addEventListener('click',async e=>{
      const action=e.target.closest('[data-remote]')?.dataset.remote
      if(!action||busy||!document.getElementById('githubPanel'))return
      if(action==='connect'){
        const field=document.getElementById('backupSecret')
        const input=field.value.trim()
        if(!/^github_pat_[a-zA-Z0-9_]{30,220}$/.test(input)){
          field.setCustomValidity('請貼上只限備份庫的 GitHub 細部權杖。')
          field.reportValidity();field.oninput=()=>field.setCustomValidity('')
          return
        }
        field.value='';token=input;pendingAuth=true;operation++
        await sync()
        return
      }
      if(action==='unlink'){
        if(!confirm('只中斷這台裝置的自動備份並移除本機權杖。GitHub 備份和本機進度均會保留。'))return
        operation++;clearTimeout(timer);controller?.abort()
        token='';unsent=false;conflict=null;pendingAuth=false
        localStorage.removeItem(authKey);set('off')
        return
      }
      if(action==='sync')return sync()
      if(action==='pull'&&confirm('用雲端進度取代本機進度？請先匯出需要保留的本機備份。'))return sync('pull')
      if(action==='push'&&confirm('將目前的本機進度設為最新雲端備份？原本的版本會保留在私人庫歷史中。'))return sync('push')
    })
    window.addEventListener('online',()=>{if(token&&!blocked()&&!conflict)sync()})
    document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()})
    try{
      const sealed=localStorage.getItem(authKey)
      if(!sealed)return
      token=await api.unseal(sealed)
      await sync()
    }catch{set('denied')}
  }
  return {start,flush,changed,panel,status,warning:()=>blocked()||!!conflict}
}
