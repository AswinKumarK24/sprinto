"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface DuneBackgroundProps {
  /** Vertical height/reach of the rolling waves (Dune preset: 3.2) */
  amplitude?: number;
  /** Rolling expansion/undulation scale of the waves (Dune preset: 40) */
  swell?: number;
  /** Primary warm wave color */
  waveColor?: string;
  /** Animation playback speed */
  speed?: number;
  /** Canvas opacity (0 to 1) */
  opacity?: number;
  /** Light angle in degrees */
  lightAngle?: number;
  className?: string;
}

function hexToRgbNormalized(hex: string): [number, number, number] {
  const cleaned = hex.replace("#", "").trim();
  if (cleaned.length === 3) {
    const r = parseInt((cleaned[0] ?? "d") + (cleaned[0] ?? "d"), 16) / 255;
    const g = parseInt((cleaned[1] ?? "7") + (cleaned[1] ?? "7"), 16) / 255;
    const b = parseInt((cleaned[2] ?? "0") + (cleaned[2] ?? "0"), 16) / 255;
    return [r, g, b];
  }
  if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16) / 255;
    const g = parseInt(cleaned.slice(2, 4), 16) / 255;
    const b = parseInt(cleaned.slice(4, 6), 16) / 255;
    return [r, g, b];
  }
  return [0.85, 0.46, 0.02];
}

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;
  varying vec2 v_uv;

  uniform float u_time;
  uniform vec2 u_resolution;
  uniform float u_amplitude;
  uniform float u_swell;
  uniform vec3 u_waveColor;
  uniform float u_lightAngle;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float waveHeight(vec2 uv, float t) {
    float swellScale = max(1.0, u_swell) * 0.045;
    float ampScale = u_amplitude * 0.065;

    float w1 = sin(uv.x * swellScale * 2.1 + t * 1.15 + uv.y * 1.5) * ampScale;
    float w2 = cos(uv.x * swellScale * 1.35 - t * 0.85 + uv.y * 2.3) * ampScale * 0.65;
    float w3 = sin((uv.x + uv.y) * swellScale * 0.9 + t * 0.65) * ampScale * 0.4;
    float n = (noise(vec2(uv.x * swellScale * 0.85 + t * 0.35, uv.y * 2.1 - t * 0.25)) - 0.5) * ampScale * 0.95;
    return w1 + w2 + w3 + n;
  }

  void main() {
    vec2 uv = v_uv;
    float aspect = u_resolution.x / max(1.0, u_resolution.y);
    vec2 p = vec2(uv.x * aspect, uv.y);

    float t = u_time;
    float eps = 0.008;

    float h = waveHeight(p, t);
    float hx = waveHeight(p + vec2(eps, 0.0), t);
    float hy = waveHeight(p + vec2(0.0, eps), t);

    vec3 normal = normalize(vec3(-(hx - h) / eps, -(hy - h) / eps, 1.0));
    float rad = radians(u_lightAngle);
    vec3 lightDir = normalize(vec3(cos(rad) * 0.7, sin(rad) * 0.7, 0.65));

    float diff = max(dot(normal, lightDir), 0.0);
    float rim = pow(1.0 - max(dot(normal, vec3(0.0, 0.0, 1.0)), 0.0), 2.2);

    float horizon = smoothstep(0.05, 0.95, uv.y + h * 0.85);
    float bands = 0.5 + 0.5 * sin((uv.y + h * 1.8) * 13.0 - t * 0.7);

    vec3 baseDark = vec3(0.047, 0.039, 0.035);
    vec3 warmMid = u_waveColor * 0.45;
    vec3 warmHighlight = mix(u_waveColor, vec3(0.98, 0.75, 0.35), 0.35);

    vec3 col = mix(baseDark, warmMid, horizon * 0.58 + bands * 0.22);
    col += warmHighlight * diff * 0.32 * (0.4 + 0.6 * horizon);
    col += u_waveColor * rim * 0.24;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function DuneBackground({
  amplitude = 3.2,
  swell = 40,
  waveColor = "#D97706",
  speed = 0.35,
  opacity = 1,
  lightAngle = 120,
  className,
}: DuneBackgroundProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [mounted, setMounted] = React.useState(false);

  const targetRef = React.useRef({
    amplitude,
    swell,
    speed,
    opacity,
    lightAngle,
    rgb: hexToRgbNormalized(waveColor),
  });

  const currentRef = React.useRef({
    amplitude,
    swell,
    speed,
    opacity,
  });

  React.useEffect(() => {
    targetRef.current = {
      amplitude,
      swell,
      speed,
      opacity,
      lightAngle,
      rgb: hexToRgbNormalized(waveColor),
    };
  }, [amplitude, swell, speed, opacity, lightAngle, waveColor]);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!mounted) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
    if (!gl) return;

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, "a_position");
    const timeLoc = gl.getUniformLocation(program, "u_time");
    const resLoc = gl.getUniformLocation(program, "u_resolution");
    const ampLoc = gl.getUniformLocation(program, "u_amplitude");
    const swellLoc = gl.getUniformLocation(program, "u_swell");
    const colorLoc = gl.getUniformLocation(program, "u_waveColor");
    const angleLoc = gl.getUniformLocation(program, "u_lightAngle");

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let rafId = 0;
    let elapsed = 0;
    let lastTime = performance.now();

    const drawFrame = () => {
      const cur = currentRef.current;
      const target = targetRef.current;

      canvas.style.opacity = String(cur.opacity);

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      gl.uniform1f(timeLoc, elapsed);
      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform1f(ampLoc, cur.amplitude);
      gl.uniform1f(swellLoc, cur.swell);
      gl.uniform3f(colorLoc, target.rgb[0], target.rgb[1], target.rgb[2]);
      gl.uniform1f(angleLoc, target.lightAngle);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const render = (now: number) => {
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const cur = currentRef.current;
      const target = targetRef.current;
      // Frame-rate-independent lerp (~0.04 per 60fps frame)
      const factor = 1 - Math.pow(1 - 0.04, delta * 60);

      cur.amplitude += (target.amplitude - cur.amplitude) * factor;
      cur.swell += (target.swell - cur.swell) * factor;
      cur.speed += (target.speed - cur.speed) * factor;
      cur.opacity += (target.opacity - cur.opacity) * factor;

      elapsed += delta * cur.speed;
      drawFrame();

      if (!reducedMotion && document.visibilityState === "visible") {
        rafId = requestAnimationFrame(render);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!reducedMotion && rafId === 0) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(render);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    if (reducedMotion) {
      drawFrame();
    } else if (document.visibilityState === "visible") {
      rafId = requestAnimationFrame(render);
    }

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", handleVisibility);
      observer.disconnect();
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [mounted]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0C0A09]",
        className
      )}
    >
      {mounted && (
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          style={{ opacity }}
        />
      )}
    </div>
  );
}
