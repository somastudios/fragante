/* Sombras · los programas que pintan. El orden de cada cuadro:
     FONDO     a media resolución: el perfume y el aire, sin nada fino
     ESCENA    a resolución completa: superficie, letras, chorro, gotas, burbujas y la intro
     FOTO      los frascos de verdad, adentro del perfume
     PANTALLA  revelado, vapor y grietas del vidrio de enfrente
     FRASCO    los frasquitos, rayo por rayo; lo de atrás lo leen de la escena ya pintada
   Los colores viajan en luz lineal, comprimidos en 10 bits (ver cod y dec). */
import { VIDRIO } from './medidas.js'

const CABEZA = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 vP; uniform vec2 uR; uniform float uT;
uniform sampler2D uOla,uRui,uTin;
uniform vec3 uA[3],uB[3];
uniform vec4 uMz;        // avance, dirección, turbulencia, hay fluido
uniform vec4 uVa;        // espesor de la superficie (con signo), piso, densidad, luz
vec3 cod(vec3 c){ c=max(c,0.); return sqrt(c/(1.+c)); }
vec3 dec(vec3 e){ e=min(e*e,.985); return e/(1.-e); }
vec3 revela(vec3 c){ c=max(c,0.); c=c*(1.+c*.12)/(1.+c*.52); return pow(c,vec3(1./2.2)); }
float azar(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
#define O(k) texelFetch(uOla,ivec2(int(clamp(i+k,0.,127.)),0),0)
vec4 ola(float u){
  float x=clamp(u,0.,1.)*127.,i=floor(x),f=x-i;
  vec4 a=O(-1.),b=O(0.),c=O(1.),d=O(2.);
  return b+.5*f*(c-a+f*(2.*a-5.*b+4.*c-d+f*(3.*(b-c)+d-a)));
}
vec3 tono(vec3 a,vec3 b,vec3 c,float k){ return k<.45?mix(a,b,smoothstep(0.,1.,k/.45)):mix(b,c,smoothstep(0.,1.,(k-.45)/.55)); }
/** Cuánto hay del segundo perfume aquí. */
float hay(vec4 ti,vec2 uv,vec2 q){
  if(uMz.w>.5) return smoothstep(.12,.88,ti.r);
  if(uMz.x<=0.) return 0.; if(uMz.x>=1.) return 1.;
  vec4 r1=texture(uRui,q*.55+vec2(uT*.006,-uT*.0045)),r2=texture(uRui,q*1.25+r1.xy*.1);
  return smoothstep(-.12,.12,uMz.x*1.5-.25-(uMz.y>0.?1.-uv.x:uv.x)+(r1.x+r2.z-1.)*1.1*uMz.z);
}
`

export const FONDO = CABEZA + `
layout(location=0) out vec4 sLiq; layout(location=1) out vec4 sAir;
uniform vec4 uFx;        // brillo del centro, calidez del aire, cuánta red de luz, -
/** La red de luz que se ve en el fondo de una alberca. */
float red(vec2 p,float t){
  p=mod(p,6.28318)-250.; vec2 i=p; float c=1.;
  for(int n=0;n<4;n++){ float k=t*(1.-3.5/float(n+1)); i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));
    c+=1./length(vec2(p.x/(sin(i.x+k)/.005),p.y/(cos(i.y+k)/.005))); }
  return min(1.6,pow(abs(1.17-pow(c/4.,1.4)),8.));
}
void main(){
  float asp=uR.x/uR.y; vec2 q=vP*vec2(asp,1.); float u=vP.x;
  vec4 o=ola(u); float s=o.x,d=max(s-q.y,0.),ar=max(q.y-s,0.);
  vec4 ti=texture(uTin,vP); vec2 cor=uMz.w>.5?ti.ba:vec2(0.); float bri=uMz.w>.5?ti.g:0.;
  float m=hay(ti,vP,q); vec3 c0=mix(uA[0],uB[0],m),c1=mix(uA[1],uB[1],m),c2=mix(uA[2],uB[2],m);
  vec2 qc=q-cor*1.4;                                   // todo lo de adentro se deja llevar
  vec4 r1=texture(uRui,qc*.55+vec2(uT*.006,-uT*.0045)),r2=texture(uRui,qc*1.25+vec2(-uT*.009,uT*.007)+r1.xy*.1);

  // ── el perfume: la luz entra por arriba y el color se la va comiendo
  float k=1.-exp(-d*uVa.z*(.92+.16*r1.x));
  vec3 liq=tono(c0,c1,c2,k);
  // la tarjeta de luz detrás del frasco
  vec2 p=(q-vec2(asp*.52,s-.16))*vec2(1.05/max(asp,.55),1.25);
  float centro=exp(-dot(p,p)*3.1);
  liq=liq*(.80+.30*centro)+c0*centro*.17*uVa.w*uFx.x;
  // rayos que bajan inclinados
  float ry=qc.x+(qc.y-s)*.26;
  float ray=texture(uRui,vec2(ry*.95+uT*.004,.37)).y*texture(uRui,vec2(ry*2.2-uT*.006,.71)).z;
  float ray2=texture(uRui,vec2(ry*3.7+uT*.005,.13)).x;
  liq*=.80+(.62*smoothstep(.14,.46,ray)+.20*smoothstep(.45,.8,ray2))*exp(-d*2.1);
  // la red de luz, estirada hacia abajo
  float rd=red(vec2(qc.x*9.+r1.x*1.4,(qc.y-s)*5.+q.x*1.3+r2.y)+7.,uT*.33);
  liq+=c0*rd*(.52*exp(-d*3.4)+.10*exp(-d*1.1))*uFx.z;
  // lo que se movió brilla
  liq+=(c0*.55+c1*.25)*bri*(.35+.65*exp(-d*1.6));
  liq*=1.-.05*bri;
  // hacia las orillas el vidrio se dobla y todo se oscurece
  float e=abs(u*2.-1.);
  liq*=1.-.46*pow(e,5.);
  liq+=c0*.10*pow(e,26.)*exp(-d*1.4);
  liq*=1.+.9*exp(-d*46.)*.5;

  // ── el aire: casi negro, alumbrado por el perfume
  vec3 aire=vec3(.0030,.0023,.0018)+vec3(.0070,.0048,.0027)*uFx.y*exp(-dot(q-vec2(asp*.5,.86),q-vec2(asp*.5,.86))*4.);
  aire+=c1*(.105*exp(-ar*12.)+.017*exp(-ar*3.));
  aire+=c0*.030*exp(-ar*30.);
  float mj=smoothstep(0.,.16,o.y-q.y);
  float hilo=1.-abs(texture(uRui,vec2(q.x*3.4+r1.x*.02,q.y*.05)).z*2.-1.);
  float pierna=pow(hilo,14.)*smoothstep(.42,.70,texture(uRui,vec2(q.x*1.9,q.y*.55+uT*.004)).x);
  aire+=mix(c1,c0,.5)*mj*(.016+.34*pierna)*exp(-ar*4.6);

  // ── el piso de vidrio, cuando ya casi no queda
  if(uVa.y>0.){
    float y=clamp(q.y/uVa.y,0.,1.4);
    if(y<1.4){
      float on=sin(q.x*5.2/max(asp,.6)+.6)*.05;
      vec3 v=c2*.30+c1*.13*smoothstep(.2,1.,y)+c0*.20*pow(max(0.,1.-abs(y-.62-on)*2.7),3.)*(.5+r2.x);
      v+=vec3(1.,.92,.76)*(.15*exp(-pow((y-.15+on)*17.,2.))+.05*exp(-pow((y-.33-on)*22.,2.)))*(1.-e*.6);
      v+=c0*.32*exp(-pow((y-.90)*20.,2.))*(.4+.8*r1.y);
      liq=mix(liq,v,smoothstep(1.03,.97,y));
    }
  }
  sLiq=vec4(cod(liq),1.); sAir=vec4(cod(aire),1.);
}`

export const ESCENA = CABEZA + `
uniform sampler2D uLiq,uAir,uTx0,uTx1,uTx2,uNum,uPel,uPel2;
uniform vec4 uRe0,uRe1,uRe2;      // dónde va cada letrero
uniform vec4 uNu,uDi;             // el contador: x, y, ancho y alto de una cifra; las tres cifras y cuántas se ven
uniform vec4 uCh,uCh2;            // chorro: x, medio ancho, de dónde a dónde; fuerza y giro
uniform vec4 uGo[24]; uniform int uNg; uniform vec4 uGc;   // gotas y la caja donde andan
uniform vec4 uIn;                 // intro: fuerza, proporción de la película, qué tanto se ve el letrero en el aire, cuánto va de un cuadro al siguiente
out vec4 sale;
float letra(sampler2D t,vec4 r,vec2 q){
  if(r.z<=0.) return 0.; vec2 p=(q-r.xy)/r.zw;
  if(p.x<0.||p.y<0.||p.x>1.||p.y>1.) return 0.;
  return texture(t,p).a;
}
/** El contador que rueda: una tira con las cifras del 0 al 9, una encima de la otra. */
float cifras(vec2 q){
  float van=floor(uDi.w),calla=fract(uDi.w)*10.; if(van<=0.) return 0.; vec2 p=(q-uNu.xy)/uNu.zw; // calla: en cuántas de adelante el cero no se pinta
  if(p.y<0.||p.y>1.||p.x<-.35||p.x>van+.35) return 0.;
  float a=0.;
  for(int i=0;i<3;i++){
    if(float(i)>=van) break; float v=i==0?uDi.x:i==1?uDi.y:uDi.z; float x=(p.x-float(i))*.625+.5-.3125; // la celda es más ancha que el paso, por las itálicas
    if(x<0.||x>1.) continue;
    float f=mod(v+p.y,10.); if(float(i)+.5<calla&&f<1.) continue; a=max(a,texture(uNum,vec2(x,f/10.)).a*smoothstep(0.,.10,p.y)*smoothstep(1.,.90,p.y));
  }
  return a;
}
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
void main(){
  float asp=uR.x/uR.y,px=1./uR.y; vec2 q=vP*vec2(asp,1.); float u=vP.x;
  vec4 o=ola(u); float s=o.x,pend=(ola(u+.004).x-ola(u-.004).x)/(.008*asp),d=(s-q.y)/sqrt(1.+pend*pend);
  vec4 ti=texture(uTin,vP); vec2 cor=uMz.w>.5?ti.ba:vec2(0.);
  float m=hay(ti,vP,q); vec3 c0=mix(uA[0],uB[0],m),c1=mix(uA[1],uB[1],m),c2=mix(uA[2],uB[2],m);

  // ── gotas en el aire, pegadas a la superficie con una unión suave
  float dg=d,cual=-1.; vec2 cen=vec2(0.); float ra=1.;
  if(uNg>0&&q.x>uGc.x&&q.x<uGc.z&&q.y>uGc.y&&q.y<uGc.w){
    float mejor=-1e3;
    for(int i=0;i<uNg;i++){ float g=uGo[i].z-length(q-uGo[i].xy); if(g>mejor){mejor=g;cen=uGo[i].xy;ra=uGo[i].z;} dg=smax(dg,g,.016); }
    if(mejor>d) cual=1.;
  }
  float hun=smoothstep(-px,px,dg);
  vec3 aire=dec(texture(uAir,vP).rgb);
  // ── la intro se ve en el aire: el perfume en vivo se la va tragando
  if(uIn.x>0.){
    vec2 p=vP-.5; float a=asp/uIn.y; p*=a>1.?vec2(1.,1./a):vec2(a,1.);
    float L=texture(uPel,p+.5).r, L2=texture(uPel2,p+.5).r; L=mix(L*L,L2*L2,uIn.w);
    vec3 t=c2*1.7*smoothstep(.003,.05,L)+c1*.86*smoothstep(.018,.15,L)*(1.-.45*smoothstep(.10,.40,L))+c0*.98*smoothstep(.07,.40,L)+vec3(1.,.96,.88)*1.5*smoothstep(.46,1.,L);
    aire=mix(aire,aire*.35+t,uIn.x);
  }
  vec2 dob=hun*(cor*.55+vec2(pend*.02*exp(-max(d,0.)*9.),0.));
  vec3 liq=dec(texture(uLiq,clamp(vP+dob/vec2(asp,1.),0.,1.)).rgb);

  // ── burbujas: cada una es una lupa chiquita
  vec2 g=(q-cor*.8)*13.; float col=floor(g.x); g.y-=uT*(.32+.5*azar(vec2(col,3.)));
  vec2 id=vec2(col,floor(g.y)),f=fract(g); float az=azar(id+.5);
  if(az>.83&&d>.012){
    vec2 c=.5+(vec2(azar(id+7.3),azar(id+13.7))-.5)*.6; c.x+=.05*sin(uT*3.+az*40.); float rr=.022+.075*pow(azar(id+3.1),2.),b=length(f-c)/rr;
    if(b<1.){ vec2 nn=(f-c)/rr; vec3 lup=dec(texture(uLiq,vP-nn*rr*.10*(1.-b)).rgb);
      liq=mix(liq,lup*1.12+c0*(.04+.95*pow(b,6.)*(.55+.45*nn.y)),smoothstep(1.,.86,b))+vec3(1.,.96,.88)*.9*smoothstep(.30,.0,length(nn+vec2(.36,-.40))); }
  }
  vec3 res=mix(aire,liq,hun);

  // ── lo que está del otro lado: letras y contador. Bajo la superficie se corren, se menean y se abren en colores
  float hl=smoothstep(0.,.004,d);
  vec4 r=texture(uRui,q*1.1+vec2(uT*.012,uT*.016));
  vec2 w=hl*(vec2(.0065,-.002)+(r.xy-.5)*vec2(.026,.016)*smoothstep(0.,.05,d)-cor*1.05+vec2(-pend*.045,-abs(pend)*.01)*exp(-max(d,0.)*7.));
  float ab=hl*(.0009+min(.0035,length(cor)*.016));
  vec3 a; for(int i=0;i<3;i++){ vec2 z=q+w+vec2(float(i-1)*ab,0.); a[i]=max(max(letra(uTx0,uRe0,z),letra(uTx1,uRe1,z)),max(letra(uTx2,uRe2,q+w*.4),cifras(z))); }
  a*=max(hl,uIn.z); // mientras corre la película, el letrero nada más se ve adentro del perfume
  vec3 seca=vec3(1.36,1.18,.86),hondo=c2*.30;
  res=mix(res,mix(seca,hondo,hl),a*mix(1.,.985,hl));
  // un filito de luz abajo de cada letra, como si tuviera canto
  if(hl>.5&&a.g<.5){ float bajo=max(max(letra(uTx0,uRe0,q+w+vec2(0.,.0024)),letra(uTx1,uRe1,q+w+vec2(0.,.0024))),cifras(q+w+vec2(0.,.0024))); res+=c0*.16*bajo*(1.-a.g); }

  // ── el lomo de la superficie, vista un poco desde arriba o desde abajo
  float esp=uVa.x*(1.+.22*sin(u*9.+uT*.7)*.5),t=(q.y-s)/esp,borde=px/abs(esp);
  float banda=smoothstep(-borde,borde,t)*smoothstep(1.+borde,1.-borde,t);
  float fr=pow(clamp(t,0.,1.),2.);
  vec3 lomo=uVa.x>0.?mix(c1*.62+aire*.4,c0*1.10,fr)+c0*.42*r.y*(1.-t*.4):mix(c0*1.25,c1*.9,smoothstep(0.,1.,t));
  lomo+=vec3(1.,.94,.82)*.5*smoothstep(.62,.80,texture(uRui,vec2(q.x*.9+uT*.012,.2+t*.05)).x)*fr; // la ventana, reflejada
  res=mix(res,lomo,banda*(uVa.x>0.?.86:.62));
  res+=c0*.55*exp(-pow((t-1.)*esp*uR.y/1.5,2.));                          // la orilla de atrás
  float filo=exp(-pow(d*uR.y/1.7,2.));
  res+=(c0*.9+vec3(.42,.38,.30))*filo*(.75+.6*min(1.,abs(pend)*6.));      // el filo de enfrente
  res*=1.-.30*exp(-pow((d*uR.y-7.)/4.5,2.))*step(0.,d);                    // y su sombrita
  res+=c0*o.w*.55*exp(-pow((d-.006)/.006,2.))*(.5+r.z);                    // espuma
  // una gota suelta: clara abajo, oscura arriba y con su brillo
  if(cual>0.&&hun>0.){
    vec2 n=(q-cen)/ra; float bb=clamp(length(n),0.,1.),dl=smoothstep(.0,.012,-d);
    vec3 cg=mix(c1*.55,c0*1.05,smoothstep(.7,-.9,n.y))*(1.-.55*pow(bb,5.))+vec3(1.,.96,.88)*(1.3*smoothstep(.34,.0,length(n-vec2(-.36,.42)))+.35*smoothstep(.75,.95,bb)*smoothstep(.0,-.8,n.y));
    res=mix(res,cg,hun*dl);
  }

  // ── el chorro: un hilo que se tuerce y se adelgaza al caer
  if(uCh2.x>0.&&q.y<uCh.z+.02&&q.y>uCh.w-.02&&abs(q.x-uCh.x)<uCh.y*3.){
    float cae=clamp((1.-q.y)/(1.-uCh2.y),0.,1.);
    float an=uCh.y*mix(1.30,.80,cae)*(1.+.11*sin(q.y*70.+uT*46.)+.06*sin(q.y*31.+uT*30.))*uCh2.x;
    an*=smoothstep(uCh.w-.004,uCh.w+.018,q.y)*smoothstep(uCh.z+.004,uCh.z-.03,q.y);
    float x=(q.x-uCh.x-.0012*sin(q.y*24.+uT*21.))/max(an,1e-4),x2=x+.35*sin(q.y*46.+uT*33.);
    float cub=smoothstep(1.,1.-1.6/(an*uR.y+1.),abs(x));
    vec3 c=mix(c1,c0,.45+.55*sqrt(max(0.,1.-x*x)))*1.05+vec3(1.,.95,.85)*(1.0*exp(-pow((x2+.42)*5.,2.))+.38*exp(-pow((x-.62)*8.,2.)))+c0*.35*exp(-pow((x2-.15)*3.,2.));
    res=mix(res,c,cub);
  }
  sale=vec4(cod(res),1.);
}`

export const FOTO = CABEZA + `
uniform sampler2D uFt,uHo,uLiq;      // la foto recortada, su volumen, el perfume
uniform float uCab;                  // 1 si la foto llegó de cabeza
uniform vec4 uFq;                     // dónde va, en alturas: x, y, ancho, alto
uniform vec4 uFm;                     // giro (x, y), opacidad, qué tan adentro del perfume está
uniform vec4 uFl;                     // por dónde va la luz, fuerza del barrido, sombra, margen a lo ancho
out vec4 sale;
void main(){
  float asp=uR.x/uR.y; vec2 q=uFq.xy+vP*uFq.zw; vec2 uvp=q/vec2(asp,1.);
  vec4 o=ola(uvp.x); float d=o.x-q.y; float pend=(ola(uvp.x+.004).x-ola(uvp.x-.004).x)/(.008*asp);
  vec4 ti=texture(uTin,uvp); vec2 cor=uMz.w>.5?ti.ba:vec2(0.);
  float m=hay(ti,uvp,q); vec3 c0=mix(uA[0],uB[0],m),c1=mix(uA[1],uB[1],m),c2=mix(uA[2],uB[2],m);
  float hun=smoothstep(0.,.0035,d);
  vec4 r=texture(uRui,q*1.1+vec2(uT*.012,uT*.016));
  // bajo la superficie se corre, como un popote en un vaso, y se menea con la corriente
  vec2 w=hun*(vec2(.012+pend*.05*exp(-d*6.),0.)+(r.xy-.5)*vec2(.018,.009)*smoothstep(0.,.06,d)-cor*.95/(1.+length(cor)*62.)); // con tope: la etiqueta siempre se lee
  vec2 ef=vec2(uFl.w,1.16),tam=uFq.zw/ef,p=(vP-.5)*ef+.5+w/tam;
  // el volumen: al girar, la silueta se queda y lo de en medio se corre, como en un frasco de verdad
  vec2 v=uFm.xy; vec2 z=p;
  for(int i=0;i<4;i++){ float h=texture(uHo,z).r; z=p-v*h*h*vec2(tam.y/tam.x,1.)*.062; }
  vec4 f=textureGrad(uFt,vec2(z.x,mix(z.y,1.-z.y,uCab)),dFdx(vP)*ef,dFdy(vP)*ef);
  if(z.x<0.||z.y<0.||z.x>1.||z.y>1.) f=vec4(0.);
  if(f.a<.004) discard;
  vec3 c=pow(f.rgb/f.a,vec3(2.2));
  // una luz que barre el frasco según lo mueves
  vec2 e=vec2(1./48.); float hx=texture(uHo,z+vec2(e.x,0.)).r-texture(uHo,z-vec2(e.x,0.)).r,hy=texture(uHo,z+vec2(0.,e.y)).r-texture(uHo,z-vec2(0.,e.y)).r;
  vec3 n=normalize(vec3(-hx*2.4,-hy*1.4,1.));
  float lz=dot(n,normalize(vec3(uFl.x,.45,.8))); float bar=pow(max(0.,lz),26.);
  c*=.84+.34*smoothstep(.45,.98,lz);
  float L=dot(c,vec3(.3,.55,.15));
  c+=(vec3(1.,.95,.86)*.20+c*.9)*bar*uFl.y;
  // el perfume lo alumbra desde abajo
  float cer=exp(-max(-d,0.)*7.);
  c+=c0*L*.9*cer*(1.-hun)+c1*.035*cer*(1.-hun);
  // adentro se tiñe, y entre más hondo, más se pierde
  vec3 liq=dec(texture(uLiq,uvp).rgb);
  vec3 tin=mix(vec3(1.),pow(clamp(c0,.03,1.),vec3(.55)),.92)*mix(vec3(1.),pow(clamp(c1*1.7,.03,1.),vec3(.5)),smoothstep(.05,.55,d));
  float nie=(1.-exp(-(.03+max(d,0.)*.92)*uFm.w))*hun;
  c=mix(c,mix(c*tin*1.28+liq*.10,liq,nie),hun);
  // el filo del perfume contra el vidrio
  c+=(c0*.8+vec3(.30,.27,.2))*exp(-pow((d+.004)*uR.y/2.2,2.))*.75;
  c*=1.-uFl.z;
  sale=vec4(cod(c),f.a*uFm.z);
}`

export const PANTALLA = CABEZA + `
uniform sampler2D uEs,uVi,uLiq;       // la escena, lo que tiene el vidrio de enfrente, el perfume
uniform vec4 uPa;                     // hay vapor, hay grieta, brillo de la reflexión, inclinación
uniform vec4 uGr,uGr2;                // grieta: x, y, tamaño, cuánto se ve; semilla
uniform float uSube;                  // qué tanto se nota el reflejo del cuarto
out vec4 sale;
vec2 qui(float k){ return vec2(azar(vec2(k,uGr2.x)),azar(vec2(uGr2.x+3.,k))); }
void main(){
  float asp=uR.x/uR.y; vec2 q=vP*vec2(asp,1.); vec2 uv=vP; float lin=0.,bl=0.;
  // ── la estrellita que deja un golpe: pedazos que se corren un poquito y sus orillas brillan
  if(uPa.y>0.&&uGr.w>0.){
    vec2 p=q-uGr.xy; float r=length(p),a=atan(p.y,p.x); 
    if(r<uGr.z*1.35){
      const float K=11.; float x=(a+3.14159)/6.28318*K,i=floor(x),f=x-i;
      float b0=(qui(i).x-.5)*.62,b1=(qui(mod(i+1.,K)).x-.5)*.62; float se=f<b0?i-1.:f>1.+b1?i+1.:i; se=mod(se,K);
      // cada rayo se quiebra en tramos rectos
      float tr=r/uGr.z*5.,ti=floor(tr),tf=fract(tr); float zi=mix(azar(vec2(i,ti)+uGr2.x),azar(vec2(i,ti+1.)+uGr2.x),tf)-.5,zj=mix(azar(vec2(mod(i+1.,K),ti)+uGr2.x),azar(vec2(mod(i+1.,K),ti+1.)+uGr2.x),tf)-.5;
      float dr=min(abs(f-b0-zi*.30),abs(1.+b1+zj*.30-f))*r*6.28318/K;
      float largo=uGr.z*(.42+.95*qui(se+20.).y);
      // y entre rayo y rayo se cruza una cuerda, como telaraña rota
      float a0=(i+b0)/K*6.28318-3.14159,a1=(i+1.+b1)/K*6.28318-3.14159,da=1e3;
      for(int c=0;c<2;c++){ float ra=c==0?.17:.46; vec2 A=vec2(cos(a0),sin(a0))*uGr.z*(ra+.14*(azar(vec2(i,float(c)+uGr2.x))-.5)),B=vec2(cos(a1),sin(a1))*uGr.z*(ra+.14*(azar(vec2(mod(i+1.,K),float(c)+uGr2.x))-.5));
        vec2 e=B-A; float h=clamp(dot(p-A,e)/dot(e,e),0.,1.); if(azar(vec2(i+float(c)*31.,uGr2.x))>.28) da=min(da,length(p-A-e*h)); }
      float viv=smoothstep(largo,largo*.72,r)*uGr.w; float g=.00072*(1.7-r/uGr.z);
      lin=max(smoothstep(g+.0011,g*.3,dr),smoothstep(.0015,.0002,da)*step(r,largo*.98))*viv;
      bl=smoothstep(uGr.z*.10,0.,r)*uGr.w*(.4+.6*azar(floor(p*700.)));
      uv+=(qui(se+100.)-.5)*.018*viv*step(.004,r)/vec2(asp,1.)+normalize(p+1e-5)*lin*.004;
    }
  }
  vec3 c=dec(texture(uEs,uv).rgb);
  // ── el vapor: el vidrio se empaña con el color del perfume y con el dedo se limpia
  if(uPa.x>0.){
    vec4 v=texture(uVi,vP); vec2 qr=mat2(.80,-.60,.60,.80)*q; float n=texture(uRui,qr*7.3).x*.42+texture(uRui,q*17.9+.3).y*.33+texture(uRui,qr*41.+q*.7).z*.25,z=v.r;
    float niebla=smoothstep(.02,.75,z*(.72+.56*n));
    vec2 e=vec2(.010/asp,.010)*(.4+niebla); vec3 b=vec3(0.);
    for(int i=0;i<8;i++){ float a=float(i)*.785+n*2.; b+=dec(texture(uEs,vP+vec2(cos(a),sin(a))*e*(1.+mod(float(i),2.)*1.3)).rgb); } b/=8.;
    vec3 tinte=mix(uA[0],uB[0],uMz.x);
    vec3 em=b*.55+tinte*(.045+.045*n)+vec3(.128,.121,.110)*(.74+.56*n);
    for(int j=0;j<2;j++){ vec2 g=q*(j==0?58.:131.)+vec2(float(j)*7.3,0.); g.x+=azar(vec2(floor(g.y),float(j)))*1.; vec2 id=floor(g),f=fract(g)-.5; float az=azar(id+float(j)*17.);
      vec2 e2=f-(vec2(azar(id+3.),azar(id+9.))-.5)*.72; float ra=.05+.17*az*az,l=length(e2)/ra; float gt=smoothstep(1.,.7,l)*step(.52,az)*niebla;
      em=mix(em,b*.55+tinte*.05,gt*.55); em+=(tinte*.16+.05)*gt*smoothstep(.1,-.9,e2.y/ra)+vec3(.30)*gt*smoothstep(.45,.1,length(e2/ra-vec2(-.3,.35))); }
    c=mix(c,em,niebla*.95*uPa.x);
    c+=(tinte*.22+.05)*smoothstep(.05,.45,v.g)*(1.-niebla)*.5*uPa.x;   // la orilla mojada de donde pasó el dedo
  }
  c+=vec3(1.,.97,.92)*(lin*.85+bl*.30);
  // ── el vidrio de enfrente: el reflejo de una ventana, que se corre cuando ladeas
  float u=vP.x-uPa.w*.10;
  float bri=.026*exp(-pow((u-.085)/.022,2.))+.010*smoothstep(.17,.10,u)*smoothstep(-.1,.05,u)+.030*exp(-pow((u-.968)/.006,2.));
  c+=vec3(1.,.93,.82)*bri*(.45+.55*smoothstep(0.,.5,q.y))*smoothstep(1.02,.86,q.y)*uSube;
  c=revela(c);
  c+=(azar(gl_FragCoord.xy*.0137+fract(uT)*7.1)-.5)/190.;          // sin escalones en lo oscuro
  sale=vec4(c,1.);
}`

/** Lo que tiene el vidrio de enfrente: R vapor, G agua. Se va secando solo. */
export const VAHO = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 vP; out vec4 sale; uniform sampler2D uQ,uRui; uniform float uDt,uAsp; uniform vec4 uP[10]; uniform vec2 uDe[10]; uniform int uN; uniform float uSeca;
void main(){
  vec4 c=texture(uQ,vP); c.r*=exp(-uDt*uSeca); c.r=max(0.,c.r-uDt*.08*uSeca); c.g*=exp(-uDt*.9);
  float n=texture(uRui,vP*vec2(uAsp,1.)*2.2).x;
  // el dedo borra un tramo completo, de donde venía a donde va; así no quedan bolitas aunque vaya rápido
  for(int i=0;i<uN;i++){ vec2 d=(vP-uP[i].xy)*vec2(uAsp,1.),e=(uDe[i]-uP[i].xy)*vec2(uAsp,1.); d-=e*clamp(dot(d,e)/max(dot(e,e),1e-9),0.,1.); float l=length(d)/uP[i].z;
    if(uP[i].w>0.) c.r=min(1.,c.r+uP[i].w*exp(-l*l)*(.55+.9*n));
    else{ float b=smoothstep(1.,.72,l); c.g=max(c.g*(1.-b),smoothstep(1.35,1.,l)*smoothstep(.72,1.,l)*c.r); c.r*=1.-b; } }
  sale=vec4(c.rg,0.,1.);
}`

const n = (x, d = 3) => x.toFixed(d)
export const FRASCO = CABEZA + `
uniform sampler2D uEs,uEt;
uniform vec4 uF0;        // base x, base y (px), px por mm, alto del vidrio (mm)
uniform vec4 uF1;        // alto del líquido, pendiente x, pendiente z, cuánto está levantada la tapa (mm)
uniform vec4 uF2;        // etiqueta: desde, hasta, medio ángulo, qué tanto va pegada
uniform vec4 uF3;        // marcas, chorro adentro (mm), opacidad, agitación
uniform vec4 uF4;        // giro de la tapa, cuánto se presiona, espuma (mm), brillo
uniform vec4 uF5;        // separación de las partes (0 a 1), -, -, -
uniform mat3 uM; uniform float uPiv; uniform vec3 uC[3]; uniform int uMu;
out vec4 sale;
const float RE=${n(VIDRIO.fuera)},RI=${n(VIDRIO.dentro)},BA=${n(VIDRIO.base)},ML=${n(VIDRIO.mmPorMl, 4)};
bool cil(vec3 o,vec3 d,float r,float y0,float y1,out vec2 t,out vec3 n){
  float a=dot(d.xz,d.xz),b=dot(o.xz,d.xz),c=dot(o.xz,o.xz)-r*r,h=b*b-a*c;
  if(h<0.) return false; h=sqrt(h);
  float t0=(-b-h)/a,t1=(-b+h)/a,dy=abs(d.y)<1e-5?1e-5:d.y,a0=(y0-o.y)/dy,a1=(y1-o.y)/dy,en=min(a0,a1),sa=max(a0,a1);
  t=vec2(max(t0,en),min(t1,sa)); if(t.x>t.y) return false;
  n=t0>en?vec3((o.x+d.x*t0)/r,0.,(o.z+d.z*t0)/r):vec3(0.,-sign(dy),0.);
  return true;
}
/** El estudio que se refleja: oscuro, con una caja de luz alta a la izquierda, una raya a la derecha y otra arriba. */
vec3 cuarto(vec3 d){
  float a=atan(d.x,d.z),v=d.y;
  float i=smoothstep(.31,.20,abs(a+.80))*smoothstep(-.96,-.55,v)*smoothstep(.985,.72,v); i*=.72+.28*smoothstep(-.6,.7,v);
  float r=smoothstep(.095,.035,abs(a-1.02))*smoothstep(-.9,-.4,v)*smoothstep(.96,.6,v);
  float t=smoothstep(.055,.02,abs(a-1.32))*smoothstep(-.7,-.2,v)*smoothstep(.9,.5,v);
  return vec3(1.,.955,.88)*i*6.4+vec3(1.,.85,.60)*r*6.+vec3(1.,.8,.5)*t*2.+vec3(1.,.92,.78)*smoothstep(.50,.96,v)*1.5+vec3(.016,.013,.010)+uC[1]*.05*smoothstep(.1,-.9,v);
}
float fres(float c,float f0){ return f0+(1.-f0)*pow(1.-clamp(c,0.,1.),5.); }
float alt(vec2 x){ return uF1.x+dot(uF1.yz,x)+uF3.w*(.38*sin(x.x*1.4+uT*17.)+.26*sin(x.y*1.9-uT*13.)+.18*sin(length(x)*2.6-uT*24.)); }
/** Lo que se ve detrás, siguiendo el rayo hasta la escena, más la tarjeta de luz del fotógrafo. */
vec3 atras(vec3 P,vec3 d){
  vec3 w=d*uM,h=(P-vec3(0.,uPiv,0.))*uM;
  if(w.z>-.12) return cuarto(w)*.35+uC[1]*.10;
  vec2 x=h.xy+clamp(w.xy/-w.z,-2.6,2.6)*(46.+h.z);
  vec2 uv=(uF0.xy+x*uF0.z)/uR; uv=abs(uv); uv=1.-abs(1.-uv);
  vec2 g=(x-vec2(0.,uF0.w*.42))/vec2(15.,uF0.w*.62);
  return dec(texture(uEs,uv).rgb)+(uC[0]*.30+vec3(.05,.045,.035))*exp(-dot(g,g)*1.5)*uF4.w;
}
vec3 plastico(vec3 n,vec3 r,float ba){ // negro satinado
  float F=fres(dot(n,-r),.05); vec3 w=reflect(r,n)*uM;
  return vec3(.0052,.0045,.0041)*(1.+ba)+cuarto(w)*F*1.15+uC[1]*.012+(uC[0]*.10+vec3(.05,.045,.04))*pow(1.-clamp(dot(n,-r),0.,1.),3.5);
}
vec4 traza(vec2 pix){
  vec2 p=(pix-uF0.xy)/uF0.z;
  vec3 o=uM*vec3(p*(1.-.0014*220.),220.)+vec3(0.,uPiv,0.),r=normalize(uM*vec3(p*.0014,-1.));
  float H=uF0.w,T=uF1.w,eje=abs(o.x*r.z-o.z*r.x)/length(r.xz),cerca=1e5,cub=0.; vec3 col=vec3(0.); vec2 t; vec3 n;
  float X=uF5.x,TT=T+X*16.;                                             // la tapa se aparta cuando se desarma
  bool tapa=T<150.;
  if(tapa){
    float pr=uF4.y;
    // ── el botón que se presiona, con su boquilla
    if(cil(o,r,5.7,H+16.+TT+X*9.-pr,H+27.5+TT+X*9.-pr,t,n)){
      vec3 P=o+r*t.x; float y=P.y-(H+16.+TT+X*9.-pr); vec3 k=normalize(mix(n,vec3(0.,1.,0.),.8*smoothstep(10.2,11.5,y)*step(n.y,.5)));
      if(n.y>.5) k=normalize(vec3(P.x*.05,1.,P.z*.05-.05));                // arriba tiene un huequito para el dedo
      col=plastico(k,r,.2);
      float an=atan(P.x,P.z)-uF4.x; an=atan(sin(an),cos(an)); float b=length(vec2(an*5.7,y-6.6));
      if(n.y<.5&&b<2.1){ float br=smoothstep(2.1,1.7,b); col=mix(col,vec3(.62,.58,.52)*(.12+.9*max(0.,dot(n*uM,normalize(vec3(-.4,.3,.86))))),br); col*=1.-.96*smoothstep(.62,.42,b); }
      cerca=t.x; cub=clamp((5.7-eje)*uF0.z,0.,1.); if(n.y>.5) cub=1.;
    }
    // ── el cuello, con estrías para enroscarlo
    if(cil(o,r,8.15,H+2.+TT+X*3.,H+16.+TT+X*3.,t,n)&&t.x<cerca){
      vec3 P=o+r*t.x; float y=P.y-(H+2.+TT+X*3.),an=atan(P.x,P.z)-uF4.x; vec3 k=n;
      if(n.y<.5){ float es=smoothstep(.4,1.,y)*smoothstep(7.6,7.,y); k=normalize(n+vec3(n.z,0.,-n.x)*sin(an*38.)*.20*es); k=normalize(mix(k,vec3(0.,1.,0.),.75*smoothstep(12.9,14.,y))); }
      col=plastico(k,r,0.); cerca=t.x; cub=clamp((8.15-eje)*uF0.z,0.,1.);
    }
    // ── el anillo dorado
    if(cil(o,r,8.5,H+.2+TT-X*3.,H+2.1+TT-X*3.,t,n)&&t.x<cerca){
      vec3 w=reflect(r,n)*uM; col=vec3(1.,.66,.27)*(.09+cuarto(w)*.60+uC[0]*.05); cerca=t.x; cub=clamp((8.5-eje)*uF0.z,0.,1.);
    }
    // ── el tubito y la bomba, cuando la tapa va en el aire
    if(TT>.5){
      if(cil(o,r,2.7,H-9.+TT,H+TT,t,n)&&t.x<cerca&&(o+r*t.x).y>H){ float y=(o+r*t.x).y; col=vec3(.42,.40,.37)*(.22+.8*max(0.,dot(n*uM,normalize(vec3(-.4,.3,.86)))))*(.75+.25*sin(y*3.6)); cerca=t.x; cub=1.; }
      if(cil(o,r,.95,3.6+TT,H-8.+TT,t,n)&&t.x<cerca&&(o+r*t.x).y>H){ float e=eje/.95; col=mix(atras(o+r*t.x,r)*.9,uC[0]*.4+.16,.25+.6*smoothstep(.4,.95,e))+cuarto(reflect(r,n)*uM)*.05; cerca=t.x; cub=1.; }
    }
  }
  if(!cil(o,r,RE,0.,H,t,n)||t.x>=cerca) return vec4(col*cub,cub);

  // ── el vidrio
  vec3 P=o+r*t.x; float an=atan(P.x,P.z);
  cub=max(cub,clamp((RE-eje)*uF0.z,0.,1.));
  bool boca=n.y>.5&&length(P.xz)<RI; vec3 nn=n;
  if(n.y<.5){ nn=normalize(mix(n,vec3(0.,-1.,0.),.7*pow(smoothstep(1.7,0.,P.y),1.5))); nn=normalize(mix(nn,vec3(0.,1.,0.),.55*smoothstep(H-1.,H,P.y))); }
  vec3 w=reflect(r,nn)*uM; float F=fres(dot(nn,-r),.045);

  // ── la etiqueta: papel con letras hundidas y filete de oro
  float ea=an/uF2.z*.5+.5;
  if(n.y<.5&&P.y>uF2.x&&P.y<uF2.y&&abs(an)<uF2.z&&ea<uF2.w){
    vec2 uv=vec2(ea,(P.y-uF2.x)/(uF2.y-uF2.x)); vec4 et=texture(uEt,uv); vec2 e=vec2(.0035,.0035*uF2.z*2.*RE/(uF2.y-uF2.x));
    float ox=et.a; vec3 pa=pow(et.rgb,vec3(2.2)); float gx=texture(uEt,uv+vec2(e.x,0.)).g-et.g,gy=texture(uEt,uv+vec2(0.,e.y)).g-et.g;
    vec3 tn=vec3(n.z,0.,-n.x),ne=normalize(n+tn*gx*.55*(1.-ox)+vec3(0.,gy*.55*(1.-ox),0.)+tn*(1.-ox)*.35);
    float lz=.22+1.15*pow(max(0.,dot(n*uM,normalize(vec3(-.42,.25,.87)))),1.4);
    lz*=1.+dot(vec2(gx,gy),vec2(-.7,.7))*1.3;
    vec3 papel=pa*lz+cuarto(w)*F*.18+uC[1]*pa*.16*(smoothstep(.10,0.,min(ea,1.-ea))+.5*smoothstep(.10,.0,uv.y));
    vec3 oro=vec3(1.,.66,.26)*(.10+cuarto(reflect(r,normalize(n+tn*(texture(uRui,uv*3.).x-.5)*.16))*uM)*.55);
    col=mix(oro,papel,ox);
    float fil=uF2.w<.995?smoothstep(.05,0.,uF2.w-ea):0.; col=mix(col,pa*1.5,fil*.6);  // la orilla que se va pegando
    return vec4(col*cub,cub);
  }

  vec3 d1=boca?r:refract(r,nn,.6667),Q=P,no=n; bool ad=boca; vec2 k; vec3 ni;
  if(!boca&&cil(P,d1,RI,BA,H+60.,k,ni)&&k.y>.02){ Q=P+d1*max(k.x,0.); no=ni; ad=true; }
  if(ad){
    float z=alt(Q.xz); bool li=Q.y<z; vec3 d2=boca?r:refract(d1,no,1.5/(li?1.36:1.));
    if(dot(d2,d2)<.1) col=cuarto(reflect(d1,no)*uM)*.25+uC[0]*.05;
    else{
      vec2 ko; vec3 nx; float te=0.; if(cil(Q+d2*.03,d2,RI,BA,H,ko,nx)) te=ko.y;
      vec3 E=Q+d2*te; float f0=Q.y-z,f1=E.y-alt(E.xz),L=li?te:0.,cr=0.;
      if(f0*f1<0.){ float g=f0/(f0-f1); L=li?te*g:te*(1.-g); cr=1.; }
      vec3 nE=E.y<BA+.05?vec3(0.,-1.,0.):normalize(vec3(E.x,0.,E.z)),d3=refract(d2,-nE,E.y<alt(E.xz)?1.36:1.);
      col=dot(d3,d3)<.1?uC[1]*.35+uC[0]*.10:atras(E,d3);
      // el color se come la luz según lo que cruzó, y el perfume brilla un poco por dentro
      vec3 tr=pow(clamp(mix(uC[1],uC[0],.60),.02,1.),vec3(L/11.)); float hondo=clamp((z-Q.y)/max(8.,z-BA),0.,1.);
      float orilla=smoothstep(.55,1.,abs(dot(Q.xz,vec2(uM[0][0],uM[0][2])))/RI);
      col=col*tr+(1.-exp(-L/7.))*mix(uC[0]*.60,uC[1]*.55,smoothstep(0.,1.,hondo))*(.70+.55*orilla);
      col+=uC[0]*.22*(1.-exp(-L/5.))*exp(-pow((Q.y-BA-1.)/3.2,2.));                          // la luz que se junta abajo
      if(cr>0.) col=mix(col,uC[0]*1.15+.05,li?.55:.40);
      if(!boca){ col+=(uC[0]*.8+.12)*exp(-pow((Q.y-z)/.26,2.));                                 // la orilla del líquido
        float es=uF4.z; if(es>.02){ float b=smoothstep(z-.2,z+.05,Q.y)*smoothstep(z+es+.3,z+es*.6,Q.y); col=mix(col,uC[0]*.75+vec3(.30,.27,.22)+.12*azar(floor(vec2(atan(Q.x,Q.z)*26.,Q.y*5.))),b*.8); } }
      // la bomba y el tubito
      if(tapa){
        float da=abs(Q.x*d2.z-Q.z*d2.x)/length(d2.xz),tc=-dot(Q.xz,d2.xz)/dot(d2.xz,d2.xz),yc=Q.y+d2.y*tc;
        if(da<2.7&&yc>H-9.+TT&&yc<H+TT){ float s=sqrt(max(0.,1.-da*da/7.3)); col=mix(col,vec3(.42,.40,.36)*(.20+.75*s)*(.74+.26*sin(yc*3.6)),yc>H-6.+TT?.86:.62); }
        else if(da<.95&&yc>3.6+TT&&yc<H+TT) col=mix(col,uC[0]*.7+.10,.14+.62*smoothstep(.45,.9,da));
      }
      // el chorro adentro
      if(uF3.y>0.){ float da=abs(Q.x*d2.z-Q.z*d2.x)/length(d2.xz),tc=-dot(Q.xz,d2.xz)/dot(d2.xz,d2.xz),yc=Q.y+d2.y*tc;
        if(da<uF3.y&&yc>z-.6) col=mix(uC[1],uC[0],.75)*1.1+vec3(.8,.75,.6)*smoothstep(.5,.1,abs(da/uF3.y-.45)); }
    }
  }else{
    // puro vidrio: la orilla y la base gruesa
    vec2 ko; vec3 nx; float te=t.y; if(cil(P+d1*.02,d1,RE,0.,H,ko,nx)) te=ko.y;
    vec3 E=P+d1*te,nE=E.y<.05?vec3(0.,-1.,0.):normalize(vec3(E.x,0.,E.z)),d3=refract(d1,-nE,1.5);
    col=dot(d3,d3)<.1?cuarto(reflect(d1,-nE)*uM)*.22+uC[0]*.16*step(P.y,uF1.x):atras(E,d3)*.92;
    if(P.y<BA+1.) col+=uC[0]*.34*smoothstep(0.,1.,sin(clamp(P.y/BA,0.,1.)*3.14))+vec3(1.,.95,.85)*.10*exp(-pow((P.y-.7)*2.6,2.));
    if(n.y>.5) col+=vec3(.55,.5,.42);
  }
  // 3, 5 y 10 ml grabados
  if(uF3.x>0.&&n.y<.5) for(int i=0;i<3;i++){ float m=i==0?3.:i==1?5.:10.,y=abs(P.y-BA-m*ML); if(y<.24&&an>.42&&an<1.12) col=mix(col,vec3(.95,.74,.40)*(.55+cuarto(w)*.08),uF3.x); }
  col=mix(col,cuarto(w),F*(.45+.65*smoothstep(0.,1.,P.y/H)))+cuarto(w)*.006;
  return vec4(col*cub,cub);
}
uniform float uCrudo;    // 1: la salida se vuelve a leer (hay vapor o grieta encima)
void main(){
  vec4 s=vec4(0.);
  for(int i=0;i<uMu;i++){
    vec2 j=uMu==1?vec2(0.):uMu==2?(i==0?vec2(-.25,.25):vec2(.25,-.25)):vec2(float(i%2)-.5,float(i/2)-.5)*.5+vec2(float(i/2)-.5,.5-float(i%2))*.22;
    s+=traza(gl_FragCoord.xy+j);
  }
  s/=float(uMu); if(s.a<.002) discard;
  vec3 c=s.rgb/s.a; c=uCrudo>.5?cod(c):revela(c);
  sale=vec4(c*s.a,s.a)*uF3.z;
}`

/** Una gota que escurre por el vidrio de enfrente: una lupa que ve todo de cabeza. */
export const ESCURRE = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 vP; out vec4 sale; uniform sampler2D uEs; uniform vec2 uR; uniform vec4 uG,uG2; uniform vec3 uCo; uniform float uCrudo;
vec3 cod(vec3 c){ c=max(c,0.); return sqrt(c/(1.+c)); } vec3 dec(vec3 e){ e=min(e*e,.985); return e/(1.-e); }
vec3 revela(vec3 c){ c=max(c,0.); c=c*(1.+c*.12)/(1.+c*.52); return pow(c,vec3(1./2.2)); }
void main(){
  vec2 p=(vP-.5)*2.4; p.y-=.1; float co=mix(1.,.62,smoothstep(0.,1.2,p.y)*uG2.x); vec2 n=vec2(p.x/co,p.y/(1.+.55*uG2.x*step(0.,p.y))); float l=length(n);
  float a=smoothstep(1.,.90,l); if(a<=0.) discard;
  vec2 uv=(gl_FragCoord.xy-n*uG.z*uR.y*(1.6-.6*l)*1.5)/uR; vec3 c=dec(texture(uEs,clamp(uv,0.,1.)).rgb);
  c=c*mix(vec3(1.),uCo,.35)*(1.05-.50*pow(l,4.))+uCo*.05;
  c+=vec3(1.,.96,.9)*(1.1*smoothstep(.26,.05,length(n-vec2(-.38,.44)))+.30*smoothstep(.6,.92,l)*smoothstep(.1,-.7,n.y));
  c=uCrudo>.5?cod(c):revela(c); a*=uG.w; sale=vec4(c*a,a);
}`
