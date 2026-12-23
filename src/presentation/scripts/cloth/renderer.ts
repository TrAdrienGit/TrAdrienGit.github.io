import type { Cloth, Vec3 } from '@/bll/cloth/engine';

/**
 * Draws a cloth hanging in front of a wall, as in a photo studio: one key light, the blurred shadow of the fabric on
 * the wall, and a print on both sides. The canvas stays transparent, so the wall is the page itself.
 */
export interface Look {
  /** Key light, towards the light. */
  light: Vec3;
  key: number;
  ambient: number;
  /** Opacity of the shadow on the wall. */
  shadow: number;
  /** Light pool on the wall, for the dark theme. */
  pool: number;
}

const SCENE_VERTEX = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
uniform mat4 view;
out vec3 vPosition; out vec3 vNormal; out vec2 vUv;
void main(){ vPosition=position; vNormal=normal; vUv=uv; gl_Position=view*vec4(position,1.); }`;

const SCENE_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vPosition; in vec3 vNormal; in vec2 vUv;
uniform sampler2D print; uniform vec3 eye; uniform vec3 light; uniform vec3 dye; uniform vec2 threads;
uniform float key; uniform float ambient;
out vec4 color;
vec3 toLinear(vec3 c){ return pow(c, vec3(2.2)); }
void main(){
  vec3 n=normalize(vNormal);
  vec3 v=normalize(eye-vPosition);
  if(dot(n,v)<0.) n=-n;
  vec3 l=normalize(light);

  // Weave: visible close up, faded out before it can shimmer.
  vec2 thread=vUv*threads;
  float fade=1.-smoothstep(.18,.5,max(fwidth(thread.x),fwidth(thread.y)));
  vec2 wave=cos(thread*6.28318);
  n=normalize(n+vec3(wave*.10*fade,0.));

  float ink=texture(print,vUv).a;
  vec3 base=mix(toLinear(dye),vec3(.93,.94,.97),ink);

  float facing=dot(n,l);
  float diffuse=clamp((facing+.22)/1.22,0.,1.);
  diffuse*=diffuse*(3.-2.*diffuse)*.35+.65;
  float sky=.5+.5*n.y;
  float hollow=smoothstep(-.9,.55,vPosition.z)*.45+.55;

  vec3 h=normalize(l+v);
  float gloss=pow(max(dot(n,h),0.),26.)*.16+pow(max(dot(n,h),0.),7.)*.07;
  float rim=pow(1.-max(dot(n,v),0.),3.5);

  vec3 lit=base*(ambient*(.65+.35*sky)*hollow+key*diffuse*hollow);
  lit+=mix(vec3(.36,.60,1.),vec3(1.),ink)*gloss*key*(1.-.6*ink);
  lit+=toLinear(dye+vec3(.05,.17,.12))*rim*.30*(ambient+.4*key);
  lit*=1.+(wave.x*wave.y)*.05*fade;
  color=vec4(pow(clamp(lit,0.,1.),vec3(1./2.2)),1.);
}`;

const SHADOW_VERTEX = `#version 300 es
layout(location=0) in vec3 position;
uniform mat4 view; uniform vec3 light; uniform float wall;
void main(){ vec3 p=position-light*((position.z-wall)/light.z); gl_Position=view*vec4(p,1.); }`;
const SHADOW_FRAGMENT = `#version 300 es
precision mediump float; out vec4 color; void main(){ color=vec4(1.); }`;

const QUAD_VERTEX = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const BLUR_FRAGMENT = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D map; uniform vec2 stride; out vec4 color;
void main(){ float s=0.,w=0.; for(int i=-10;i<=10;i++){ float k=exp(-float(i*i)/42.); s+=k*texture(map,uv+stride*float(i)).r; w+=k; } color=vec4(s/w); }`;
const WALL_FRAGMENT = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D map; uniform float shadow; uniform float pool; uniform float aspect; out vec4 color;
float noise(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  float s=texture(map,uv).r;
  vec2 d=(uv-vec2(.40,.62))*vec2(min(aspect,1.9),1.25);
  float edge=smoothstep(0.,.10,uv.y)*smoothstep(0.,.05,uv.x)*smoothstep(0.,.05,1.-uv.x);
  float beam=pool*exp(-dot(d,d)*2.1)*(1.-.92*s)*edge+(noise(gl_FragCoord.xy)-.5)/255.*step(.001,pool);
  float a=shadow*s*smoothstep(0.,.14,uv.y);
  color=vec4(vec3(.80,.86,1.)*max(beam,0.)+vec3(.05,.07,.20)*a,a);
}`;

const PIN_VERTEX = `#version 300 es
layout(location=0) in vec3 position; uniform mat4 view; uniform float size;
void main(){ gl_Position=view*vec4(position+vec3(0.,-.10,.16),1.); gl_PointSize=size; }`;
const PIN_FRAGMENT = `#version 300 es
precision highp float; uniform vec3 light; uniform float key; uniform float ambient; out vec4 color;
void main(){
  vec2 p=(gl_PointCoord*2.-1.)*vec2(1.,-1.); float r=dot(p,p); if(r>1.) discard;
  vec3 n=vec3(p,sqrt(1.-r)); float d=max(dot(n,light),0.);
  float shine=pow(max(dot(n,normalize(light+vec3(0.,0.,1.))),0.),40.);
  vec3 c=vec3(.80,.82,.86)*(ambient+.25+key*d*.75)+shine*.6;
  float edge=1.-smoothstep(.80,1.,r);
  color=vec4(min(c,1.)*edge,edge);
}`;

function program(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const id = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(id, shader);
  }
  gl.linkProgram(id);
  if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id) ?? 'shader error');
  const cache = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(id, name));
    return cache.get(name)!;
  };
  return { id, at };
}

export interface Camera {
  eye: Vec3;
  /** Height of the plane z = 0 seen by the camera. */
  visible: number;
  aspect: number;
}

/** View matrix for a camera that looks straight along -z. */
export function viewMatrix({ eye, visible, aspect }: Camera): Float32Array {
  const [near, far] = [1, eye[2] + 20];
  const f = (2 * eye[2]) / visible;
  const [a, b] = [(far + near) / (near - far), (2 * far * near) / (near - far)];
  // prettier-ignore
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, a, -1,
    (-f / aspect) * eye[0], -f * eye[1], -a * eye[2] + b, eye[2],
  ]);
}

const WALL = -1.5;
const SOFT = 256;

export class ClothRenderer {
  private readonly scene;
  private readonly shade;
  private readonly blur;
  private readonly wall;
  private readonly pin;
  private readonly pinVao: WebGLVertexArrayObject;
  private readonly vao: WebGLVertexArrayObject;
  private readonly empty: WebGLVertexArrayObject;
  private readonly buffers: { positions: WebGLBuffer; normals: WebGLBuffer };
  private readonly targets: { texture: WebGLTexture; frame: WebGLFramebuffer }[];
  private readonly print: WebGLTexture;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly cloth: Cloth,
    print: TexImageSource,
    private readonly dye: Vec3,
    /** Where the cloth is held, x y z by x y z. */
    private readonly pins: Float32Array,
  ) {
    this.scene = program(gl, SCENE_VERTEX, SCENE_FRAGMENT);
    this.shade = program(gl, SHADOW_VERTEX, SHADOW_FRAGMENT);
    this.blur = program(gl, QUAD_VERTEX, BLUR_FRAGMENT);
    this.wall = program(gl, QUAD_VERTEX, WALL_FRAGMENT);

    this.pin = program(gl, PIN_VERTEX, PIN_FRAGMENT);

    this.empty = gl.createVertexArray()!;
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const attribute = (slot: number, size: number, data: Float32Array, usage: number) => {
      const buffer = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 0, 0);
      return buffer;
    };
    this.buffers = {
      positions: attribute(0, 3, cloth.positions, gl.DYNAMIC_DRAW),
      normals: attribute(1, 3, cloth.normals, gl.DYNAMIC_DRAW),
    };
    attribute(2, 2, cloth.uvs, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cloth.triangles, gl.STATIC_DRAW);
    this.pinVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.pinVao);
    attribute(0, 3, pins, gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    this.targets = [0, 1].map(() => {
      const texture = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SOFT, SOFT, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [name, value] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, name, value);
      const frame = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      return { texture, frame };
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    this.print = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.print);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, print);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  }

  draw(camera: Camera, look: Look): void {
    const { gl, cloth, scene, shade, blur, wall, targets } = this;
    const view = viewMatrix(camera);
    const size = Math.hypot(...look.light);
    const light = look.light.map((c) => c / size) as [number, number, number];
    const count = cloth.triangles.length;

    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.positions);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, cloth.positions);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.normals);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, cloth.normals);
    gl.activeTexture(gl.TEXTURE0);

    // 1. Shadow of the cloth on the wall, small, then blurred both ways.
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, SOFT, SOFT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets[0].frame);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(shade.id);
    gl.uniformMatrix4fv(shade.at('view'), false, view);
    gl.uniform3fv(shade.at('light'), light);
    gl.uniform1f(shade.at('wall'), WALL);
    gl.bindVertexArray(this.vao);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    gl.useProgram(blur.id);
    gl.bindVertexArray(this.empty);
    for (const [from, to, x, y] of [
      [0, 1, 1 / camera.aspect, 0],
      [1, 0, 0, 1],
    ]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets[to].frame);
      gl.bindTexture(gl.TEXTURE_2D, targets[from].texture);
      gl.uniform2f(blur.at('stride'), (x * 2.1) / SOFT, (y * 2.1) / SOFT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 2. Wall, then cloth.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(wall.id);
    gl.bindTexture(gl.TEXTURE_2D, targets[0].texture);
    gl.uniform1f(wall.at('shadow'), look.shadow);
    gl.uniform1f(wall.at('pool'), look.pool);
    gl.uniform1f(wall.at('aspect'), camera.aspect);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(scene.id);
    gl.bindTexture(gl.TEXTURE_2D, this.print);
    gl.uniformMatrix4fv(scene.at('view'), false, view);
    gl.uniform3fv(scene.at('eye'), camera.eye);
    gl.uniform3fv(scene.at('light'), light);
    gl.uniform3fv(scene.at('dye'), this.dye);
    gl.uniform2f(scene.at('threads'), cloth.columns * 9, cloth.rows * 9);
    gl.uniform1f(scene.at('key'), look.key);
    gl.uniform1f(scene.at('ambient'), look.ambient);
    gl.bindVertexArray(this.vao);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);

    // 3. The pins that hold it.
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.pin.id);
    gl.uniformMatrix4fv(this.pin.at('view'), false, view);
    gl.uniform3fv(this.pin.at('light'), light);
    gl.uniform1f(this.pin.at('key'), look.key);
    gl.uniform1f(this.pin.at('ambient'), look.ambient);
    gl.uniform1f(this.pin.at('size'), (gl.drawingBufferHeight / camera.visible) * 0.17);
    gl.bindVertexArray(this.pinVao);
    gl.drawArrays(gl.POINTS, 0, this.pins.length / 3);
    gl.bindVertexArray(null);
  }

  dispose(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
