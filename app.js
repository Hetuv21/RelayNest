(() => {
  'use strict';
  const cfg = window.PUBLIC_SHARE_CONFIG || {};
  const $ = id => document.getElementById(id);
  const bridge = $('bridgeFrame');
  const pending = new Map();
  const readyWaiters = [];
  let bridgeTarget = null, bridgeOrigin = null, countdownTimer;
  let bridgeReady = false;
  let editToken = null, savedText = "", expiresAt = 0;
  let readyTimer;
  const clientKey = 'cth_share_client_id';
  let clientId = localStorage.getItem(clientKey);
  if (!clientId) { clientId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`; localStorage.setItem(clientKey, clientId); }

  const url = String(cfg.APPS_SCRIPT_URL || '');
  if (!url.startsWith('https://script.google.com/macros/s/') || url.includes('PASTE_')) {
    showError('createError', 'Backend URL abhi configure nahi hua. Apps Script deployment ke baad public-share-site/config.js update karo.');
  } else {
    const bridgeUrl = new URL(url);
    bridgeUrl.search = '?action=bridge';
    bridge.src = bridgeUrl.toString();
    readyTimer = setTimeout(() => { if (!bridgeReady) { $('connectionState').textContent='Service unavailable · retry by reloading'; showError('createError', 'Secure share backend connect nahi hua. Apps Script deployment aur PUBLIC_SHARE_ORIGIN check karo.'); } }, 12000);
  }

  function inTree(root,target,depth=0){if(root===target)return true;if(depth>8)return false;try{for(let i=0;i<root.frames.length;i++)if(inTree(root.frames[i],target,depth+1))return true}catch{}return false;}
  window.addEventListener('message', event => {
    // Apps Script may serve HTMLService from a nested *-script.googleusercontent.com
    // frame, so its WindowProxy can differ from the outer iframe's contentWindow.
    const trustedBridgeOrigin = event.origin === 'https://script.google.com' || /^https:\/\/(?:[a-z0-9-]+-)?script\.googleusercontent\.com$/i.test(event.origin);
    if (!trustedBridgeOrigin || (bridgeTarget ? event.source !== bridgeTarget || event.origin !== bridgeOrigin : !inTree(bridge.contentWindow,event.source))) return;
    const msg = event.data;
    if (!msg || msg.channel !== 'cth-public-share') return;
    if (msg.type === 'ready') { bridgeTarget = event.source; bridgeOrigin=event.origin; bridgeReady = true; $('connectionState').textContent='Service connected'; clearTimeout(readyTimer); hideError('createError'); readyWaiters.splice(0).forEach(resolve => resolve()); return; }
    if (msg.type !== 'response' || !pending.has(msg.id)) return;
    const request = pending.get(msg.id); pending.delete(msg.id); clearTimeout(request.timeout);
    msg.ok ? request.resolve(msg.result) : request.reject(new Error(msg.error || 'Share request failed.'));
  });

  function rpc(method, args) {
    if (!bridgeReady) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          const index = readyWaiters.indexOf(onReady);
          if (index >= 0) readyWaiters.splice(index, 1);
          reject(new Error('Backend bridge ready nahi hua. Apps Script URL, latest deployment, PUBLIC_SHARE_ORIGIN aur Bridge.html check karo.'));
        }, 15000);
        const onReady = () => { clearTimeout(timer); rpc(method, args).then(resolve, reject); };
        readyWaiters.push(onReady);
      });
    }
    const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { pending.delete(id); reject(new Error('Request time out hua. Connection check karke retry karo.')); }, 25000);
      pending.set(id, { resolve, reject, timeout });
      (bridgeTarget || bridge.contentWindow).postMessage({ channel: 'cth-public-share', type: 'request', id, method, args }, bridgeOrigin);
    });
  }

  $('shareText').addEventListener('input', () => $('charCount').textContent = `${$('shareText').value.length.toLocaleString()} / 10,000`);
  function setMode(mode) {
    const sharing = mode === 'share';
    $('shareMode').classList.toggle('active', sharing); $('shareMode').setAttribute('aria-pressed', String(sharing));
    $('receiveMode').classList.toggle('active', !sharing); $('receiveMode').setAttribute('aria-pressed', String(!sharing));
    $('createPanel').classList.toggle('hidden', !sharing || !!$('shareOtp').dataset.ready); $('resultPanel').classList.toggle('hidden', !sharing || !$('shareOtp').dataset.ready);
    $('redeemPanel').classList.toggle('hidden', sharing);
    if (!sharing) $('redeemOtp').focus();
  }
  $('shareMode').addEventListener('click', () => setMode('share'));
  $('receiveMode').addEventListener('click', () => setMode('receive'));
  $('createBtn').addEventListener('click', async () => {
    const button = $('createBtn');
    hideError('createError'); if (!$('shareText').value.trim()) {showError('createError','Enter some text first.'); $('shareText').focus(); return;} if(!navigator.onLine){showError('createError','You are offline. Reconnect and try again.');return;} button.disabled = true; button.querySelector('span').textContent = 'Creating secure share…';
    try {
      const result = await rpc('createShare', [$('shareText').value, clientId, Number($('expiryMinutes').value)]);
      const receiveUrl = new URL(location.href); receiveUrl.search = ''; receiveUrl.hash = '';
      receiveUrl.searchParams.set('receive', '1');
      $('shareUrl').value = receiveUrl.href; $('shareOtp').replaceChildren(...String(result.otp).split('').map(d=>{const e=document.createElement('span');e.textContent=d;return e})); $('shareOtp').dataset.ready = '1';
      const wantQr = false; editToken = result.editToken; savedText = $('shareText').value; expiresAt = result.expiresAt; $('editText').value = savedText; $('editText').readOnly = true; $('editActions').classList.add('hidden'); $('editShare').disabled = !editToken; $('editStatus').textContent = editToken ? 'Updates keep the same code and expiry.' : 'Update the share backend to enable editing.';
      $('qrWrap').classList.toggle('hidden', !wantQr); $('resultPanel').querySelector('.result-layout').classList.toggle('without-qr', !wantQr);
      $('createPanel').classList.add('hidden'); $('copyOtp').disabled=false; $('toggleQr').disabled=false; $('toggleQr').textContent=wantQr?'Hide QR Code':'Show QR Code'; $('resultPanel').classList.remove('hidden'); $('resultPanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (wantQr) drawQr(receiveUrl.href); startCountdown(result.expiresAt);
    } catch (error) { showError('createError', error.message); }
    finally { button.disabled = false; button.querySelector('span').textContent = 'Generate access code'; }
  });
  $('copyLink').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('shareUrl').value); $('copyLink').textContent = 'Copied!'; setTimeout(() => $('copyLink').textContent = 'Copy', 1500); }
    catch (_) { $('shareUrl').select(); document.execCommand('copy'); $('copyLink').textContent = 'Copied!'; }
  });
  $('editShare').onclick = () => { $('editText').readOnly = false; $('editActions').classList.remove('hidden'); $('editText').focus(); };
  $('cancelEdit').onclick = () => { $('editText').value = savedText; $('editText').readOnly = true; $('editActions').classList.add('hidden'); };
  $('saveEdit').onclick = async () => { const value = $('editText').value; if (!value.trim() || Date.now() >= expiresAt) { $('editStatus').textContent = 'Enter text before the share expires.'; return; } const token = editToken; $('saveEdit').disabled = true; $('cancelEdit').disabled = true; $('editText').readOnly = true; $('newShare').disabled = true; try { await rpc('updateShare', [token, value]); savedText = value; $('editActions').classList.add('hidden'); $('editStatus').textContent = 'Updated. Receiver can refresh using the same code.'; } catch(e) { $('editStatus').textContent = e.message; $('editText').readOnly = false; } finally { $('saveEdit').disabled = false; $('cancelEdit').disabled = false; $('newShare').disabled = false; } };
  $('newShare').addEventListener('click', () => { clearInterval(countdownTimer); editToken = null; $('resultPanel').classList.add('hidden'); delete $('shareOtp').dataset.ready; $('createPanel').classList.remove('hidden'); $('shareText').value = ''; $('charCount').textContent = '0 / 10,000'; $('shareText').focus(); });
  const query = new URLSearchParams(location.search);
  if (query.has('receive')) setMode('receive');
  $('redeemBtn').addEventListener('click', async () => {
    const button = $('redeemBtn'); hideError('redeemError'); $('redeemedText').classList.add('hidden'); $('revealedContent').textContent=''; if(!/^\d{8}$/.test($('redeemOtp').value)){showError('redeemError','Enter all eight digits.');return;} button.disabled = true; button.querySelector('span').textContent = 'Verifying code…';
    try {
      const result = await rpc('redeemShare', [$('redeemOtp').value, clientId]);
      $('revealedContent').textContent = result.text; $('redeemedText').classList.remove('hidden'); $('redeemBtn').querySelector('span').textContent = 'Refresh text';
    } catch (error) { showError('redeemError', error.message); button.disabled = false; }
    finally { button.disabled=false; if (!$('redeemBtn').classList.contains('hidden')) button.querySelector('span').textContent = $('redeemedText').classList.contains('hidden') ? 'Unlock text' : 'Refresh text'; }
  });
  $('redeemOtp').addEventListener('input', () => { $('redeemOtp').value = $('redeemOtp').value.replace(/\D/g, '').slice(0, 8); $('redeemedText').classList.add('hidden'); $('revealedContent').textContent=''; $('redeemBtn').querySelector('span').textContent='Unlock text'; });
  $('redeemOtp').addEventListener('keydown', event => { if (event.key === 'Enter') $('redeemBtn').click(); });

  for(const [id,source] of [['copyOtp','shareOtp'],['copyText','revealedContent']]) $(id).addEventListener('click',async()=>{try{await navigator.clipboard.writeText($(source).textContent);$(id).textContent='Copied!';setTimeout(()=>$(id).textContent=id==='copyOtp'?'Copy code':'Copy text',1500)}catch{showError(id==='copyOtp'?'createError':'redeemError','Copy unavailable. Select and copy manually.')}});
  window.addEventListener('offline',()=> $('connectionState').textContent='Offline');window.addEventListener('online',()=> $('connectionState').textContent=bridgeReady?'Service connected':'Connecting…');
  $('toggleQr').onclick=()=>{const hidden=$('qrWrap').classList.toggle('hidden');$('toggleQr').textContent=hidden?'Show QR Code':'Hide QR Code';$('resultPanel').querySelector('.result-layout').classList.toggle('without-qr',hidden);if(!hidden)drawQr($('shareUrl').value);};
  function drawQr(value) {
    const box = $('qrCode'); box.innerHTML = '<span>Loading QR code…</span>';
    if (window.QRCode) { box.innerHTML = ''; new QRCode(box, { text: value, width: 150, height: 150, correctLevel: QRCode.CorrectLevel.M }); return; }
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'; script.onload = () => { box.innerHTML = ''; new QRCode(box, { text: value, width: 150, height: 150, correctLevel: QRCode.CorrectLevel.M }); };
    script.onerror = () => { box.innerHTML = '<span>QR unavailable<br>Copy the share link</span>'; }; document.head.appendChild(script);
  }
  function startCountdown(expiresAt) {
    const total=Math.max(1,expiresAt-Date.now()); const update = () => { const left = Math.max(0, expiresAt - Date.now()); const mins = String(Math.floor(left / 60000)).padStart(2, '0'); const secs = String(Math.floor(left % 60000 / 1000)).padStart(2, '0'); $('expiryCountdown').textContent = left ? `Expires in ${mins}:${secs}` : 'Share expired'; $('expiryProgress').style.width=(100*left/total)+'%'; if (!left) {clearInterval(countdownTimer); $('editShare').disabled=true; $('editText').readOnly=true; $('editActions').classList.add('hidden'); $('copyOtp').disabled=true; $('toggleQr').disabled=true; $('qrWrap').classList.add('hidden');} };
    clearInterval(countdownTimer); countdownTimer = setInterval(update, 1000); update();
  }
  function showError(id, message) { const box = $(id); box.textContent = message; box.classList.remove('hidden'); }
  function hideError(id) { $(id).classList.add('hidden'); }
})();
