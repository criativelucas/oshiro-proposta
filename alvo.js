// A câmera do filme. Cada foto é um plano em perspectiva que a câmera rodeia; duas fotos por vez, com uma passagem entre elas.
// Na abertura, o "O" do título é o alvo da Targo: cinco discos, e a câmera entra por ele.
export const RHO = [1, .811, .613, .419, .216]; // raios medidos no logo, de fora para dentro
export const PASSA = { nada: 0, mergulho: 1, chicote: 2, etiqueta: 3, corte: 4, agulha: 5 };

const VERT = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FRAG = `#version 300 es
precision highp float;
uniform vec2 R,O,cA,cB,dir;uniform vec4 fA,fB,gA,gB,mA,mB,borra;uniform float rr[5],T,solto,aneis,t,luz,agulha,texel;uniform int tipo;
uniform sampler2D tA,tB,tE;out vec4 o;
// f: centro na foto, tamanho, espelho | g: giro em volta (y, x, z), aproximação | m: arrasto, cor da sala, objeto que gira | c: ponto da tela, lado do texto vem em gl
uniform vec2 lado;
const vec3 AM=vec3(1.,.867,0.),VM=vec3(.843,.098,.125);
float ruido(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
mat2 gira(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float perto(vec2 p,vec2 b){return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.));}
vec3 le(sampler2D s,vec2 uv,float l){float fora=length(max(abs(uv-.5)-.496,0.));l=max(l,fora>0.?log2(1.+fora*900.):0.);return textureLod(s,clamp(uv,.004,.996),l).rgb;}
vec3 plano(sampler2D s,vec2 p,vec4 f,vec4 g,vec4 m,float l0){
  const float D=1.7;vec3 r=vec3(p,D),X=vec3(1.,0.,0.),Y=vec3(0.,1.,0.),N=vec3(0.,0.,1.);
  mat3 gy=mat3(cos(g.x),0.,-sin(g.x),0.,1.,0.,sin(g.x),0.,cos(g.x)),gx=mat3(1.,0.,0.,0.,cos(g.y),sin(g.y),0.,-sin(g.y),cos(g.y));mat3 M=gy*gx;X=M*X;Y=M*Y;N=M*N;
  float k=D*N.z/max(dot(r,N),.12);vec3 P=r*k-vec3(0.,0.,D);vec2 q=gira(g.z)*vec2(dot(P,X),dot(P,Y))/(f.z*g.w)+m.xy;
  float rq=length(q);bool roda=false;vec2 q0=q;
  if(m.w>.5&&m.w<1.5&&rq<.334&&rq>.078&&min(perto(q,vec2(-.235,.394)),perto(q,vec2(.24,.394)))>.012){q=gira(agulha)*q;roda=true;}
  if(m.w>1.5&&rq<.312)q=gira(agulha)*q;
  vec2 e=vec2(f.w/1.7917,1.);float l=max(0.,l0+log2(texel/(f.z*g.w)*max(k,.4)));vec3 c=le(s,f.xy+q*e,l);
  if(roda)c+=le(s,f.xy+q0*e,3.6)-le(s,f.xy+q*e,3.6); // só os raios giram: sombra e luz ficam
  return c;}
vec3 sala(sampler2D s,vec2 pt,vec2 c0,vec4 f,vec4 g,vec4 m,float ld){
  vec2 p=pt-c0;vec3 c=vec3(0.);float forca=length(borra);int n=forca>.015?8:1;
  float grao=ruido(gl_FragCoord.xy*1.3+7.)-.5;for(int i=0;i<n;i++){float e=n==1?0.:(float(i)+.5+grao)/float(n)-.5;vec2 q=p+borra.xy*e+p*borra.z*e;q=gira(borra.w*e)*q;c+=plano(s,q,f,g,m,n==1?0.:1.);}
  c/=float(n);float y=dot(c,vec3(.3,.59,.11));
  if(m.z<.5){vec3 v=y<.7?mix(vec3(.20,.07,0.),AM,smoothstep(.02,.66,y)):mix(AM,vec3(1.,.93,.42),smoothstep(.72,1.,y));c=mix(c,v,.86);}
  // o lado do texto fica limpo
  vec2 u=gl_FragCoord.xy/R;float w=ld>1.5?1.-smoothstep(.34,.56,u.y):ld>0.?smoothstep(.42,.68,u.x):1.-smoothstep(.32,.58,u.x);
  c=mix(c,m.z<.5?AM:m.z<1.5?vec3(.006):vec3(.13,.006,.012),w*(m.z<.5?.9:m.z<1.5?.86:.62));
  float v=smoothstep(.45,1.2,length(p));return c*(m.z<.5?mix(vec3(1.),vec3(.98,.85,.55),v*(1.-w)):vec3(1.-.4*v));}
void main(){
  vec2 tela=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R.y,asp=vec2(R.x/R.y,1.),pc=tela-asp*.5;float px=1./R.y,al=1.;vec3 c;
  #define A sala(tA,tela,cA,fA,gA,mA,lado.x)
  #define B sala(tB,tela,cB,fB,gB,mB,lado.y)
  if(tipo==0)c=A;
  else{
    float b;vec4 frente=vec4(0.);
    if(tipo==1)b=smoothstep(0.,.45,t*2.1-length(tela-cA));
    else if(tipo==2){float x=dot(pc,dir),x1=dot(asp*.5,abs(dir))+.5;b=smoothstep(-.5,.5,x-mix(x1,-x1,t));}
    else if(tipo==3){float xc=mix(asp.x*.5+1.2,-asp.x*.5-1.2,t),r=1.12;vec2 q=pc-vec2(xc,.12*sin(t*3.));float d=length(q);b=step(xc,pc.x);
      if(d<r+.02){vec2 z=gira((t-.5)*1.4)*q/r*.309;frente=vec4(textureLod(tE,vec2(.5,.505)+z/vec2(1.7917,1.),3.2).rgb*(.55+.45*smoothstep(-1.,1.,(q.x*.6-q.y)/r)),1.-smoothstep(r-.05,r+.02,d));}}
    else if(tipo==4)b=smoothstep(.40,.60,t);
    else{vec2 q=tela-cA;float a0=-.945,a=fract((atan(q.y,q.x)-a0)/6.28318);b=1.-smoothstep(t-.002,t+.002,a);if(t>.999)b=1.;
      vec2 n=vec2(cos(a0+6.28318*t),sin(a0+6.28318*t));float l=dot(q,n),h=dot(q,vec2(-n.y,n.x)),w=l>0.?.055*(1.-l/2.1):.055*(1.+l/.46);
      frente=vec4(h>0.?vec3(1.,.90,.22):vec3(.80,.62,0.),(1.-smoothstep(w-px*2.,w,abs(h)))*step(-.46,l)*smoothstep(0.,.03,t)*smoothstep(1.,.97,t));}
    c=b<.004?A:b>.996?B:mix(A,B,b);c=mix(c,frente.rgb,frente.a);}
  // a abertura: por dentro do "O"
  float d=length(tela-O),e0=(rr[0]-d)/px,w0=.05*rr[0]*solto;if(e0<=0.){o=vec4(0.);return;}al=min(e0,1.);c=mix(AM,c,solto);
  if(rr[0]<4.&&rr[0]-w0-d<0.)c=mix(vec3(.62,.36,0.),vec3(1.,.9,.18),.5+.5*dot(normalize(tela-O),vec2(.41,.91)));
  for(int j=1;j<5;j++)c=mix(c,j==4?VM:j==2?AM:vec3(.008),clamp((rr[j]-d)/px,0.,1.)*aneis);
  c+=(ruido(gl_FragCoord.xy+fract(T)*61.)-.5)*.05*solto;o=vec4(clamp(c*luz,0.,1.)*al,al);}`;

export async function criarAlvo(tela, fotos) {
  const g = tela.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!g) throw Error('sem WebGL2');
  const monta = (tipo, src) => { const s = g.createShader(tipo); g.shaderSource(s, src); g.compileShader(s); return s; };
  const prog = g.createProgram(), frag = monta(g.FRAGMENT_SHADER, FRAG); g.attachShader(prog, monta(g.VERTEX_SHADER, VERT)); g.attachShader(prog, frag); g.linkProgram(prog);
  // compila sem travar a página, onde o navegador deixa
  const par = g.getExtension('KHR_parallel_shader_compile'); while (par && !g.isContextLost() && !g.getProgramParameter(prog, par.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 16));
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) throw Error(g.getShaderInfoLog(frag) || g.getProgramInfoLog(prog) || 'WebGL perdido'); g.useProgram(prog);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const a = g.getAttribLocation(prog, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  const u = new Proxy({}, { get: (o, n) => o[n] ??= g.getUniformLocation(prog, n) }), CHAPADA = [[255, 221, 0], [4, 4, 4], [90, 8, 12]];
  const tex = fotos.map(({ img, cor }) => {
    const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, 1, 1, 0, g.RGB, g.UNSIGNED_BYTE, new Uint8Array(CHAPADA[cor])); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    const im = new Image(); im.onload = () => { g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); }; im.src = `arte/${img}.webp`; return t;
  });
  g.uniform1i(u.tA, 0); g.uniform1i(u.tB, 1); g.uniform1i(u.tE, 2);
  let dpr = Math.min(devicePixelRatio || 1, 1.6), lentos = 0; const liga = (n, t) => { g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, t); };
  const alvo = {
    mede() { tela.width = Math.round(tela.clientWidth * dpr); tela.height = Math.round(tela.clientHeight * dpr); g.viewport(0, 0, tela.width, tela.height); },
    // ponytail: baixa a resolução uma vez por susto; nunca sobe de volta
    ritmo(ms) { lentos = ms > 40 && ms < 200 ? lentos + 1 : Math.max(0, lentos - 1); if (lentos > 20 && dpr > .8) { dpr *= .8; lentos = 0; alvo.mede(); } },
    desenha(e) { // medidas em alturas de tela
      liga(0, tex[e.a.i]); liga(1, tex[(e.b ?? e.a).i]); liga(2, tex[2]); g.uniform2f(u.R, tela.width, tela.height); g.uniform2f(u.O, e.x, e.y); g.uniform1fv(u['rr'], e.r);
      for (const [L, s] of [['A', e.a], ['B', e.b ?? e.a]]) { g.uniform2fv(u['c' + L], s.c); g.uniform4fv(u['f' + L], s.f); g.uniform4fv(u['g' + L], s.g); g.uniform4fv(u['m' + L], s.m); }
      g.uniform2f(u.lado, e.a.lado, (e.b ?? e.a).lado); g.uniform2fv(u.dir, e.dir); g.uniform4fv(u.borra, e.borra); g.uniform1i(u.tipo, e.b ? e.tipo : 0); for (const n of ['T', 'solto', 'aneis', 't', 'luz', 'agulha']) g.uniform1f(u[n], e[n]);
      g.uniform1f(u.texel, 768 / tela.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLES, 0, 3);
    },
  };
  alvo.mede(); return alvo;
}
