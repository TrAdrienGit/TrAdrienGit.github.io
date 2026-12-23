/**
 * WebGL2 picture of the workshop: a key light with a soft shadow, a contact shadow on the floor, woven cloth, and the
 * bare view (points and links) when the cloth is stripped.
 */
import type { Cloth, Vec3 } from '@/bll/cloth/engine';
import { basis, drawnLinks, mesh, OBJECTS, SHAPES, type Camera, type ObjectKind, type Placed } from './scene';

export interface Frame {
  camera: Camera;
  objects: Placed[];
  cloth: boolean;
  floorDisk: boolean;
  bare: boolean;
  wires: Record<ObjectKind, boolean>;
  diskWire: boolean;
  dye: Vec3;
  dark: boolean;
}

const LOOKS = {
  light: { back: [0.89, 0.852, 0.778], floor: [0.81, 0.765, 0.685], key: [1.42, 1.3, 1.12], sky: [0.4, 0.41, 0.44], ground: [0.25, 0.2, 0.15], ink: [0.16, 0.13, 0.09] },
  dark: { back: [0.082, 0.071, 0.057], floor: [0.205, 0.178, 0.14], key: [1.5, 1.3, 1.05], sky: [0.19, 0.21, 0.27], ground: [0.09, 0.065, 0.045], ink: [0.9, 0.86, 0.77] },
} as const;

const KEY: Vec3 = [-0.52, 0.74, 0.42];
const SHADOW = 1536;
const CONTACT = 192;
/** Half width of the square of floor that receives the contact shadow. */
const AREA = 2.6;

const HEAD = `#version 300 es
precision highp float;
`;
const COMMON = `${HEAD}
uniform highp sampler2DShadow shadowMap; uniform sampler2D contactMap;
uniform mat4 lightView; uniform vec3 light, eye, keyColor, sky, bounce, back;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float shadowAt(vec3 p, vec3 n){
  vec4 q=lightView*vec4(p+n*.02,1.); vec3 s=q.xyz*.5+.5;
  if(any(lessThan(s.xy,vec2(0.)))||any(greaterThan(s.xy,vec2(1.)))) return 1.;
  float turn=hash(gl_FragCoord.xy)*6.2832, sum=0.;
  for(int i=0;i<16;i++){
    float a=float(i)*2.39996+turn, r=sqrt((float(i)+.5)/16.)*.0075;
    sum+=texture(shadowMap,vec3(s.xy+vec2(cos(a),sin(a))*r,s.z-.0018));
  }
  return sum/16.;
}
float contactAt(vec3 p){
  vec2 uv=vec2(p.x,p.z)/${AREA.toFixed(1)}*.5+.5;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))) return 0.;
  return texture(contactMap,uv).r;
}
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec4 shown(vec3 c){ return vec4(pow(clamp(c,0.,1.),vec3(1./2.2))+(hash(gl_FragCoord.xy+3.)-.5)/255.,1.); }
`;

const SOLID_VERTEX = `${HEAD}
layout(location=0) in vec3 position; layout(location=1) in vec3 normal; layout(location=2) in vec2 uv;
uniform mat4 view; uniform vec3 offset;
out vec3 vPosition, vNormal; out vec2 vUv;
void main(){ vPosition=position+offset; vNormal=normal; vUv=uv; gl_Position=view*vec4(vPosition,1.); }`;

const CLOTH_FRAGMENT = `${COMMON}
in vec3 vPosition, vNormal; in vec2 vUv;
uniform vec3 dye; uniform float threads;
out vec4 color;
void main(){
  vec3 n=normalize(vNormal), v=normalize(eye-vPosition), l=normalize(light);
  float behind=0.;
  if(dot(n,v)<0.){ n=-n; behind=1.; }

  // Weave and slubs, faded out before they can shimmer.
  vec2 t=vUv*threads;
  float fade=1.-smoothstep(.2,.6,max(fwidth(t.x),fwidth(t.y)));
  vec2 wave=sin(t*6.2832);
  float over=mod(floor(t.x)+floor(t.y),2.);
  float slub=noise(vec2(vUv.x*threads*1.1,vUv.y*9.))+noise(vec2(vUv.x*11.,vUv.y*threads*1.1))-1.;
  float grain=noise(vUv*46.)-.5;
  vec3 dx=dFdx(vPosition), dy=dFdy(vPosition);
  vec2 ux=dFdx(vUv), uy=dFdy(vUv);
  vec3 tu=normalize(dx*uy.y-dy*ux.y+1e-6), tv=normalize(dy*ux.x-dx*uy.x+1e-6);
  n=normalize(n+(tu*wave.x*over+tv*wave.y*(1.-over))*.12*fade);

  vec3 base=lin(dye)*(1.+slub*.22+grain*.11+(over-.5)*.14*fade)*(1.-behind*.1);
  // Hem: a darker band folded over, with its line of stitches.
  vec2 e=min(vUv,1.-vUv); float edge=min(e.x,e.y);
  float hem=1.-smoothstep(.028,.031,edge);
  float along=e.x<e.y?vUv.y:vUv.x;
  float stitch=(1.-smoothstep(.0015,.0035,abs(edge-.022)))*step(.38,fract(along*95.));
  base*=1.-hem*.13;
  base=mix(base,base*1.6+.04,stitch*.7);

  float facing=dot(n,l);
  float wrap=clamp((facing+.28)/1.28,0.,1.);
  float lit=shadowAt(vPosition,normalize(vNormal)*(behind>0.?-1.:1.));
  float low=smoothstep(0.,.75,vPosition.y)*.45+.55;
  float grazing=1.-max(dot(n,v),0.);
  vec3 ambient=mix(bounce,sky,.5+.5*n.y)*low;
  vec3 h=normalize(l+v);
  float silk=pow(1.-pow(dot(n,h),2.),3.)*.0+pow(max(dot(n,h),0.),14.)*.05;
  // Sheen of the fibres standing on the surface, seen at grazing angles.
  vec3 sheen=(base*.9+.025)*pow(grazing,3.)*(ambient*1.1+keyColor*lit*.5);
  color=shown(base*(ambient+keyColor*wrap*wrap*mix(.14,1.,lit))+sheen+keyColor*silk*lit*(base+.15));
}`;

const OBJECT_FRAGMENT = `${COMMON}
in vec3 vPosition, vNormal; uniform vec3 offset;
out vec4 color;
void main(){
  vec3 n=normalize(vNormal), v=normalize(eye-vPosition), l=normalize(light);
  vec3 p=vPosition-offset;
  // Turned oak: rings around a slightly leaning axis.
  float r=length(p.xz-vec2(.18,-.1)+p.y*vec2(.07,.03))+noise(p.xz*3.+p.y*.8)*.09;
  float ring=pow(.5+.5*sin(r*62.),3.);
  float fibre=noise(vec2(atan(p.x,p.z)*70.,p.y*5.));
  vec3 base=lin(mix(vec3(.74,.58,.39),vec3(.56,.39,.23),ring*.65+fibre*.22));
  float lit=shadowAt(vPosition,n);
  vec3 ambient=mix(bounce,sky,.5+.5*n.y)*(smoothstep(0.,.5,vPosition.y)*.45+.55);
  float diffuse=clamp(dot(n,l),0.,1.);
  float gloss=pow(max(dot(n,normalize(l+v)),0.),40.)*.14;
  color=shown(base*(ambient+keyColor*diffuse*lit)+keyColor*gloss*lit);
}`;

const FLOOR_VERTEX = `${HEAD}
uniform mat4 view; out vec3 vPosition;
void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*60.-30.; vPosition=vec3(p.x,0.,p.y); gl_Position=view*vec4(vPosition,1.); }`;

const FLOOR_FRAGMENT = `${COMMON}
in vec3 vPosition; uniform vec3 floorColor; uniform float disk;
out vec4 color;
void main(){
  vec3 up=vec3(0.,1.,0.), l=normalize(light);
  float r=length(vPosition.xz);
  float plaster=(noise(vPosition.xz*9.)-.5)*.045+(noise(vPosition.xz*1.6)-.5)*.05;
  vec3 base=lin(floorColor)*(1.+plaster);
  // The round mat of the original scene: a felt, a shade darker.
  float mat=disk*(1.-smoothstep(2.28,2.29,r));
  float felt=(noise(vPosition.xz*60.)-.5)*.14;
  base=mix(base,base*.83*(1.+felt),mat);
  base*=1.-disk*.1*(1.-smoothstep(.008,.02,abs(r-2.17)));
  float lit=shadowAt(vPosition,up);
  float contact=contactAt(vPosition);
  vec3 shade=base*(mix(bounce,sky,1.)*(1.-.62*contact)+keyColor*l.y*mix(.12,1.,lit)*(1.-.3*contact));
  // Pool of light, then the floor melts into the backdrop.
  float pool=exp(-dot(vPosition.xz-vec2(-.5,.4),vPosition.xz-vec2(-.5,.4))*.06);
  shade*=.72+.34*pool;
  vec3 c=mix(shade,lin(back),smoothstep(2.6,9.,r));
  color=shown(c);
}`;

const DEPTH_VERTEX = `${HEAD}
layout(location=0) in vec3 position; uniform mat4 view; uniform vec3 offset; out float height;
void main(){ vec3 p=position+offset; height=p.y; gl_Position=view*vec4(p,1.); }`;
const DEPTH_FRAGMENT = `${HEAD}
in float height; out vec4 color;
void main(){ color=vec4(1.-smoothstep(0.,1.5,height)); }`;

const QUAD_VERTEX = `${HEAD}
out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const BLUR_FRAGMENT = `${HEAD}
in vec2 uv; uniform sampler2D map; uniform vec2 stride; out vec4 color;
void main(){ float s=0.,w=0.; for(int i=-8;i<=8;i++){ float k=exp(-float(i*i)/26.); s+=k*texture(map,uv+stride*float(i)).r; w+=k; } color=vec4(s/w); }`;

/** Lines and points of the bare view, and the edges of the objects. */
const BARE_VERTEX = `${HEAD}
layout(location=0) in vec3 position; layout(location=1) in float strain;
uniform mat4 view; uniform vec3 offset; uniform float size; out float vStrain;
void main(){ vStrain=strain; gl_Position=view*vec4(position+offset,1.); gl_PointSize=size; }`;
const LINE_FRAGMENT = `${HEAD}
in float vStrain; uniform vec3 ink; uniform float dark; out vec4 color;
void main(){
  vec3 pulled=mix(vec3(.74,.22,.05),vec3(1.,.56,.24),dark), pushed=mix(vec3(0.,.42,.40),vec3(.35,.85,.78),dark);
  float s=clamp(abs(vStrain)*40.,0.,1.);
  color=vec4(mix(ink,vStrain>0.?pulled:pushed,s),mix(.42,1.,s));
}`;
const POINT_FRAGMENT = `${HEAD}
uniform vec3 ink; out vec4 color;
void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; color=vec4(ink,1.-smoothstep(.6,1.,r)); }`;
const PIN_FRAGMENT = `${HEAD}
out vec4 color;
void main(){
  vec2 p=(gl_PointCoord*2.-1.)*vec2(1.,-1.); float r=dot(p,p); if(r>1.) discard;
  vec3 n=vec3(p,sqrt(1.-r)); vec3 l=normalize(vec3(-.5,.7,.5));
  vec3 c=vec3(.80,.62,.27)*(.35+.75*max(dot(n,l),0.))+pow(max(dot(n,normalize(l+vec3(0,0,1))),0.),30.)*.7;
  color=vec4(min(c,1.),1.-smoothstep(.8,1.,r));
}`;

type Program = ReturnType<typeof program>;

function program(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const id = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
    gl.attachShader(id, shader);
  }
  gl.linkProgram(id);
  if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(id) ?? 'program');
  const cache = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(id, name));
    return cache.get(name)!;
  };
  return { id, at };
}

/** Column-major product a × b. */
function multiply(a: number[], b: number[]): number[] {
  const out = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function look(eye: Vec3, right: Vec3, up: Vec3, forward: Vec3): number[] {
  // prettier-ignore
  return [
    right[0], up[0], -forward[0], 0,
    right[1], up[1], -forward[1], 0,
    right[2], up[2], -forward[2], 0,
    -dot(right, eye), -dot(up, eye), dot(forward, eye), 1,
  ];
}

export function viewProjection(camera: Camera): number[] {
  const { eye, right, up, forward } = basis(camera);
  const f = 1 / Math.tan(camera.fov / 2);
  const [near, far] = [0.2, 60];
  // prettier-ignore
  const projection = [
    f / camera.aspect, 0, 0, 0,
    0, f, 0, 0,
    0, -camera.lift, (far + near) / (near - far), -1,
    0, 0, (2 * far * near) / (near - far), 0,
  ];
  return multiply(projection, look(eye, right, up, forward));
}

function lightMatrix(): number[] {
  const size = Math.hypot(...KEY);
  const l = KEY.map((c) => c / size) as [number, number, number];
  const forward: Vec3 = [-l[0], -l[1], -l[2]];
  const flat = Math.hypot(l[0], l[2]);
  const right: Vec3 = [l[2] / flat, 0, -l[0] / flat];
  const up: Vec3 = [
    right[1] * forward[2] - right[2] * forward[1],
    right[2] * forward[0] - right[0] * forward[2],
    right[0] * forward[1] - right[1] * forward[0],
  ];
  const eye: Vec3 = [l[0] * 8, l[1] * 8, l[2] * 8];
  const [half, near, far] = [3.2, 2, 14];
  // prettier-ignore
  const ortho = [1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, 2 / (near - far), 0, 0, 0, (far + near) / (near - far), 1];
  return multiply(ortho, look(eye, right, up, forward));
}

interface Solid {
  vao: WebGLVertexArrayObject;
  count: number;
  edges: WebGLVertexArrayObject;
  edgeCount: number;
}

export class Renderer {
  private readonly programs: Record<'cloth' | 'object' | 'floor' | 'depth' | 'blur' | 'line' | 'point' | 'pin', Program>;
  private readonly solids = {} as Record<ObjectKind, Solid>;
  private readonly empty: WebGLVertexArrayObject;
  private readonly shadow: { texture: WebGLTexture; frame: WebGLFramebuffer };
  private readonly contact: { texture: WebGLTexture; frame: WebGLFramebuffer }[];
  private readonly light = lightMatrix();
  private readonly ring: WebGLVertexArrayObject;
  private readonly ringCount: number;
  private fabric: {
    cloth: Cloth;
    vao: WebGLVertexArrayObject;
    positions: WebGLBuffer;
    normals: WebGLBuffer;
    points: WebGLVertexArrayObject;
    lines: WebGLVertexArrayObject;
    lineBuffer: WebGLBuffer;
    lineData: Float32Array;
    pairs: Uint32Array;
    rest: Float32Array;
    pins: WebGLVertexArrayObject;
    pinBuffer: WebGLBuffer;
    owned: WebGLBuffer[];
  } | null = null;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.programs = {
      cloth: program(gl, SOLID_VERTEX, CLOTH_FRAGMENT),
      object: program(gl, SOLID_VERTEX, OBJECT_FRAGMENT),
      floor: program(gl, FLOOR_VERTEX, FLOOR_FRAGMENT),
      depth: program(gl, DEPTH_VERTEX, DEPTH_FRAGMENT),
      blur: program(gl, QUAD_VERTEX, BLUR_FRAGMENT),
      line: program(gl, BARE_VERTEX, LINE_FRAGMENT),
      point: program(gl, BARE_VERTEX, POINT_FRAGMENT),
      pin: program(gl, BARE_VERTEX, PIN_FRAGMENT),
    };
    this.empty = gl.createVertexArray()!;
    for (const kind of OBJECTS) this.solids[kind] = this.solid(kind);
    const circle: number[] = [];
    for (const radius of [0.6, 1.2, 1.8, 2.28])
      for (let i = 0; i < 64; i++)
        for (const k of [i, i + 1]) circle.push(Math.sin((k / 64) * Math.PI * 2) * radius, 0.004, Math.cos((k / 64) * Math.PI * 2) * radius);
    this.ring = this.vertexArray([[0, 3, new Float32Array(circle)]]).vao;
    this.ringCount = circle.length / 3;

    const target = (size: number, depth: boolean) => {
      const texture = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, depth ? gl.DEPTH_COMPONENT24 : gl.RGBA8, size, size);
      for (const [name, value] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, name, value);
      if (depth) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      const frame = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, depth ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      return { texture, frame };
    };
    this.shadow = target(SHADOW, true);
    this.contact = [target(CONTACT, false), target(CONTACT, false)];
    const depth = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, CONTACT, CONTACT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.contact[0].frame);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private vertexArray(attributes: [number, number, Float32Array][], indices?: Uint16Array | Uint32Array) {
    const { gl } = this;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const buffers = attributes.map(([slot, size, data]) => {
      const buffer = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 0, 0);
      return buffer;
    });
    if (indices) {
      const buffer = gl.createBuffer()!;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      buffers.push(buffer);
    }
    gl.bindVertexArray(null);
    return { vao, buffers };
  }

  private solid(kind: ObjectKind): Solid {
    const { positions, normals, indices } = mesh(kind);
    const { vao } = this.vertexArray([[0, 3, positions], [1, 3, normals]], indices);
    const edges: number[] = [];
    for (let i = 0; i < indices.length; i += 3)
      for (const [a, b] of [[0, 1], [1, 2], [2, 0]])
        for (const k of [indices[i + a], indices[i + b]]) edges.push(positions[k * 3], positions[k * 3 + 1], positions[k * 3 + 2]);
    return { vao, count: indices.length, edges: this.vertexArray([[0, 3, new Float32Array(edges)]]).vao, edgeCount: edges.length / 3 };
  }

  /** Buffers of one cloth; called again when the mesh changes. */
  use(cloth: Cloth): void {
    const { gl } = this;
    if (this.fabric) {
      for (const buffer of this.fabric.owned) gl.deleteBuffer(buffer);
      for (const vao of [this.fabric.vao, this.fabric.points, this.fabric.lines, this.fabric.pins]) gl.deleteVertexArray(vao);
    }
    const solid = this.vertexArray([[0, 3, cloth.positions], [1, 3, cloth.normals], [2, 2, cloth.uvs]], cloth.triangles);
    const points = gl.createVertexArray()!;
    gl.bindVertexArray(points);
    gl.bindBuffer(gl.ARRAY_BUFFER, solid.buffers[0]);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const { pairs, rest } = drawnLinks(cloth);
    const lineData = new Float32Array(pairs.length * 4);
    const lines = this.vertexArray([[0, 3, lineData]]);
    gl.bindVertexArray(lines.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, lines.buffers[0]);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);
    const pins = this.vertexArray([[0, 3, new Float32Array(3)]]);
    gl.bindVertexArray(null);
    this.fabric = {
      cloth, vao: solid.vao, positions: solid.buffers[0], normals: solid.buffers[1], points,
      lines: lines.vao, lineBuffer: lines.buffers[0], lineData, pairs, rest,
      pins: pins.vao, pinBuffer: pins.buffers[0], owned: [...solid.buffers, ...lines.buffers, ...pins.buffers],
    };
  }

  draw(frame: Frame): void {
    const { gl, programs, contact, shadow } = this;
    const fabric = this.fabric!;
    const { cloth } = fabric;
    const theme = LOOKS[frame.dark ? 'dark' : 'light'];
    const view = viewProjection(frame.camera);
    const { eye } = basis(frame.camera);
    const showCloth = frame.cloth && !frame.bare;

    gl.bindBuffer(gl.ARRAY_BUFFER, fabric.positions);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, cloth.positions);
    gl.bindBuffer(gl.ARRAY_BUFFER, fabric.normals);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, cloth.normals);

    const casters = (p: Program) => {
      for (const { kind, x, z } of frame.objects) {
        gl.uniform3f(p.at('offset'), x, SHAPES[kind].height / 2, z);
        gl.bindVertexArray(this.solids[kind].vao);
        gl.drawElements(gl.TRIANGLES, this.solids[kind].count, gl.UNSIGNED_SHORT, 0);
      }
      if (showCloth) {
        gl.uniform3f(p.at('offset'), 0, 0, 0);
        gl.bindVertexArray(fabric.vao);
        gl.drawElements(gl.TRIANGLES, cloth.triangles.length, gl.UNSIGNED_INT, 0);
      }
    };

    // 1. Shadow of the key light.
    gl.useProgram(programs.depth.id);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.frame);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(programs.depth.at('view'), false, this.light);
    casters(programs.depth);

    // 2. Contact shadow: the floor seen from below, the lowest thing wins, then a blur.
    gl.bindFramebuffer(gl.FRAMEBUFFER, contact[0].frame);
    gl.viewport(0, 0, CONTACT, CONTACT);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // x, z become the picture; height becomes the depth.
    gl.uniformMatrix4fv(programs.depth.at('view'), false, [1 / AREA, 0, 0, 0, 0, 0, 0.3, 0, 0, 1 / AREA, 0, 0, 0, 0, -0.5, 1]);
    casters(programs.depth);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(programs.blur.id);
    gl.bindVertexArray(this.empty);
    gl.activeTexture(gl.TEXTURE0);
    for (const [from, to, x, y] of [[0, 1, 1, 0], [1, 0, 0, 1]]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, contact[to].frame);
      gl.bindTexture(gl.TEXTURE_2D, contact[from].texture);
      gl.uniform2f(programs.blur.at('stride'), (x * 1.7) / CONTACT, (y * 1.7) / CONTACT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 3. The picture.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(theme.back[0], theme.back[1], theme.back[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.bindTexture(gl.TEXTURE_2D, shadow.texture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, contact[0].texture);
    gl.activeTexture(gl.TEXTURE0);
    const lit = (p: Program) => {
      gl.useProgram(p.id);
      gl.uniformMatrix4fv(p.at('view'), false, view);
      gl.uniformMatrix4fv(p.at('lightView'), false, this.light);
      gl.uniform1i(p.at('shadowMap'), 0);
      gl.uniform1i(p.at('contactMap'), 1);
      gl.uniform3fv(p.at('light'), KEY);
      gl.uniform3fv(p.at('eye'), eye);
      gl.uniform3fv(p.at('keyColor'), theme.key);
      gl.uniform3fv(p.at('sky'), theme.sky);
      gl.uniform3fv(p.at('bounce'), theme.ground);
      gl.uniform3fv(p.at('back'), theme.back);
    };

    lit(programs.floor);
    gl.uniform3fv(programs.floor.at('floorColor'), theme.floor);
    gl.uniform1f(programs.floor.at('disk'), frame.floorDisk ? 1 : 0);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    lit(programs.object);
    for (const { kind, x, z } of frame.objects) {
      if (frame.wires[kind]) continue;
      gl.uniform3f(programs.object.at('offset'), x, SHAPES[kind].height / 2, z);
      gl.bindVertexArray(this.solids[kind].vao);
      gl.drawElements(gl.TRIANGLES, this.solids[kind].count, gl.UNSIGNED_SHORT, 0);
    }

    if (showCloth) {
      lit(programs.cloth);
      gl.uniform3f(programs.cloth.at('offset'), 0, 0, 0);
      gl.uniform3fv(programs.cloth.at('dye'), frame.dye);
      gl.uniform1f(programs.cloth.at('threads'), 210);
      gl.bindVertexArray(fabric.vao);
      gl.drawElements(gl.TRIANGLES, cloth.triangles.length, gl.UNSIGNED_INT, 0);
    }

    // Edges and points, drawn over with their own transparency.
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const bare = (p: Program) => {
      gl.useProgram(p.id);
      gl.uniformMatrix4fv(p.at('view'), false, view);
      gl.uniform3f(p.at('offset'), 0, 0, 0);
      gl.uniform3fv(p.at('ink'), theme.ink);
      gl.uniform1f(p.at('dark'), frame.dark ? 1 : 0);
    };
    bare(programs.line);
    for (const { kind, x, z } of frame.objects) {
      if (!frame.wires[kind]) continue;
      gl.uniform3f(programs.line.at('offset'), x, SHAPES[kind].height / 2, z);
      gl.bindVertexArray(this.solids[kind].edges);
      gl.vertexAttrib1f(1, 0);
      gl.drawArrays(gl.LINES, 0, this.solids[kind].edgeCount);
    }
    gl.uniform3f(programs.line.at('offset'), 0, 0, 0);
    if (frame.floorDisk && frame.diskWire) {
      gl.bindVertexArray(this.ring);
      gl.vertexAttrib1f(1, 0);
      gl.drawArrays(gl.LINES, 0, this.ringCount);
    }
    const scale = gl.drawingBufferHeight / (2 * Math.tan(frame.camera.fov / 2) * frame.camera.distance);
    if (frame.cloth && frame.bare) {
      this.fillLines();
      gl.bindBuffer(gl.ARRAY_BUFFER, fabric.lineBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, fabric.lineData);
      gl.bindVertexArray(fabric.lines);
      gl.drawArrays(gl.LINES, 0, fabric.pairs.length);
      bare(programs.point);
      gl.uniform1f(programs.point.at('size'), Math.max(2.5, (scale * 1.1) / cloth.columns));
      gl.bindVertexArray(fabric.points);
      gl.drawArrays(gl.POINTS, 0, cloth.count);
    }

    const held: number[] = [];
    for (let i = 0; i < cloth.count; i++) if (cloth.fixed[i]) held.push(...cloth.positions.subarray(i * 3, i * 3 + 3));
    if (held.length) {
      gl.disable(gl.DEPTH_TEST);
      bare(programs.pin);
      gl.uniform1f(programs.pin.at('size'), Math.max(10, scale * 0.085));
      gl.bindBuffer(gl.ARRAY_BUFFER, fabric.pinBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(held), gl.DYNAMIC_DRAW);
      gl.bindVertexArray(fabric.pins);
      gl.drawArrays(gl.POINTS, 0, held.length / 3);
    }
    gl.bindVertexArray(null);
  }

  /** Each link carries how much longer or shorter than at rest it is. */
  private fillLines(): void {
    const { cloth, pairs, rest, lineData } = this.fabric!;
    const p = cloth.positions;
    for (let l = 0; l < rest.length; l++) {
      const [a, b] = [pairs[l * 2] * 3, pairs[l * 2 + 1] * 3];
      const strain = Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]) / rest[l] - 1;
      for (const [end, from] of [a, b].entries()) {
        const k = l * 8 + end * 4;
        lineData[k] = p[from];
        lineData[k + 1] = p[from + 1];
        lineData[k + 2] = p[from + 2];
        lineData[k + 3] = strain;
      }
    }
  }
}
