/** WebGL2 picture of the height map: a solid block, grey when flat, viridis with a green mesh when raised. */
import type { View } from './camera';

const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 position; layout(location=1) in vec3 normal; layout(location=2) in vec3 data;
uniform mat4 matrix;
out vec3 vNormal, vData; out vec3 vPosition;
void main(){ vPosition=position; vNormal=normal; vData=data; gl_Position=matrix*vec4(position,1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vNormal, vData, vPosition;
uniform float rise, cells, knot, extent, side;
uniform vec2 picked; uniform vec3 base;
out vec4 color;
vec3 viridis(float t){
  const vec3 k[5]=vec3[5](vec3(.267,.005,.329),vec3(.231,.322,.546),vec3(.128,.567,.551),vec3(.369,.789,.383),vec3(.993,.906,.144));
  float s=clamp(t,0.,1.)*4.; int i=int(min(floor(s),3.));
  return mix(k[i],k[i+1],s-float(i));
}
float line(float v, float width){ float f=abs(fract(v-.5)-.5)/fwidth(v); return 1.-clamp(f-width+.5,0.,1.); }
void main(){
  float level=vData.z;
  vec3 grey=vec3(.08+.86*clamp(level,0.,1.));
  vec3 c=mix(grey,viridis(level),rise);
  if(vData.x<-.5){
    // Walls of the block.
    float depth=clamp((vPosition.y-vData.y)/.5,0.,1.);
    vec3 wall=mix(base,viridis(level)*.62,depth*.75);
    float facing=abs(vNormal.x)>.5?.82:1.;
    color=vec4(wall*facing,1.); return;
  }
  vec3 n=normalize(vNormal);
  float light=.3+.95*max(dot(n,normalize(vec3(-.6,.62,.35))),0.);
  c*=mix(1.,light,rise);
  // The edges drawn by plot_surface, and the grid of the interpolation points on the flat map.
  float edge=max(line(vData.x/3.,.6),line(vData.y/3.,.6));
  c=mix(c,vec3(.05,.42,.12),edge*.38*rise);
  vec2 world=(vData.xy/cells*2.-1.)*extent;
  float grid=max(line(world.x/knot,.7),line(world.y/knot,.7));
  c=mix(c,vec3(.2,.72,.45),grid*.75*(1.-rise));
  vec2 away=abs(world-picked)/fwidth(world);
  float sx=1.-clamp(away.x-1.3,0.,1.), sy=1.-clamp(away.y-1.3,0.,1.);
  c=mix(c,vec3(1.,.36,.16),sx);
  c=mix(c,vec3(1.),sy*(1.-sx));
  color=vec4(c,1.);
}`;

export interface Scene {
  view: View;
  rise: number;
  knot: number;
  extent: number;
  picked: [number, number];
  base: [number, number, number];
}

export class Renderer {
  private program: WebGLProgram;
  private buffer: WebGLBuffer;
  private indices = 0;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private vertices = new Float32Array(0);
  private count = 0;

  constructor(private gl: WebGL2RenderingContext) {
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
      return shader;
    };
    this.program = gl.createProgram()!;
    gl.attachShader(this.program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(this.program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(this.program);
    for (const name of ['matrix', 'rise', 'cells', 'knot', 'extent', 'side', 'picked', 'base']) this.uniforms[name] = gl.getUniformLocation(this.program, name);
    gl.bindVertexArray(gl.createVertexArray());
    this.buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12);
    }
  }

  private topology(count: number) {
    const gl = this.gl;
    this.count = count;
    const list: number[] = [];
    for (let i = 0; i < count - 1; i++)
      for (let j = 0; j < count - 1; j++) {
        const a = i * count + j;
        list.push(a, a + count, a + 1, a + 1, a + count, a + count + 1);
      }
    // Four walls, each a strip of pairs (top, bottom).
    let first = count * count;
    for (let edge = 0; edge < 4; edge++) {
      for (let k = 0; k < count - 1; k++) list.push(first + k * 2, first + k * 2 + 1, first + k * 2 + 2, first + k * 2 + 2, first + k * 2 + 1, first + k * 2 + 3);
      first += count * 2;
    }
    this.indices = list.length;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(list), gl.STATIC_DRAW);
    this.vertices = new Float32Array((count * count + count * 8) * 9);
  }

  /** heights in world units (y), levels in 0..1 for the colour, floor of the block. */
  update(heights: Float32Array, levels: Float32Array, count: number, floor: number) {
    if (count !== this.count) this.topology(count);
    const v = this.vertices;
    const step = 2 / (count - 1);
    const at = (i: number, j: number) => heights[Math.max(0, Math.min(count - 1, i)) * count + Math.max(0, Math.min(count - 1, j))];
    let o = 0;
    const push = (...values: number[]) => {
      v.set(values, o);
      o += 9;
    };
    // x goes right, y of the script goes away from the camera (-z).
    for (let i = 0; i < count; i++)
      for (let j = 0; j < count; j++) {
        const nx = (at(i - 1, j) - at(i + 1, j)) / (2 * step);
        const nz = (at(i, j + 1) - at(i, j - 1)) / (2 * step);
        push(-1 + i * step, at(i, j), 1 - j * step, nx, 1, nz, i, j, levels[i * count + j]);
      }
    const walls: [(k: number) => [number, number], [number, number, number]][] = [
      [(k) => [k, 0], [0, 0, 1]],
      [(k) => [k, count - 1], [0, 0, -1]],
      [(k) => [0, k], [-1, 0, 0]],
      [(k) => [count - 1, k], [1, 0, 0]],
    ];
    for (const [cell, normal] of walls)
      for (let k = 0; k < count; k++) {
        const [i, j] = cell(k);
        const x = -1 + i * step;
        const z = 1 - j * step;
        push(x, at(i, j), z, ...normal, -1, floor, levels[i * count + j]);
        push(x, floor, z, ...normal, -1, floor, levels[i * count + j]);
      }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW);
  }

  draw(scene: Scene) {
    const gl = this.gl;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(this.program);
    const u = this.uniforms;
    gl.uniformMatrix4fv(u.matrix, false, scene.view.matrix);
    gl.uniform1f(u.rise, scene.rise);
    gl.uniform1f(u.cells, this.count - 1);
    gl.uniform1f(u.knot, scene.knot);
    gl.uniform1f(u.extent, scene.extent);
    gl.uniform2f(u.picked, ...scene.picked);
    gl.uniform3f(u.base, ...scene.base);
    gl.drawElements(gl.TRIANGLES, this.indices, gl.UNSIGNED_INT, 0);
  }
}
