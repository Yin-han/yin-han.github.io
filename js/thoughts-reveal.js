import { fragmentSource } from './thoughts-reveal-shader.js';

const themeToggle = document.querySelector('.thoughts-theme-toggle');
const themeColor = document.querySelector('meta[name="theme-color"]');
const themeButtons = themeToggle.querySelectorAll('button');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let themeTransition;
for (const button of themeButtons) {
  button.addEventListener('click', event => {
    if (!event.isTrusted) return;
    const theme = button.dataset.theme;
    if (themeTransition || theme === document.body.dataset.theme) return;

    function applyTheme() {
      document.body.dataset.theme = theme;
      for (const option of themeButtons) {
        option.setAttribute('aria-pressed', String(option === button));
      }
      themeColor.content = theme === 'light' ? '#f9faf7' : '#000000';
    }

    if (!document.startViewTransition || reducedMotion.matches) {
      applyTheme();
      return;
    }

    document.documentElement.classList.add('thoughts-theme-turn');
    themeTransition = document.startViewTransition(applyTheme);
    themeTransition.finished.finally(() => {
      document.documentElement.classList.remove('thoughts-theme-turn');
      themeTransition = null;
    }).catch(() => {});
  });
}
themeToggle.hidden = false;

const vertexSource = `
  attribute vec2 aPosition;
  varying vec2 vUv;

  void main() {
    vUv = aPosition * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

const visibleCovers = new WeakSet();
const activeReveals = new WeakMap();

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
}

async function reveal(cover) {
  const image = cover.querySelector('img');
  await image.decode();
  if (!visibleCovers.has(cover) || reducedMotion.matches || activeReveals.has(cover)) return;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false });
  if (!gl) return;
  let finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    activeReveals.delete(cover);
    cover.classList.remove('is-revealing');
    canvas.remove();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  try {
    const program = gl.createProgram();
    gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program));
    }
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);

    const time = gl.getUniformLocation(program, 'uTime');
    const progress = gl.getUniformLocation(program, 'uProgress');
    const resolution = gl.getUniformLocation(program, 'uRes');
    gl.uniform2f(gl.getUniformLocation(program, 'uImageRes'), image.naturalWidth, image.naturalHeight);

    const start = performance.now();
    let hoverStart = -Infinity;
    activeReveals.set(cover, {
      finish,
      replay() {
        const now = performance.now();
        if (now - start >= 1500 && now - hoverStart >= 1500) hoverStart = now;
      }
    });

    function draw(now) {
      if (finished) return;
      if (reducedMotion.matches) {
        finish();
        return;
      }

      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(cover.clientWidth * ratio));
      const height = Math.max(1, Math.round(cover.clientHeight * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
        gl.uniform2f(resolution, width, height);
      }

      gl.uniform1f(time, (now - start) / 1000);
      const hoverPhase = (now - hoverStart) / 1500;
      const revealPhase = hoverPhase < 1
        ? Math.max(1 - hoverPhase / .3, (hoverPhase - .3) / .7)
        : Math.min((now - start) / 1500, 1);
      // Keep the demo's resting mask so the animated noise stays visible.
      gl.uniform1f(progress, revealPhase * revealPhase * (3 - 2 * revealPhase));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      requestAnimationFrame(draw);
    }

    canvas.addEventListener('webglcontextlost', finish, { once: true });
    canvas.width = 1;
    canvas.height = 1;
    cover.append(canvas);
    cover.classList.add('is-revealing');
    draw(start);
  } catch (error) {
    finish();
    throw error;
  }
}

for (const card of document.querySelectorAll('.thoughts-card')) {
  const cover = card.querySelector('.thoughts-cover');
  card.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') activeReveals.get(cover)?.replay();
  });
}

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) {
        visibleCovers.add(target);
        reveal(target).catch(error => console.debug('Thoughts image reveal unavailable:', error));
      } else {
        visibleCovers.delete(target);
        activeReveals.get(target)?.finish();
      }
    }
  }, { threshold: 0.15 });

  document.querySelectorAll('.thoughts-cover').forEach(cover => observer.observe(cover));
}
