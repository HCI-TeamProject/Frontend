// Backend calls and the signed-in token.
let token = localStorage.getItem('moa.token') || '';
export const getToken = () => token;
export function setToken(value){token=value||'';if(token)localStorage.setItem('moa.token',token);else localStorage.removeItem('moa.token')}
// Asks before a change that is hard to undo. `label` names the action on the
// confirm button ('삭제'); `danger` draws it as destructive.
export function confirmAction(message,{label,danger=false}={}){return new Promise(resolve=>window.dispatchEvent(new CustomEvent('moa-confirm',{detail:{message,label,danger,resolve}})))}
// Development only: open the app with ?slow=3000 to delay every request by that many
// milliseconds, so loading states (the skeleton screens) stay up long enough to look at.
const slow = import.meta.env.DEV && typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('slow')) || 0 : 0;
export async function api(path, {method='GET', body, binary=false}={}) {
  if (slow) await new Promise(resolve => setTimeout(resolve, slow));
  const form = body instanceof FormData;
  const response = await fetch('/api'+path, {method, headers:{...(token?{Authorization:`Bearer ${token}`} : {}),...(!form && body ? {'Content-Type':'application/json'} : {})},body:body ? (form?body:JSON.stringify(body)):undefined});
  if (!response.ok) {
    const data = await response.json().catch(()=>({message:'서버에 연결할 수 없습니다.'}));
    if (response.status===401 && !path.startsWith('/auth/')) { token='';localStorage.removeItem('moa.token');window.dispatchEvent(new Event('moa-expired')); }
    // Status, server code and field errors travel with the error so screens can react to them.
    const error = new Error([data.message,...(data.errors||[]).map(e=>`${e.field}: ${e.reason}`)].filter(Boolean).join(' · '));
    error.status = response.status; error.code = data.code; error.errors = data.errors || [];
    throw error;
  }
  if (response.status===204) return null;
  return binary ? response.blob() : response.json();
}
