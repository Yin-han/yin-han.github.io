const perspectives = [
  { title: 'Immersive experiences', description: 'Where creativity comes to life' },
  { title: 'Infinite Perspective', description: 'Explore new dimensions' },
  { title: 'Inside the Universe', description: 'Immerse yourself in the extraordinary' },
  { title: 'Cinematic GSAP Scroll Experiences' }
];

const imageSources = Array.from({ length: 12 }, (_, index) =>
  new URL(`../codrops-reference/public/img/img${index + 1}.webp`, import.meta.url).href
);
const canvas = document.querySelector('#life-scene');
const track = document.querySelector('#life-scroll-track');
const loader = document.querySelector('.life-loader');
const textElements = [...document.querySelectorAll('.life-perspective')];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const cylinderVertex = `
  attribute vec2 uv;
  attribute vec3 position;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const cylinderFragment = `
  precision highp float;
  uniform sampler2D tMap;
  uniform float uDarkness;
  varying vec2 vUv;
  void main() {
    vec4 tex = texture2D(tMap, vUv);
    tex.rgb *= (1.0 - uDarkness);
    gl_FragColor = tex;
  }
`;

const particleVertex = `
  attribute vec3 position;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const particleFragment = `
  precision highp float;
  uniform vec3 uColor;
  uniform float uOpacity;
  void main() {
    gl_FragColor = vec4(uColor, uOpacity);
  }
`;

function drawImageCover(context, image, x, y, width, height) {
  const imageRatio = image.naturalWidth / image.naturalHeight;
  const canvasRatio = width / height;
  let sourceX = 0;
  let sourceY = 0;
  let sourceWidth = image.naturalWidth;
  let sourceHeight = image.naturalHeight;

  if (imageRatio > canvasRatio) {
    sourceWidth = image.naturalHeight * canvasRatio;
    sourceX = (image.naturalWidth - sourceWidth) / 2;
  } else {
    sourceHeight = image.naturalWidth / canvasRatio;
    sourceY = (image.naturalHeight - sourceHeight) / 2;
  }

  context.save();
  context.translate(x, y + height);
  context.scale(1, -1);
  context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, width, height);
  context.restore();
}

function createCylinderGeometry(gl, GeometryClass, radius, height, radialSegments, heightSegments) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let y = 0; y <= heightSegments; y++) {
    const v = y / heightSegments;
    const yPosition = (v - 0.5) * height;

    for (let x = 0; x <= radialSegments; x++) {
      const u = x / radialSegments;
      const angle = u * Math.PI * 2;
      positions.push(Math.cos(angle) * radius, yPosition, Math.sin(angle) * radius);
      uvs.push(u, 1 - v);
    }
  }

  for (let y = 0; y < heightSegments; y++) {
    for (let x = 0; x < radialSegments; x++) {
      const a = y * (radialSegments + 1) + x;
      const b = a + radialSegments + 1;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  return new GeometryClass(gl, {
    position: { size: 3, data: new Float32Array(positions) },
    uv: { size: 2, data: new Float32Array(uvs) },
    index: { data: new Uint16Array(indices) }
  });
}

function createParticleGeometry(gl, GeometryClass, index, config, height) {
  const positions = [];
  const startAngle = (index / config.numParticles) * Math.PI * 2;
  const isTopHalf = index < config.numParticles / 2;
  const yPosition = isTopHalf
    ? height * 0.7 + Math.random() * height * 0.3
    : -height + Math.random() * height * 0.3;

  for (let segment = 0; segment <= config.segments; segment++) {
    const angle = startAngle + config.angleSpan * (segment / config.segments);
    positions.push(Math.cos(angle) * config.radius, yPosition, Math.sin(angle) * config.radius);
  }

  return {
    geometry: new GeometryClass(gl, {
      position: { size: 3, data: new Float32Array(positions) }
    }),
    userData: {
      baseAngle: startAngle,
      angleSpan: config.angleSpan,
      baseY: yPosition,
      speed: 0.5 + Math.random(),
      radius: config.radius
    }
  };
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Unable to load Life Bits image: ${source}`));
    image.src = source;
  });
}

function showFailure(error) {
  console.error('Life Bits could not load the 3D experience.', error);
  const message = document.createElement('p');
  message.className = 'life-loader__error';
  message.textContent = 'The 3D experience could not be loaded. Please check your connection and reload the page.';
  loader?.append(message);
  loader?.querySelector('span')?.remove();
  loader?.setAttribute('role', 'alert');
}

async function initialize() {
  if (!canvas || !track || !loader) throw new Error('Life Bits page elements are missing.');

  const { Renderer, Camera, Transform, Texture, Program, Mesh, Geometry } =
    await import('https://esm.sh/ogl@1.0.11');
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const CustomEase = window.CustomEase;
  if (!gsap || !ScrollTrigger || !CustomEase) {
    throw new Error('GSAP, ScrollTrigger, or CustomEase failed to load.');
  }

  gsap.registerPlugin(ScrollTrigger, CustomEase);
  CustomEase.create('cinematicSilk', '0.45, 0.05, 0.55, 0.95');
  CustomEase.create('cinematicSmooth', '0.25, 0.1, 0.25, 1');
  CustomEase.create('cinematicFlow', '0.33, 0, 0.2, 1');
  CustomEase.create('cinematicLinear', '0.4, 0, 0.6, 1');

  const isMobile = window.innerWidth < 768;
  const cylinderRadius = window.innerWidth > 768 ? 2.5 : 2.2;
  const cylinderHeight = window.innerWidth > 768 ? 2 : 1.2;
  const particleConfig = { numParticles: 12, radius: 3.3, segments: 20, angleSpan: 0.3 };
  const renderer = new Renderer({
    canvas,
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    alpha: true,
    antialias: true
  });
  const gl = renderer.gl;
  gl.clearColor(0, 0, 0, 1);
  gl.disable(gl.CULL_FACE);

  const camera = new Camera(gl, { fov: isMobile ? 50 : 45, aspect: window.innerWidth / window.innerHeight });
  camera.position.set(0, 0, isMobile ? 6 : 8);
  const scene = new Transform();
  const geometry = createCylinderGeometry(gl, Geometry, cylinderRadius, cylinderHeight, 64, 1);
  const hardwareLimit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const textureLimit = isMobile ? 2048 : Math.min(hardwareLimit, 8192);
  const imageWidth = 1024;
  const imageHeight = 1024;
  const atlas = document.createElement('canvas');
  const scale = Math.min(1, textureLimit / (imageWidth * imageSources.length));
  atlas.width = Math.floor(imageWidth * imageSources.length * scale);
  atlas.height = Math.floor(imageHeight * scale);
  const context = atlas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Unable to prepare the Life Bits image texture.');

  const images = await Promise.all(imageSources.map(loadImage));
  images.forEach((image, index) => {
    const left = Math.floor((index / images.length) * atlas.width);
    const right = Math.floor(((index + 1) / images.length) * atlas.width);
    drawImageCover(context, image, left, 0, right - left, atlas.height);
  });

  const texture = new Texture(gl, {
    wrapS: gl.CLAMP_TO_EDGE,
    wrapT: gl.CLAMP_TO_EDGE,
    minFilter: gl.LINEAR,
    magFilter: gl.LINEAR,
    generateMipmaps: false
  });
  texture.image = atlas;
  texture.needsUpdate = true;

  const cylinderProgram = new Program(gl, {
    vertex: cylinderVertex,
    fragment: cylinderFragment,
    uniforms: { tMap: { value: texture }, uDarkness: { value: 0.3 } },
    cullFace: null
  });
  const cylinder = new Mesh(gl, { geometry, program: cylinderProgram });
  cylinder.setParent(scene);
  cylinder.rotation.y = 0.5;
  const cylinderScale = (isMobile ? 1.8 : 2.5) / cylinderRadius;
  cylinder.scale.set(cylinderScale, cylinderScale, cylinderScale);

  const particleMeshes = [];
  for (let index = 0; index < particleConfig.numParticles; index++) {
    const { geometry: particleGeometry, userData } = createParticleGeometry(
      gl,
      Geometry,
      index,
      particleConfig,
      cylinderHeight
    );
    const program = new Program(gl, {
      vertex: particleVertex,
      fragment: particleFragment,
      uniforms: {
        uColor: { value: [1, 1, 1] },
        uOpacity: { value: 0 }
      },
      transparent: true,
      depthTest: true
    });
    const particle = new Mesh(gl, { geometry: particleGeometry, program, mode: gl.LINE_STRIP });
    particle.userData = userData;
    particle.setParent(scene);
    particleMeshes.push(particle);
  }

  const cameraState = { x: 0, y: 0, z: isMobile ? 6 : 8, rotation: 0 };
  let lastRotation = 0;
  let velocity = 0;
  let animationFrame = 0;

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.perspective({
      fov: window.innerWidth < 768 ? 50 : 45,
      aspect: window.innerWidth / window.innerHeight
    });
    const scaleFactor = window.innerWidth < 768 ? 1.8 / cylinderRadius : 2.5 / cylinderRadius;
    cylinder.scale.set(scaleFactor, scaleFactor, scaleFactor);
    ScrollTrigger.refresh();
  }

  window.addEventListener('resize', resize);

  if (reducedMotion) {
    textElements[0]?.style.setProperty('opacity', '1');
  } else {
    const cameraTimeline = gsap.timeline({
      scrollTrigger: {
        trigger: track,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 1
      }
    });

    cameraTimeline
      .to(cameraState, { x: 0, y: 0, z: isMobile ? 6 : 8, duration: 1, ease: 'cinematicSilk' })
      .to(cameraState, { x: 0, y: 5, z: 5, duration: 1, ease: 'cinematicFlow' })
      .to(cameraState, { x: 1.5, y: 2, z: 2, duration: 2, ease: 'cinematicLinear' })
      .to(cameraState, { x: 0.5, y: 0, z: 0.8, duration: 3.5, ease: 'power1.inOut' })
      .to(cameraState, { x: -6, y: -1, z: isMobile ? 6 : 8, duration: 1, ease: 'cinematicSmooth' });

    cameraTimeline.to(cylinder.rotation, { y: '+=28.27', duration: 8.5, ease: 'none' }, 0);

    const sectionDuration = 100 / perspectives.length;
    textElements.forEach((element, index) => {
      const start = index * sectionDuration;
      const end = (index + 1) * sectionDuration;
      gsap.timeline({
        scrollTrigger: {
          trigger: track,
          start: `${start}% top`,
          end: `${end}% top`,
          scrub: 0.8
        }
      })
        .fromTo(element, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'cinematicSmooth' })
        .to(element, { opacity: 1, duration: 0.6, ease: 'none' })
        .to(element, { opacity: 0, duration: 0.2, ease: 'cinematicSmooth' });
    });

    ScrollTrigger.refresh();
  }

  loader.classList.add('is-hidden');
  window.setTimeout(() => loader.remove(), 550);

  function render() {
    camera.position.set(cameraState.x, cameraState.y, cameraState.z);
    camera.lookAt([0, 0, 0]);

    const currentRotation = cylinder.rotation.y;
    velocity = currentRotation - lastRotation;
    lastRotation = currentRotation;
    const speed = Math.abs(velocity) * 100;
    const isRotating = Math.abs(velocity) > 0.0001;

    particleMeshes.forEach(particle => {
      const { userData } = particle;
      const targetOpacity = isRotating ? Math.min(speed * 3, 0.95) : 0;
      const opacity = particle.program.uniforms.uOpacity.value;
      particle.program.uniforms.uOpacity.value = opacity + (targetOpacity - opacity) * 0.15;

      if (!isRotating) return;
      userData.baseAngle += velocity * userData.speed * 1.5;
      const positions = particle.geometry.attributes.position.data;
      for (let segment = 0; segment <= particleConfig.segments; segment++) {
        const angle = userData.baseAngle + userData.angleSpan * (segment / particleConfig.segments);
        positions[segment * 3] = Math.cos(angle) * userData.radius;
        positions[segment * 3 + 1] = userData.baseY;
        positions[segment * 3 + 2] = Math.sin(angle) * userData.radius;
      }
      particle.geometry.attributes.position.needsUpdate = true;
    });

    renderer.render({ scene, camera });
    animationFrame = window.requestAnimationFrame(render);
  }

  render();
  window.addEventListener('pagehide', () => {
    window.cancelAnimationFrame(animationFrame);
    window.removeEventListener('resize', resize);
    ScrollTrigger.getAll().forEach(trigger => trigger.kill());
    renderer.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }, { once: true });
}

initialize().catch(showFailure);
