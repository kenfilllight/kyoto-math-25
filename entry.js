// All credentials stay in this browser. The signed-in page is never sent to storage.
(() => {
  'use strict'
  const find = s => document.querySelector(s)
  const form = find('#signIn'), account = find('#account'), pass = find('#pass')
  const reveal = find('#reveal'), enter = find('.enter'), status = find('.message')
  const utf8 = new TextEncoder(), decode = new TextDecoder('utf-8', {fatal:true})
  const progressName = 'kyomath-private-progress-v2'
  const progressContext = utf8.encode(progressName)
  const legacyName = 'kyomath-25-v1'
  const retry = find('#retry') || document.createElement('button')
  if (!retry.isConnected) {
    // Older cached HTML may be paired with a newer login script.
    retry.type='button'
    retry.textContent='重新載入教材'
    retry.hidden=true
    status.after(retry)
  }
  let course
  let opened = false
  function message(text, error=false) {
    status.classList.toggle('error',error)
    status.textContent = text
  }
  function visible(show) {
    pass.type = show ? 'text' : 'password'
    reveal.setAttribute('aria-pressed',String(show))
    reveal.setAttribute('aria-label',show ? '隱藏密碼' : '顯示密碼')
  }
  reveal.onclick = () => visible(pass.type === 'password')
  if (!window.crypto?.subtle || !window.isSecureContext) {
    message('請用新版瀏覽器，透過 HTTPS 開啟研習室。',true)
    return
  }
  const subtle = crypto.subtle
  const from64 = value => Uint8Array.from(atob(value), c => c.charCodeAt(0))
  // Keep the encrypted bytes in memory so a blocked binary download cannot break sign-in.
  async function prepareCourse() {
    const data = find('#course')
    const bytes = from64(data.textContent.trim())
    const digest = new Uint8Array(await subtle.digest('SHA-256',bytes))
    if (bytes.length < 48 || decode.decode(bytes.subarray(0,4)) !== 'KYM2' ||
        to64(digest) !== data.dataset.sha256) throw Error('Invalid course data')
    data.remove()
    return bytes
  }
  function to64(buffer) {
    const bytes = new Uint8Array(buffer)
    let text = ''
    for(let i=0; i<bytes.length; i+=16384) text+=String.fromCharCode(...bytes.subarray(i,i+16384))
    return btoa(text)
  }
  async function openPacket(bytes, credentials) {
    const base = await subtle.importKey('raw', credentials, 'PBKDF2', false, ['deriveKey'])
    credentials.fill(0)
    const key = await subtle.deriveKey({
      name:'PBKDF2', salt:bytes.slice(4,20), iterations:600000, hash:'SHA-256'
    }, base, {name:'AES-GCM',length:256}, false, ['decrypt'])
    const payload = await subtle.decrypt({
      name:'AES-GCM', iv:bytes.slice(20,32), additionalData:bytes.slice(0,32)
    }, key, bytes.slice(32))
    return JSON.parse(decode.decode(payload))
  }
  // The progress key is independent of the content encryption key and survives course updates.
  async function localProgress(keyData) {
    const key = await subtle.importKey('raw',from64(keyData),'AES-GCM',false,['encrypt','decrypt'])
    let record, legacy, blocked = false
    try {
      record = localStorage.getItem(progressName)
      if(!record) legacy = localStorage.getItem(legacyName)
    } catch { blocked = true }
    async function unpack(serialized, context=progressContext) {
      const {iv,body}=JSON.parse(serialized)
      return decode.decode(await subtle.decrypt({
        name:'AES-GCM',iv:from64(iv),additionalData:context
      },key,from64(body)))
    }
    const credentialContext=utf8.encode('kyomath-github-access-v1')
    let initial = null
    if (record) {
      initial=await unpack(record)
      if (JSON.parse(initial)?.version !== 1) throw Error('Unsupported record')
    } else if (legacy) {
      try { if(JSON.parse(legacy)?.version===1) initial=legacy } catch {}
    }
    let pending=Promise.resolve(), dirty=false, revision=0, cloud=null
    const diskMatches=()=>!blocked && localStorage.getItem(progressName)===(record||null)
    if (!blocked && typeof window.kyotoProgressBackup==='function') {
      cloud=window.kyotoProgressBackup({
        async seal(value){
          const iv=crypto.getRandomValues(new Uint8Array(12))
          const body=await subtle.encrypt({name:'AES-GCM',iv,additionalData:credentialContext},key,utf8.encode(value))
          return JSON.stringify({iv:to64(iv),body:to64(body)})
        },
        unseal:value=>unpack(value,credentialContext),
        unpack:serialized=>unpack(serialized),
        async snapshot(){
          await pending
          if(!diskMatches())throw Error('differentTab')
          return record||null
        },
        replace(expected,next) {
          if(dirty || !diskMatches() || expected!==(record||null))throw Error('stale')
          if(record)localStorage.setItem(progressName+'.before-restore',record)
          localStorage.setItem(progressName,next)
          record=next
        }
      })
    }
    function store(value) {
      const serial=++revision, iv=crypto.getRandomValues(new Uint8Array(12))
      dirty=true
      pending=subtle.encrypt({name:'AES-GCM',iv,additionalData:progressContext},key,utf8.encode(value))
        .then(body => {
          if(serial!==revision) return
          if(!diskMatches())throw Error('differentTab')
          const next=JSON.stringify({iv:to64(iv),body:to64(body)})
          localStorage.setItem(progressName,next)
          record=next
          dirty=false
          cloud?.changed()
        })
      return pending
    }
    async function lock() {
      try { await pending } catch {
        if(!confirm('最新進度未能寫入。取消後可從設定匯出備份，仍要登出嗎？')) return
      }
      if(cloud)await cloud.flush()
      dirty=false
      document.documentElement.style.visibility='hidden'
      location.reload()
    }
    function ready(hooks) {
      find('#lockRoom').addEventListener('click',lock)
      if(legacy && initial) {
        store(initial).then(()=>notify('已帶入舊版進度，原始紀錄仍留在此瀏覽器。'),
          ()=>notify('進度無法寫入，請匯出備份。'))
      }
      if(hooks && cloud)cloud.start(hooks)
    }
    function notify(text) {
      const toast=find('#toast')
      toast.textContent=text
      toast.classList.add('show')
      setTimeout(()=>toast.classList.remove('show'),4200)
    }
    window.addEventListener('beforeunload', e=>{
      if(dirty) {e.preventDefault(); e.returnValue=''}
    })
    return {store, ready, cloud, read(){
      if(blocked) throw Error('Storage unavailable')
      const first=initial
      initial=legacy ? first : null
      return first
    }}
  }
  function script(src) {
    return new Promise((resolve,reject)=>{
      const s=document.createElement('script')
      s.src=src
      s.onload=()=>{s.remove();resolve()}
      s.onerror=()=>{s.remove();reject(Error('Script unavailable'))}
      document.head.append(s)
    })
  }
  async function show(room, progress) {
    if (!window.katex) await script('katex.min.js')
    const url=URL.createObjectURL(new Blob([room.js],{type:'text/javascript'}))
    try {
      opened=true
      window.__kyotoRoom=progress
      const style=document.createElement('style')
      style.textContent=room.css
      document.head.append(style)
      find('#entryStyle').remove()
      document.title='京大數學研習室 · 25 天讀書計畫'
      document.body.className=''
      document.body.innerHTML=room.body
      window.scrollTo(0,0)
      await script(url)
      if(!document.querySelector('main')?.firstElementChild) throw Error('Invalid app')
    } finally { URL.revokeObjectURL(url) }
  }
  window.addEventListener('pagehide',()=>{
    pass.value=''
    if(opened) document.documentElement.style.visibility='hidden'
  })
  window.addEventListener('pageshow',e=>{if(e.persisted && opened)location.reload()})
  form.addEventListener('submit', async event=>{
    event.preventDefault()
    if(enter.disabled) return
    if(!account.value.trim() || !pass.value.trim()) return message('請填寫帳號與密碼。',true)
    enter.disabled=true
    const credentials=utf8.encode(JSON.stringify([account.value.trim().toLowerCase(),pass.value.trim()]))
    pass.value=''
    visible(false)
    message('正在解鎖教材…')
    let reason='帳號或密碼不符，請確認密碼包含所有連字號。'
    try {
      const room=await openPacket(course,credentials)
      reason='無法讀取此瀏覽器的加密進度。資料已保留，請嘗試其他瀏覽器。'
      const progress=await localProgress(room.storageKey)
      reason='研習室載入失敗，請重新整理後再試。'
      await show(room,progress)
    } catch {
      if (opened) {
        document.body.replaceChildren()
        const retry=document.createElement('button')
        retry.textContent='載入失敗，點此重新登入'
        retry.onclick=()=>location.reload()
        document.body.append(retry)
      } else {
        message(reason,true)
        pass.focus()
      }
    } finally {
      credentials.fill(0)
      enter.disabled=false
    }
  })
  retry.onclick=()=>location.replace(location.pathname+'?refresh='+Date.now())
  if(!find('#course') && !location.search.includes('refresh=')){
    retry.onclick()
    return
  }
  prepareCourse().then(bytes=>{
    course=bytes
    message('')
    enter.disabled=false
  }).catch(()=>{
    message('此頁的教材資料不完整。請重新載入，已存進度會保留。',true)
    retry.hidden=false
  })
})()
