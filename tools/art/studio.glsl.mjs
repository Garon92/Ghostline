// A small path tracer for distance fields. Every picture is one still life on a wet floor at three in the morning.
export const vert = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }`
export const frag = (scene, o = {}) => `#version 300 es
precision highp float; precision highp int;
uniform vec2 R; uniform int F; uniform vec3 C1, C2, C3; uniform sampler2D P;
out vec4 O;
uint sd;
float rnd(){ sd = sd*747796405u + 2891336453u; uint w = ((sd >> ((sd >> 28u) + 4u)) ^ sd) * 277803737u; return float((w >> 22u) ^ w) / 4294967295.; }
float D; int I; float E; int EI;
void add(float d, int id){ if (d < D) { D = d; I = id; } if (id >= 40 && d < E) { E = d; EI = id; } }
const float PI = 3.14159265;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c,-s,s,c); }
float h1(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return .5*noise(p)+.25*noise(p*2.03)+.125*noise(p*4.1)+.0625*noise(p*8.2); }
float sph(vec3 p, float r){ return length(p)-r; }
float box(vec3 p, vec3 b, float r){ vec3 q = abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float cyl(vec3 p, float r, float h, float b){ vec2 d = vec2(length(p.xz)-r+b, abs(p.y)-h+b); return min(max(d.x,d.y),0.)+length(max(d,0.))-b; }
float tor(vec3 p, float R1, float r){ return length(vec2(length(p.xz)-R1,p.y))-r; }
float cap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p-a, ba = b-a; float h = clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
float cone(vec3 p, vec3 a, vec3 b, float ra, float rb){ vec3 pa = p-a, ba = b-a; float h = clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return (length(pa-ba*h)-mix(ra,rb,h))*.8; }
float ell(vec3 p, vec3 r){ float k0 = length(p/r), k1 = length(p/(r*r)); return k0*(k0-1.)/k1; }
float smin(float a, float b, float k){ float h = max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a, float b, float k){ return -smin(-a,-b,k); }
float ext(float d, float z, float h){ vec2 w = vec2(d, abs(z)-h); return min(max(w.x,w.y),0.)+length(max(w,0.)); }
float arc(vec2 p, float a, float ra, float rb){ vec2 sc = vec2(sin(a),cos(a)); p.x = abs(p.x); return (sc.y*p.x > sc.x*p.y ? length(p-sc*ra) : abs(length(p)-ra))-rb; }
float rb2(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return min(max(q.x,q.y),0.)+length(max(q,0.))-r; }
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p-a, ba = b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
float tri(vec2 p, vec2 a, vec2 b, vec2 c){ vec2 e0 = b-a, e1 = c-b, e2 = a-c, v0 = p-a, v1 = p-b, v2 = p-c;
  vec2 q0 = v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.), q1 = v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.), q2 = v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.); float s = sign(e0.x*e2.y-e0.y*e2.x);
  vec2 d = min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x))); return -sqrt(d.x)*sign(d.y); }
float hex2(vec2 p, float r){ const vec3 k = vec3(-.8660254,.5,.5773503); p = abs(p); p -= 2.*min(dot(k.xy,p),0.)*k.xy; p -= vec2(clamp(p.x,-k.z*r,k.z*r),r); return length(p)*sign(p.y); }
float bez(vec3 p, vec3 a, vec3 b, vec3 c, float r){ float d = 1e3; vec3 o = a; for (int i = 1; i <= 9; i++){ float t = float(i)/9.; vec3 q = mix(mix(a,b,t),mix(b,c,t),t); vec3 pa = p-o, ba = q-o; d = min(d,length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))); o = q; } return d-r; }
float helix(vec3 p, float R1, float r, float pitch){ float a = atan(p.z,p.x); float y = p.y-pitch*a/6.2831853; y -= pitch*round(y/pitch); return length(vec2(length(p.xz)-R1,y))-r; }
float gear(vec2 p, float r, float n, float t){ float a = atan(p.y,p.x); return length(p)-r-t*smoothstep(-.35,.35,sin(a*n)); }
vec2 pol(vec2 p, float n){ float a = 2.*PI/n, g = atan(p.y,p.x)+a*.5; g = mod(g,a)-a*.5; return length(p)*vec2(cos(g),sin(g)); }
${scene}
void field(vec3 p){ D = 1e3; I = 0; E = 1e3; EI = 40;
  scene(p);
  float g = p.y + (${o.flat ? '0.' : '.012*(noise(vec3(p.xz*2.2,1.))-.5)'});
  if (g < D) { D = g; I = 1; } }
vec3 grad(vec3 p){ vec2 e = vec2(1,-1)*.0006; vec3 n = vec3(0);
  field(p+e.xyy); n += e.xyy*D; field(p+e.yyx); n += e.yyx*D; field(p+e.yxy); n += e.yxy*D; field(p+e.xxx); n += e.xxx*D; return normalize(n); }
struct Mat { vec3 c; float r; float m; vec3 e; };
Mat mat(int id, vec3 p){
  Mat m = Mat(vec3(.05),.4,0.,vec3(0));
  if (id == 1) { float w = smoothstep(.42,.62,fbm(vec3(p.xz*.9,3.))); m.c = vec3(.028,.032,.04); m.r = mix(.03,.34,w); m.m = .25; }
  else if (id == 10) { m.c = vec3(.34,.36,.4); m.r = .28; m.m = 1.; }          // steel
  else if (id == 11) { m.c = vec3(.07,.075,.09); m.r = .36; m.m = .9; }        // gunmetal
  else if (id == 12) { m.c = vec3(.85,.62,.32); m.r = .25; m.m = 1.; }         // brass
  else if (id == 20) { m.c = vec3(.72,.7,.66); m.r = .5; }                     // ceramic, paper, bone
  else if (id == 21) { m.c = vec3(.035,.036,.042); m.r = .75; }                // cloth, rubber
  else if (id == 22) { m.c = vec3(.02,.022,.03); m.r = .12; }                  // black lacquer
  else if (id == 23) { m.c = mix(vec3(.1),C1,.75)*.8; m.r = .35; }             // enamel in the colour of the picture
  else if (id == 24) { m.c = vec3(.26,.15,.085); m.r = .55; }                  // wood, leather
  else if (id == 25) { m.c = vec3(.55,.06,.05); m.r = .35; }                   // red enamel
  else if (id == 26) { m.c = vec3(.2,.21,.23)*(.6+.8*fbm(p*3.)); m.r = .8; }   // concrete
  else if (id == 27) { m.c = vec3(.09,.2,.1); m.r = .6; }                      // plants
  else if (id == 40) m.e = C1*7.;
  else if (id == 41) m.e = C2*7.;
  else if (id == 42) m.e = vec3(1.,.92,.8)*6.;
  else if (id == 43) m.e = C1*2.2;
  else if (id == 44) m.e = vec3(1.,.42,.1)*7.;
  return m; }
// Two coloured panels behind, one small cold window above the camera.
float panel(vec3 d, vec3 c, float a, float b){ vec3 u = normalize(cross(c,vec3(0,1,0))), v = cross(u,c); float z = dot(d,c); if (z <= 0.) return 0.;
  vec2 q = vec2(dot(d,u),dot(d,v))/z; return smoothstep(a,a*.6,abs(q.x))*smoothstep(b,b*.6,abs(q.y)); }
vec3 sky(vec3 d){ vec3 c = vec3(.004,.006,.01);
  c += C1*11.*panel(d,normalize(vec3(-1.,.42,-.75)),.55,.8);
  c += C2*8.5*panel(d,normalize(vec3(1.15,.3,-.55)),.3,.9);
  c += C3*1.9*panel(d,normalize(vec3(.45,1.,.8)),.5,.4);
  return c; }
vec3 back(vec3 d){ // blurred city far behind
  vec3 c = mix(vec3(.004,.006,.011), C1*.045, smoothstep(.22,-.02,abs(d.y+.03))*smoothstep(.75,.0,abs(d.x+.1)));
  for (int k = 0; k < 16; k++){ float f = float(k)+float(${o.seed ?? 1})*17.; vec2 q = vec2(h1(vec3(f,1.,2.))-.5, h1(vec3(f,5.,1.))*.2-.045)*vec2(1.,1.); float r = .011+.02*h1(vec3(f,9.,3.));
    float s = smoothstep(r,r*.72,length(d.xy/-d.z-q)); vec3 cc = h1(vec3(f,3.,7.)) < .5 ? C1 : (h1(vec3(f,3.,7.)) < .8 ? C2 : vec3(1.,.7,.4)); c += cc*s*(.05+.16*h1(vec3(f,2.,2.))); }
  return c; }
bool march(inout vec3 p, vec3 d, float far, bool first, inout vec3 glow){
  float t = 0.; vec3 o = p;
  for (int i = 0; i < 150; i++){ p = o+d*t; field(p);
    if (first && E < 1.2) { Mat g = mat(EI,p); glow += g.e*.0022/(.012+E*E*3.)*min(D,.12); }
    if (D < .0007*(1.+t*.4)) return true; t += D*${o.slow ?? '.85'}; if (t > far) break; }
  return false; }
vec3 hemi(vec3 n){ float a = 6.2831853*rnd(), z = 2.*rnd()-1.; return normalize(n+vec3(sqrt(max(0.,1.-z*z))*vec2(cos(a),sin(a)),z)*.999); }
void main(){
  sd = uint(gl_FragCoord.x)*1973u + uint(gl_FragCoord.y)*9277u + uint(F)*26699u | 1u; rnd(); rnd();
  vec2 u = (gl_FragCoord.xy + vec2(rnd(),rnd()) - .5*R)/R.y;
  vec3 ro = vec3(${o.eye ?? '0.,1.15,6.4'}), ta = vec3(${o.at ?? '0.,1.13,0.'});
  vec3 w = normalize(ta-ro), r = normalize(cross(w,vec3(0,1,0))), v = cross(r,w);
  float fl = ${o.lens ?? '2.35'};
  vec3 rd = normalize(u.x*r+u.y*v+fl*w);
  float foc = length(ta-ro); float a = 6.2831853*rnd(), q = sqrt(rnd())*${o.blur ?? '.05'}; vec3 fp = ro+rd*foc/dot(rd,w); ro += (r*cos(a)+v*sin(a))*q; rd = normalize(fp-ro);
  vec3 col = vec3(0), thr = vec3(1), glow = vec3(0); vec3 p = ro; vec3 d = rd; vec3 hit0 = ro+rd*14.;
  // Light in the mist: one lamp above, its beam sampled once per path.
  for (int b = 0; b < 5; b++){
    vec3 from = p; bool ok = march(p,d,16.,b==0,glow);
    if (b == 0) hit0 = ok ? p : ro+rd*14.;
    if (!ok) { col += thr*(b==0 ? back(d) : sky(d)); break; }
    int id = I; vec3 n = grad(p); if (dot(n,d) > 0.) n = -n; Mat m = mat(id,p);
    col += thr*m.e*(b==0 ? .55 : 1.); if (id >= 40) break;
    float fre = pow(1.-max(0.,dot(-d,n)),5.);
    vec3 f0 = mix(vec3(.05),m.c,m.m); vec3 ks = f0+(1.-f0)*fre; float pr = clamp(max(ks.x,max(ks.y,ks.z)),.08,1.);
    p += n*.003;
    if (rnd() < pr) { vec3 h = reflect(d,n); d = normalize(h+m.r*m.r*(hemi(n)*1.1)); if (dot(d,n) <= 0.) d = hemi(n); thr *= ks/pr; }
    else { if (m.m > .95) break; d = hemi(n); thr *= m.c*(1.-m.m)/(1.-pr); }
    if (max(thr.x,max(thr.y,thr.z)) < .02) break;
  }
  { float L = min(length(hit0-ro),11.); float t = L*rnd(); vec3 x = ro+rd*t; vec3 lp = vec3(-1.4,5.2,-1.6); vec3 l = lp-x; float dl = length(l); l /= dl;
    float beam = smoothstep(.9,.985,dot(-l,normalize(vec3(.27,-1.,.3)))); if (beam > 0.) { vec3 y = x; vec3 no = vec3(0); bool sh = march(y,l,dl,false,no); if (!sh) col += mix(C1,vec3(.7,.85,1.),.25)*beam*L*.0085*(.25+1.5*smoothstep(.3,.7,fbm(x*1.6)))*6./(1.+dl*dl*.2); } }
  col += glow; if (any(isnan(col)) || any(isinf(col))) col = vec3(0); col = min(col,vec3(14.));
  O = vec4(col,1.)+texelFetch(P,ivec2(gl_FragCoord.xy),0);
}`
export const post = `#version 300 es
precision highp float; uniform sampler2D P; uniform vec2 R; uniform float S; out vec4 O;
vec3 tone(vec3 x){ x *= S; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 raw(vec2 u){ vec4 c = texture(P,u); return c.rgb/max(c.a,1.); }
// The last grains of noise go, the edges stay.
vec3 at(vec2 u){ vec3 c = sqrt(raw(u)); vec3 s = vec3(0.); float w = 0.; for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { vec2 o = vec2(i,j); vec3 k = sqrt(raw(u+o/R)); vec3 d = k-c; float g = exp(-dot(o,o)*.22-dot(d,d)*70.); s += k*k*g; w += g; } return s/w; }
void main(){ vec2 u = gl_FragCoord.xy/R, c = u-.5; vec2 k = c*.0022*(1.+dot(c,c)*4.);
  vec3 x = vec3(at(u+k).r,at(u).g,at(u-k).b); vec3 b = vec3(0); float w = 0.;
  for (int i = -7; i <= 7; i++) for (int j = -7; j <= 7; j++) { vec2 o = vec2(i,j); float g = exp(-dot(o,o)*.045); b += max(at(u+o*3.2/R)-.55,0.)*g; w += g; }
  x += b/w*.75; x *= 1.-dot(c,c)*.75; x = tone(x); x = pow(x,vec3(.4545)); x += (h(gl_FragCoord.xy)-.5)*.022; O = vec4(x,1.); }`
