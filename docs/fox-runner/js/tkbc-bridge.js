// Giao thức độc lập với framework. Chỉ nhận thông điệp từ cửa sổ cha cùng origin.
export function createTKBCBridge(){
  let active=false; const handlers=new Map(); let lbUid=null, lbCb=null, lbWait=[];
  const emit=(name,payload)=>{ const fn=handlers.get(name); if(fn) fn(payload); };
  const send=(type,payload={})=>{ if(window.parent!==window) window.parent.postMessage({source:'FOX_RUNNER',type,...payload},location.origin); };
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin || event.source!==window.parent) return;
    const m=event.data||{}; if(m.source!=='TKBC') return;
    if(m.type==='SESSION_STATE'){ active=!!m.active; emit('session-state',active); }
    else if(m.type==='REVIVE_QUESTION'){ emit('question',m); }
    else if(m.type==='REVIVE_RESULT'){ emit('result',m); }
    else if(m.type==='REVIVE_UNAVAILABLE'){ active=false; emit('unavailable',m); }
    else if(m.type==='LB_INIT'){ lbUid=m.uid||null; const a=lbUid?lbAdapter():null; lbWait.splice(0).forEach(f=>f(a)); }
    else if(m.type==='LB_ROWS'){ if(lbCb) lbCb(Array.isArray(m.rows)?m.rows:[]); }
  });
  // Bảng xếp hạng: dữ liệu do TKBC (Firebase Auth/Firestore) cấp qua postMessage; game không chạm SDK.
  const lbAdapter=()=>({ getCurrentUserId:()=>lbUid, subscribeTopScores:cb=>{ lbCb=cb; send('LB_SUBSCRIBE'); return ()=>{ lbCb=null; send('LB_UNSUBSCRIBE'); }; }, submitScore:({score})=>send('LB_SUBMIT',{score}) });
  const leaderboardAdapter=ms=>new Promise(res=>{ if(lbUid) return res(lbAdapter()); lbWait.push(res); setTimeout(()=>res(null),ms); });
  send('READY');
  return { isSessionActive:()=>active, on:(name,fn)=>handlers.set(name,fn), leaderboardAdapter, syncSave:(()=>{ let t=0; return ()=>{ clearTimeout(t); t=setTimeout(()=>send('SAVE_SYNC'),2500); }; })(), cancel:()=>send('REVIVE_CANCEL'), requestRevive:()=>send('REVIVE_REQUEST'), answer:value=>send('REVIVE_ANSWER',{answer:value}) };
}
