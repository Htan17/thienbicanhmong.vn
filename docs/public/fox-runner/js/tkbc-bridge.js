// Giao thức độc lập với framework. Chỉ nhận thông điệp từ cửa sổ cha cùng origin.
export function createTKBCBridge(){
  let active=false; const handlers=new Map();
  const emit=(name,payload)=>{ const fn=handlers.get(name); if(fn) fn(payload); };
  const send=(type,payload={})=>{ if(window.parent!==window) window.parent.postMessage({source:'FOX_RUNNER',type,...payload},location.origin); };
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin || event.source!==window.parent) return;
    const m=event.data||{}; if(m.source!=='TKBC') return;
    if(m.type==='SESSION_STATE'){ active=!!m.active; emit('session-state',active); }
    else if(m.type==='REVIVE_QUESTION'){ emit('question',m); }
    else if(m.type==='REVIVE_RESULT'){ emit('result',m); }
    else if(m.type==='REVIVE_UNAVAILABLE'){ active=false; emit('unavailable',m); }
  });
  send('READY');
  return { isSessionActive:()=>active, on:(name,fn)=>handlers.set(name,fn), requestRevive:()=>send('REVIVE_REQUEST'), answer:value=>send('REVIVE_ANSWER',{answer:value}) };
}
