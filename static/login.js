document.getElementById('f').addEventListener('submit',async e=>{e.preventDefault();
  const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json','X-Core-Shed':'1'},body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});
  if(r.ok)location.reload();else document.getElementById('msg').textContent=(await r.json()).error});
