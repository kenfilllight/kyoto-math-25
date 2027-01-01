// Keep old progress on this origin. Transfer only via a local file the learner requests.
(() => {
  const backup = document.getElementById('backup')
  const tip = document.getElementById('tip')
  const key = 'kyomath-25-v1'
  try {
    if (!localStorage.getItem(key)) return
  } catch {
    tip.textContent = '此瀏覽器限制儲存。要取回舊進度，請使用原來的瀏覽器並允許本機儲存。'
    return
  }
  tip.textContent = '這台裝置有舊版進度。請先匯出，登入後從右上角設定匯入。匯入會取代新版目前的進度。'
  backup.hidden = false
  backup.addEventListener('click', () => {
    try {
      const data = localStorage.getItem(key)
      if (!data || JSON.parse(data)?.version !== 1) throw Error()
      const url = URL.createObjectURL(new Blob([data], {type:'application/json'}))
      const a = document.createElement('a')
      a.href = url
      a.download = 'KyotoMath-v1-' + new Date().toISOString().slice(0,10) + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 15000)
    } catch {
      tip.textContent = '未能讀取進度。請確認使用原本的瀏覽器，且允許本機儲存。'
    }
  })
})()
