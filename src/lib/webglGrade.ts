import { ColorGradeSettings } from '../types/studio';

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  v_uv.y = 1.0 - v_uv.y;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;
varying vec2 v_uv;

uniform sampler2D u_tex;
uniform vec2 u_texel;
uniform float u_split;
uniform float u_exposure;
uniform float u_contrast;
uniform float u_highlights;
uniform float u_shadows;
uniform float u_saturation;
uniform float u_vibrance;
uniform float u_temperature;
uniform float u_tint;
uniform float u_vignette;
uniform float u_glow;
uniform float u_sharpness;
uniform float u_hue;
uniform vec2 u_lift;
uniform vec2 u_gamma;
uniform vec2 u_gain;

vec3 wheelToRGB(vec2 w) {
  // Subtle chromatic offset matching DaVinci-style color wheel
  return vec3(w.x * 0.55 + w.y * 0.15, -w.y * 0.25, -w.x * 0.55 + w.y * 0.25);
}

vec3 hueRotate(vec3 color, float angle) {
  const vec3 k = vec3(0.57735, 0.57735, 0.57735);
  float cosAngle = cos(angle);
  return color * cosAngle + cross(k, color) * sin(angle) + k * dot(k, color) * (1.0 - cosAngle);
}

void main() {
  vec4 src = texture2D(u_tex, v_uv);
  vec3 orig = src.rgb;

  // Before / after split comparison wipe
  if (v_uv.x < u_split) {
    gl_FragColor = vec4(orig, src.a);
    return;
  }

  vec3 c = orig;

  // Unsharp mask sharpness
  if (u_sharpness > 0.001) {
    vec3 blur = (
      texture2D(u_tex, v_uv + vec2(u_texel.x, 0.0)).rgb +
      texture2D(u_tex, v_uv - vec2(u_texel.x, 0.0)).rgb +
      texture2D(u_tex, v_uv + vec2(0.0, u_texel.y)).rgb +
      texture2D(u_tex, v_uv - vec2(0.0, u_texel.y)).rgb
    ) * 0.25;
    c = c + (c - blur) * (u_sharpness * 1.4);
  }

  // Soft bloom glow
  if (u_glow > 0.001) {
    vec3 g = (
      texture2D(u_tex, v_uv + vec2(u_texel.x * 3.0, 0.0)).rgb +
      texture2D(u_tex, v_uv - vec2(u_texel.x * 3.0, 0.0)).rgb +
      texture2D(u_tex, v_uv + vec2(0.0, u_texel.y * 3.0)).rgb +
      texture2D(u_tex, v_uv - vec2(0.0, u_texel.y * 3.0)).rgb +
      texture2D(u_tex, v_uv + vec2(u_texel.x * 2.0, u_texel.y * 2.0)).rgb +
      texture2D(u_tex, v_uv - vec2(u_texel.x * 2.0, u_texel.y * 2.0)).rgb
    ) / 6.0;
    float lumG = dot(g, vec3(0.2126, 0.7152, 0.0722));
    c += max(g - 0.55, 0.0) * u_glow * 0.85 * lumG;
  }

  // Exposure
  c *= pow(2.0, u_exposure * 1.35);

  // Temperature & Tint
  c.r += u_temperature * 0.14 + u_tint * 0.04;
  c.g -= u_tint * 0.11;
  c.b -= u_temperature * 0.14 - u_tint * 0.04;

  // Lift / Gamma / Gain 3-way wheels
  float lum = dot(clamp(c, 0.0, 1.0), vec3(0.2126, 0.7152, 0.0722));
  float wShadow = pow(1.0 - lum, 2.0);
  float wMid = 1.0 - abs(lum - 0.5) * 2.0;
  float wHigh = pow(lum, 2.0);
  c += wheelToRGB(u_lift) * wShadow * 0.45;
  c += wheelToRGB(u_gamma) * max(wMid, 0.0) * 0.35;
  c += wheelToRGB(u_gain) * wHigh * 0.45;

  // Highlights & Shadows recovery
  c += u_shadows * wShadow * 0.32;
  c += u_highlights * wHigh * 0.32;

  // Contrast around middle gray
  c = (c - 0.5) * (1.0 + u_contrast * 0.75) + 0.5;

  // Hue shift
  if (abs(u_hue) > 0.001) {
    c = hueRotate(c, u_hue);
  }

  // Saturation & Vibrance
  float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float maxC = max(max(c.r, c.g), c.b);
  float minC = min(min(c.r, c.g), c.b);
  float sat = maxC - minC;
  float vibAmt = u_vibrance * (1.0 - sat) * 0.9;
  c = mix(vec3(l2), c, max(0.0, 1.0 + u_saturation + vibAmt));

  // Vignette
  if (u_vignette > 0.001) {
    float dist = distance(v_uv, vec2(0.5));
    float vig = smoothstep(0.32, 0.88, dist);
    c *= mix(1.0, 1.0 - vig * 0.72, u_vignette);
  }

  gl_FragColor = vec4(clamp(c, 0.0, 1.0), src.a);
}
`;

export class GPUColorGrader {
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private texture: WebGLTexture | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', {
      preserveDrawingBuffer: true,
      premultipliedAlpha: false,
      antialias: false,
    });
    if (!gl) return;
    this.gl = gl;
    this.initPipeline(gl);
  }

  private compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private initPipeline(gl: WebGLRenderingContext) {
    const vs = this.compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    this.program = prog;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.texture = tex;

    const names = [
      'u_tex',
      'u_texel',
      'u_split',
      'u_exposure',
      'u_contrast',
      'u_highlights',
      'u_shadows',
      'u_saturation',
      'u_vibrance',
      'u_temperature',
      'u_tint',
      'u_vignette',
      'u_glow',
      'u_sharpness',
      'u_hue',
      'u_lift',
      'u_gamma',
      'u_gain',
    ];
    for (const n of names) {
      this.uniforms[n] = gl.getUniformLocation(prog, n);
    }
  }

  public isGPUActive(): boolean {
    return Boolean(this.gl && this.program && this.texture);
  }

  public render(
    source: HTMLCanvasElement | HTMLImageElement,
    settings: ColorGradeSettings,
    splitPosition = 0
  ) {
    if (this.gl && this.program && this.texture) {
      const gl = this.gl;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.useProgram(this.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

      gl.uniform1i(this.uniforms.u_tex, 0);
      gl.uniform2f(
        this.uniforms.u_texel,
        1 / Math.max(1, this.canvas.width),
        1 / Math.max(1, this.canvas.height)
      );
      gl.uniform1f(this.uniforms.u_split, splitPosition);
      gl.uniform1f(this.uniforms.u_exposure, settings.exposure / 100);
      gl.uniform1f(this.uniforms.u_contrast, settings.contrast / 100);
      gl.uniform1f(this.uniforms.u_highlights, settings.highlights / 100);
      gl.uniform1f(this.uniforms.u_shadows, settings.shadows / 100);
      gl.uniform1f(this.uniforms.u_saturation, settings.saturation / 100);
      gl.uniform1f(this.uniforms.u_vibrance, settings.vibrance / 100);
      gl.uniform1f(this.uniforms.u_temperature, settings.temperature / 100);
      gl.uniform1f(this.uniforms.u_tint, settings.tint / 100);
      gl.uniform1f(this.uniforms.u_vignette, settings.vignette / 100);
      gl.uniform1f(this.uniforms.u_glow, settings.glow / 100);
      gl.uniform1f(this.uniforms.u_sharpness, settings.sharpness / 100);
      gl.uniform1f(this.uniforms.u_hue, (settings.hueShift * Math.PI) / 180);
      gl.uniform2f(this.uniforms.u_lift, settings.lift.x, settings.lift.y);
      gl.uniform2f(this.uniforms.u_gamma, settings.gamma.x, settings.gamma.y);
      gl.uniform2f(this.uniforms.u_gain, settings.gain.x, settings.gain.y);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      return;
    }

    // Fallback 2D filter render if WebGL context is unavailable
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const brightness = 1 + settings.exposure / 150;
    const contrast = 1 + settings.contrast / 100;
    const saturate = 1 + settings.saturation / 100;
    ctx.filter = `brightness(${brightness}) contrast(${contrast}) saturate(${saturate}) hue-rotate(${settings.hueShift}deg)`;
    ctx.drawImage(source, 0, 0, this.canvas.width, this.canvas.height);
    ctx.filter = 'none';
  }

  public computeHistogram(histCanvas: HTMLCanvasElement) {
    const hCtx = histCanvas.getContext('2d');
    if (!hCtx) return;
    const w = histCanvas.width;
    const h = histCanvas.height;
    hCtx.clearRect(0, 0, w, h);

    const binsR = new Uint32Array(64);
    const binsG = new Uint32Array(64);
    const binsB = new Uint32Array(64);

    if (this.gl) {
      const sw = this.canvas.width;
      const sh = this.canvas.height;
      const px = new Uint8Array(sw * sh * 4);
      this.gl.readPixels(0, 0, sw, sh, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px);
      const step = 16; // sample fast for 60fps dragging
      for (let i = 0; i < px.length; i += 4 * step) {
        binsR[px[i] >> 2]++;
        binsG[px[i + 1] >> 2]++;
        binsB[px[i + 2] >> 2]++;
      }
    }

    let maxVal = 1;
    for (let i = 0; i < 64; i++) {
      if (binsR[i] > maxVal) maxVal = binsR[i];
      if (binsG[i] > maxVal) maxVal = binsG[i];
      if (binsB[i] > maxVal) maxVal = binsB[i];
    }

    const drawChannel = (bins: Uint32Array, stroke: string, fill: string) => {
      hCtx.beginPath();
      hCtx.moveTo(0, h);
      for (let i = 0; i < 64; i++) {
        const x = (i / 63) * w;
        const y = h - (bins[i] / maxVal) * (h - 6);
        hCtx.lineTo(x, y);
      }
      hCtx.lineTo(w, h);
      hCtx.closePath();
      hCtx.fillStyle = fill;
      hCtx.fill();
      hCtx.strokeStyle = stroke;
      hCtx.lineWidth = 1.2;
      hCtx.stroke();
    };

    hCtx.globalCompositeOperation = 'screen';
    drawChannel(binsR, 'rgba(244,63,94,0.85)', 'rgba(244,63,94,0.22)');
    drawChannel(binsG, 'rgba(16,185,129,0.85)', 'rgba(16,185,129,0.22)');
    drawChannel(binsB, 'rgba(59,130,246,0.9)', 'rgba(59,130,246,0.24)');
    hCtx.globalCompositeOperation = 'source-over';
  }
}
