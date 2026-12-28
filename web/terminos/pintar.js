/* Escribe los términos o la política de privacidad. `secciones` recibe los datos de quien vende */
function pintarTexto(secciones,palabra,fecha){
  document.getElementById("fecha").textContent=`${palabra} el ${fecha}`;
  const pintar=v=>document.getElementById("texto").replaceChildren(...secciones(v).map(({t,id,p},i)=>{
    const s=document.createElement("section"),h=document.createElement("h2");
    if(id)s.id=id;
    h.textContent=`${i+1}. ${t}`;
    s.append(h,...p.map(x=>{const e=document.createElement("p");e.textContent=x;return e}));
    return s}));
  /* El texto recién se escribió: ahora sí se puede ir al punto del enlace */
  const ir=()=>{if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView()};
  pintar();ir();
  /* Los datos de quien vende vienen del panel. Si no responde, queda el resto del texto */
  fetch("/api/disponibilidad").then(r=>r.ok?r.json():{}).then(d=>{if(d.vendedor&&VENDEDOR(d.vendedor).length){const y=scrollY;pintar(d.vendedor);if(!y||location.hash)ir()}}).catch(()=>{});
}
