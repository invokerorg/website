// Three bodies of pigment: research, engineering and growth. They mix like inks where they overlap.
// Each canvas lists its active bodies in data-bodies, e.g. "research growth".
const NAMES = ['research', 'engineering', 'growth'];
const FRAG = `
precision highp float;
uniform vec2 size; uniform float time; uniform vec3 on; uniform vec2 centre; uniform float scale; uniform vec2 pointer;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return .6*noise(p)+.3*noise(p*2.03+7.1)+.1*noise(p*4.1+3.7); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
// One body: a stack of translucent sheets. x = pigment, y = distance inside the outer edge.
vec2 body(vec2 p, vec2 c, float angle, float seed, float grow){
  vec2 q=rot(angle)*(p-c);
  vec2 drift=vec2(fbm(q*1.15+seed+time*.045),fbm(q*1.15+seed+19.+time*.038))-.5;
  q+=.42*drift;
  q.y+=.13*sin(q.x*2.7+seed+time*.1);
  float r=length(q*vec2(.74,1.36));
  float inside=.66*grow-r;
  float px=1.6/(min(size.x,size.y)*scale);
  float lean=(noise(q*1.9+seed*2.3+time*.03)-.5)+q.x*.55;
  float d=0.;
  for(int k=0;k<12;k++){
    float f=float(k);
    float e=inside-f*(.043+.05*lean);
    float sheet=smoothstep(0.,px,e);
    d+=sheet*(.095+.16*exp(-max(e,0.)*24.));   // each sheet is darkest along its own cut edge
  }
  return vec2(min(d,.86)*smoothstep(.0,.25,grow), inside);
}
void main(){
  vec2 p=(gl_FragCoord.xy-size*centre)/(min(size.x,size.y)*scale);
  p+=pointer*.04;
  float t=time*.09;
  float spread=.25+.03*sin(time*.11);
  vec2 a=body(p,spread*vec2(cos(t+2.2),sin(t+2.2)),.75+.1*sin(t),1.3,on.x);
  vec2 b=body(p,spread*vec2(cos(t+4.2),sin(t+4.2)),-.35+.12*cos(t*.8),5.9,on.y);
  vec2 c=body(p,spread*vec2(cos(t+.2),sin(t+.2)),1.75+.1*sin(t*1.2),11.4,on.z);
  vec3 paper=vec3(.925,.929,.965);
  vec3 col=paper;
  col*=mix(vec3(1.),vec3(.0,.60,.97),a.x);
  col*=mix(vec3(1.),vec3(.36,.16,.84),b.x);
  col*=mix(vec3(1.),vec3(.98,.08,.44),c.x);
  col+=(hash(gl_FragCoord.xy+fract(time))-.5)*.035*clamp(a.x+b.x+c.x,0.,1.);
  gl_FragColor=vec4(col,1.);
}`;

const calm = matchMedia('(prefers-reduced-motion: reduce)');

function start(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(program); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'p');
  const place = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(place); gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['size', 'time', 'on', 'centre', 'scale', 'pointer'].map((n) => [n, gl.getUniformLocation(program, n)]));

  const target = () => NAMES.map((n) => (canvas.dataset.bodies.includes(n) ? 1 : 0));
  let now = calm.matches ? target() : [0, 0, 0];
  let pointer = [0, 0], aim = [0, 0];
  let clock = 14, last = 0, frame = 0, visible = true;

  const draw = () => {
    const style = getComputedStyle(canvas);
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(u.size, w, h); gl.uniform1f(u.time, clock); gl.uniform3fv(u.on, now);
    gl.uniform2f(u.centre, parseFloat(style.getPropertyValue('--x')) || .5, parseFloat(style.getPropertyValue('--y')) || .5);
    gl.uniform1f(u.scale, parseFloat(style.getPropertyValue('--scale')) || 1);
    gl.uniform2fv(u.pointer, pointer);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const tick = (ms) => {
    const dt = Math.min((ms - (last || ms)) / 1000, .05); last = ms; clock += dt;
    now = now.map((v, i) => v + (target()[i] - v) * (1 - Math.exp(-dt * 2.6)));
    pointer = pointer.map((v, i) => v + (aim[i] - v) * (1 - Math.exp(-dt * 2)));
    draw();
    frame = requestAnimationFrame(tick);
  };
  const run = () => {
    cancelAnimationFrame(frame); last = 0;
    if (calm.matches) { now = target(); draw(); } else if (visible && !document.hidden) frame = requestAnimationFrame(tick);
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(canvas);
  new MutationObserver(() => { if (calm.matches) run(); }).observe(canvas, { attributeFilter: ['data-bodies'] });
  document.addEventListener('visibilitychange', run);
  calm.addEventListener('change', run);
  addEventListener('resize', () => { if (calm.matches) run(); });
  canvas.parentElement.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    aim = [(e.clientX - r.left) / r.width - .5, .5 - (e.clientY - r.top) / r.height];
  });
  canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(frame); canvas.classList.remove('live'); });
  canvas.classList.add('live');
  run();
}
document.querySelectorAll('canvas[data-bodies]').forEach((c) => { try { start(c); } catch { /* the still image in CSS remains */ } });

// Home page: choose which disciplines are in the mix.
const mixer = document.querySelector('#mixer');
if (mixer) {
  const OUTCOMES = {
    'research': ['A clear answer', 'We test whether an idea holds up, technically and commercially, before you pay to build it.', 'Start a brief', 'contact/'],
    'engineering': ['Working software', 'We design, build and run the product, agent or system you have already decided on.', 'See the product build offer', 'start/product-build/'],
    'growth': ['More from what you have', 'We find where customers drop off, then improve the offer, the pages and the follow-up.', 'See the lead generation offer', 'start/lead-generation/'],
    'research engineering': ['A prototype people can try', 'We turn a new model, agent or protocol into something you can put in front of users.', 'See the AI agent offer', 'start/ai-agent/'],
    'engineering growth': ['A sales system', 'We build the path from first enquiry to payment, then measure it and keep improving it.', 'See the enquiry-to-payment offer', 'small-business/'],
    'research growth': ['A sharper offer', 'We study customers and unit economics to work out what to sell, to whom and at what price.', 'See the landing page offer', 'start/landing-page/'],
    'research engineering growth': ['A product with a business behind it', 'We take it from open question to working product to paying customers, as one team.', 'Start a brief', 'contact/']
  };
  const canvas = document.querySelector('#field');
  const boxes = [...mixer.querySelectorAll('input')];
  const update = (event) => {
    if (!boxes.some((b) => b.checked)) event.target.checked = true; // Something always stays in the mix.
    const key = boxes.filter((b) => b.checked).map((b) => b.value).join(' ');
    canvas.dataset.bodies = key;
    document.querySelector('#mix-name').textContent = OUTCOMES[key][0];
    document.querySelector('#mix-text').textContent = OUTCOMES[key][1];
    const link = document.querySelector('#mix-link');
    [link.textContent, link.href] = OUTCOMES[key].slice(2);
  };
  mixer.addEventListener('change', update);
  boxes.forEach((b) => { b.checked = true; });
}
