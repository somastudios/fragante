/* Fluido · lo que pasa adentro del perfume cuando lo tocas.
   Navier-Stokes en chiquito (unas 100 celdas de ancho): la velocidad se arrastra a sí misma, se le
   quita lo que se comprime y se le regresan sus remolinos. Encima viaja la «tinta», con cuatro cosas:
     R: cuánto hay del perfume que viene     G: brillo de lo que se movió
     BA: cuánto se corrieron las letras, que siempre quieren regresar a su lugar
   Si la tarjeta no puede, todo se apaga y la página usa el revuelto de ruido de siempre. */

const PRE = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 vP; out vec4 sale; uniform vec2 uC;  // uC: tamaño de una celda en uv
`
const AVANZA = PRE + `
uniform sampler2D uV,uQ; uniform float uDt,uAsp,uK; uniform vec4 uOn[3]; uniform sampler2D uOla; uniform float uVa;
// el vaivén también mueve lo de adentro: se suma lo que hacen las tres ondas más largas
vec2 vaiven(vec2 q){
  vec2 s=vec2(0.); float d=max(0.,texelFetch(uOla,ivec2(int(clamp(q.x,0.,1.)*127.),0),0).x-q.y);
  for(int i=0;i<3;i++){float k=float(i+1)*3.14159265; float e=exp(-k*d/uAsp); s+=uOn[i].x*e*vec2(-sin(k*q.x),cos(k*q.x));}
  return s*vec2(1.,1.);
}
void main(){
  vec2 v=texture(uV,vP).xy+vaiven(vP)*uVa;
  vec2 a=vP-v*uDt/vec2(uAsp,1.);
  sale=texture(uQ,a)*uK;
}`
const EMPUJA = PRE + `
uniform sampler2D uV; uniform float uAsp,uDt,uRem; uniform vec4 uS[8]; uniform vec2 uS2[8]; uniform int uN;
float rot(vec2 p){return texture(uV,p+vec2(uC.x,0.)).y-texture(uV,p-vec2(uC.x,0.)).y-texture(uV,p+vec2(0.,uC.y)).x+texture(uV,p-vec2(0.,uC.y)).x;}
void main(){
  vec2 v=texture(uV,vP).xy;
  // lo que se pierde en los remolinos chicos se les regresa
  float c=rot(vP); vec2 g=vec2(abs(rot(vP+vec2(uC.x,0.)))-abs(rot(vP-vec2(uC.x,0.))),abs(rot(vP+vec2(0.,uC.y)))-abs(rot(vP-vec2(0.,uC.y))));
  v+=uRem*uDt*c*vec2(g.y,-g.x)/(length(g)+1e-4);
  for(int i=0;i<uN;i++){vec2 d=(vP-uS[i].xy)*vec2(uAsp,1.);v+=uS[i].zw*exp(-dot(d,d)/(uS2[i].x*uS2[i].x));}
  vec2 o=smoothstep(vec2(0.),uC*2.5,vP)*smoothstep(vec2(0.),uC*2.5,1.-vP); // en la pared no hay corriente
  sale=vec4(clamp(v,-4.,4.)*o.x*o.y,0.,1.);
}`
const DIVERGE = PRE + `
uniform sampler2D uV;
void main(){ sale=vec4(.5*(texture(uV,vP+vec2(uC.x,0.)).x-texture(uV,vP-vec2(uC.x,0.)).x+texture(uV,vP+vec2(0.,uC.y)).y-texture(uV,vP-vec2(0.,uC.y)).y),0.,0.,1.); }`
const PRESION = PRE + `
uniform sampler2D uP,uD;
void main(){ sale=vec4((texture(uP,vP+vec2(uC.x,0.)).x+texture(uP,vP-vec2(uC.x,0.)).x+texture(uP,vP+vec2(0.,uC.y)).x+texture(uP,vP-vec2(0.,uC.y)).x-texture(uD,vP).x)*.25,0.,0.,1.); }`
const CORRIGE = PRE + `
uniform sampler2D uP,uV;
void main(){ vec2 g=.5*vec2(texture(uP,vP+vec2(uC.x,0.)).x-texture(uP,vP-vec2(uC.x,0.)).x,texture(uP,vP+vec2(0.,uC.y)).x-texture(uP,vP-vec2(0.,uC.y)).x);
  sale=vec4(texture(uV,vP).xy-g,0.,1.); }`
const TINTA = PRE + `
uniform sampler2D uV,uQ,uRui,uOla; uniform float uDt,uAsp,uT,uVa; uniform vec4 uOn[3]; uniform vec4 uMz; uniform vec4 uS[8]; uniform vec2 uS2[8]; uniform int uN;
void main(){
  vec2 q=vP; vec2 s=vec2(0.); float d=max(0.,texelFetch(uOla,ivec2(int(clamp(q.x,0.,1.)*127.),0),0).x-q.y);
  for(int i=0;i<3;i++){float k=float(i+1)*3.14159265;s+=uOn[i].x*exp(-k*d/uAsp)*vec2(-sin(k*q.x),cos(k*q.x));}
  vec2 vt=texture(uV,vP).xy; vec2 v=vt+s*uVa;
  vec4 c=texture(uQ,vP-v*uDt/vec2(uAsp,1.));
  // el perfume que viene entra revuelto por la orilla, y luego la corriente hace lo suyo
  vec2 p=vec2(vP.x*uAsp,vP.y);
  vec4 r1=texture(uRui,p*.55+vec2(uT*.02,-uT*.015)),r2=texture(uRui,p*1.3+r1.xy*.22-vec2(uT*.03,0.));
  float lado=uMz.y>0.?1.-vP.x:vP.x;
  float m=smoothstep(-.10,.10,uMz.x*1.7-.35-lado+(r1.x+r2.z-1.)*1.25*uMz.z);
  c.r=mix(c.r,m,1.-exp(-uDt*uMz.w));
  c.g=c.g*exp(-uDt*1.15);
  c.ba=(c.ba+vt*uDt*.62)*exp(-uDt*1.7);           // las letras se dejan llevar y regresan
  for(int i=0;i<uN;i++){vec2 e=(vP-uS[i].xy)*vec2(uAsp,1.);c.g+=uS2[i].y*exp(-dot(e,e)/(uS2[i].x*uS2[i].x));}
  sale=vec4(clamp(c.r,0.,1.),min(c.g,1.6),clamp(c.ba,-.25,.25));
}`
const LLENA = PRE + `uniform vec4 uQue; void main(){ sale=uQue; }`

export function creaFluido(k, tOla, tRui) {
  const { gl } = k
  if (!k.flota) return null
  const fijos = { uV: 8, uQ: 9, uP: 10, uD: 11, uOla: 0, uRui: 1 }
  const P = Object.fromEntries(Object.entries({ avanza: AVANZA, empuja: EMPUJA, diverge: DIVERGE, presion: PRESION, corrige: CORRIGE, tinta: TINTA, llena: LLENA }).map(([n, f]) => [n, k.programa(f, fijos)]))
  const V = k.doble(gl.RG16F, gl.RG, gl.HALF_FLOAT)
  const Pr = k.doble(gl.R16F, gl.RED, gl.HALF_FLOAT, gl.NEAREST)
  const Di = k.destino(gl.R16F, gl.RED, gl.HALF_FLOAT, gl.NEAREST)
  const T = k.doble(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT)
  const pend = [] // empujones por aplicar: { u, y, vx, vy, r, tinta }
  const onda = new Float32Array(12)
  let asp = 1
  let vivo = 0 // segundos que le quedan de movimiento
  const s1 = new Float32Array(32)
  const s2 = new Float32Array(16)

  function usa(pr, d) {
    gl.useProgram(pr.p)
    const u = pr.u
    gl.uniform4f(u.uCaja, 0, 0, 1, 1)
    if (u.uC) gl.uniform2f(u.uC, 1 / d.w, 1 / d.h)
    if (u.uAsp) gl.uniform1f(u.uAsp, asp)
    k.hacia(d)
    return u
  }
  const api = {
    sirve: true,
    get tinta() { return T.lee.t },
    get vivo() { return vivo > 0 },
    get listo() { return Object.values(P).every((p) => p.listo) },
    mide(a) {
      asp = a
      const chico = 88
      const [w, h] = a < 1 ? [chico, Math.round(chico / a)] : [Math.round(chico * a), chico]
      V.mide(w, h)
      Pr.mide(w, h)
      Di.mide(w, h)
      const f = 2.4
      T.mide(Math.round(w * f), Math.round(h * f))
      if (!V.lee.sirve || !T.lee.sirve || !Pr.lee.sirve) api.sirve = false
    },
    /** Una corriente en un punto. x va de 0 a 1, y en alturas, la velocidad en alturas por segundo. */
    empuja(u, y, vx, vy, r = 0.05, tinta = 0) {
      if (pend.length > 23) pend.shift()
      pend.push([u, y, vx, vy, r, tinta])
      vivo = 6
    },
    /** Cambia de par de perfumes: toda la tinta es del primero (0) o del segundo (1). */
    llena(m) {
      gl.disable(gl.BLEND)
      gl.colorMask(true, false, false, false)
      for (let i = 0; i < 2; i++) {
        const u = usa(P.llena, T.escribe)
        gl.uniform4f(u.uQue, m, 0, 0, 0)
        k.pinta()
        T.voltea()
      }
      gl.colorMask(true, true, true, true)
    },
    avanza(dt, t, oleaje, mez) {
      const mezcla = mez.avance > 0.002 && mez.avance < 0.998
      if (mezcla) vivo = Math.max(vivo, 2)
      if (vivo <= 0 || !api.sirve) return
      vivo -= dt
      gl.disable(gl.BLEND)
      const { vel } = oleaje
      for (let i = 0; i < 3; i++) onda[i * 4] = vel[i + 1]
      const van = pend.splice(0, 8)
      van.forEach((q, i) => {
        s1.set(q.slice(0, 4), i * 4)
        s2.set(q.slice(4), i * 2)
      })
      // la velocidad se arrastra
      let u = usa(P.avanza, V.escribe)
      k.pega(8, V.lee.t)
      k.pega(9, V.lee.t)
      gl.uniform1f(u.uDt, dt)
      gl.uniform1f(u.uK, Math.exp(-dt * 0.75))
      gl.uniform1f(u.uVa, 1)
      gl.uniform4fv(u.uOn, onda)
      k.pinta()
      V.voltea()
      // los empujones y los remolinos
      u = usa(P.empuja, V.escribe)
      k.pega(8, V.lee.t)
      gl.uniform1f(u.uDt, dt)
      gl.uniform1f(u.uRem, 9)
      gl.uniform1i(u.uN, van.length)
      gl.uniform4fv(u.uS, s1)
      gl.uniform2fv(u.uS2, s2)
      k.pinta()
      V.voltea()
      // el perfume no se comprime
      u = usa(P.diverge, Di)
      k.pega(8, V.lee.t)
      k.pinta()
      k.pega(11, Di.t)
      for (let i = 0; i < 12; i++) {
        u = usa(P.presion, Pr.escribe)
        k.pega(10, Pr.lee.t)
        k.pinta()
        Pr.voltea()
      }
      u = usa(P.corrige, V.escribe)
      k.pega(10, Pr.lee.t)
      k.pega(8, V.lee.t)
      k.pinta()
      V.voltea()
      // y se lleva la tinta
      u = usa(P.tinta, T.escribe)
      k.pega(8, V.lee.t)
      k.pega(9, T.lee.t)
      gl.uniform1f(u.uDt, dt)
      gl.uniform1f(u.uT, t)
      gl.uniform1f(u.uVa, 1)
      gl.uniform4fv(u.uOn, onda)
      const orilla = Math.min(mez.avance, 1 - mez.avance)
      gl.uniform4f(u.uMz, mez.avance, mez.dir, 4 * mez.avance * (1 - mez.avance), 2.4 + 14 * Math.max(0, 1 - orilla * 9))
      gl.uniform1i(u.uN, van.length)
      gl.uniform4fv(u.uS, s1)
      gl.uniform2fv(u.uS2, s2)
      k.pinta()
      T.voltea()
    },
  }
  return api
}
