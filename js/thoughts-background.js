document.addEventListener('DOMContentLoaded', () => {
  const page = document.querySelector('.brain-sparks-page');
  const canvas = document.querySelector('.brain-field');
  const context = canvas?.getContext('2d');
  if (!page || !canvas || !context) {
    console.error('Brain Sparks could not initialize its interactive background.');
    return;
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const pointer = { x: -1000, y: -1000, active: false };
  const particles = [];
  let width = 0;
  let height = 0;
  let frame = 0;

  function resizeCanvas() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    particles.length = 0;
    const count = Math.min(58, Math.max(28, Math.round((width * height) / 26000)));
    for (let index = 0; index < count; index++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 0.6 + Math.random() * 1.2,
        speedX: (Math.random() - 0.5) * 0.13,
        speedY: (Math.random() - 0.5) * 0.12
      });
    }
    window.cancelAnimationFrame(frame);
    draw();
  }

  function draw() {
    context.clearRect(0, 0, width, height);
    const scrollOffset = (window.scrollY * 0.025) % Math.max(height, 1);
    const positions = particles.map(particle => {
      if (!reducedMotion) {
        particle.x += particle.speedX;
        particle.y += particle.speedY;
        if (particle.x < -10) particle.x = width + 10;
        if (particle.x > width + 10) particle.x = -10;
        if (particle.y < -10) particle.y = height + 10;
        if (particle.y > height + 10) particle.y = -10;
      }

      let y = particle.y - scrollOffset;
      if (y < -12) y += height;
      return { x: particle.x, y, radius: particle.radius };
    });

    context.lineWidth = 0.7;
    for (let first = 0; first < positions.length; first++) {
      for (let second = first + 1; second < positions.length; second++) {
        const a = positions[first];
        const b = positions[second];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (distance > 128) continue;

        const alpha = (1 - distance / 128) * 0.14;
        context.strokeStyle = `rgba(0, 92, 82, ${alpha})`;
        context.beginPath();
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);
        context.stroke();
      }
    }

    positions.forEach(particle => {
      const distance = pointer.active
        ? Math.hypot(particle.x - pointer.x, particle.y - pointer.y)
        : Infinity;
      const emphasis = distance < 170 ? (1 - distance / 170) * 0.7 : 0;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.radius + emphasis, 0, Math.PI * 2);
      context.fillStyle = `rgba(0, 104, 92, ${0.22 + emphasis})`;
      context.fill();
    });

    if (pointer.active) {
      const glow = context.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 180);
      glow.addColorStop(0, 'rgba(0, 189, 169, .10)');
      glow.addColorStop(1, 'rgba(0, 189, 169, 0)');
      context.fillStyle = glow;
      context.fillRect(pointer.x - 180, pointer.y - 180, 360, 360);
    }

    if (!reducedMotion && !document.hidden) {
      frame = window.requestAnimationFrame(draw);
    }
  }

  function resetTilt(element) {
    element.style.setProperty('--tilt-x', '0deg');
    element.style.setProperty('--tilt-y', '0deg');
    element.style.removeProperty('--pointer-x');
    element.style.removeProperty('--pointer-y');
  }

  if (finePointer && !reducedMotion) {
    page.querySelectorAll('[data-tilt]').forEach(element => {
      element.addEventListener('pointermove', event => {
        const bounds = element.getBoundingClientRect();
        const x = (event.clientX - bounds.left) / bounds.width;
        const y = (event.clientY - bounds.top) / bounds.height;
        const limit = element.classList.contains('brain-paper') ? 5 : 3.5;

        element.style.setProperty('--tilt-x', `${(0.5 - y) * limit}deg`);
        element.style.setProperty('--tilt-y', `${(x - 0.5) * limit}deg`);
        element.style.setProperty('--pointer-x', `${x * 100}%`);
        element.style.setProperty('--pointer-y', `${y * 100}%`);
      });

      element.addEventListener('pointerleave', () => resetTilt(element));
    });

    window.addEventListener('pointermove', event => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
    }, { passive: true });

    window.addEventListener('pointerleave', () => {
      pointer.active = false;
    }, { passive: true });
  }

  const revealItems = page.querySelectorAll('[data-reveal]');
  if (!reducedMotion && 'IntersectionObserver' in window) {
    page.classList.add('motion-ready');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

    revealItems.forEach(element => observer.observe(element));
  } else {
    revealItems.forEach(element => element.classList.add('is-visible'));
  }

  window.addEventListener('resize', resizeCanvas, { passive: true });
  document.addEventListener('visibilitychange', () => {
    window.cancelAnimationFrame(frame);
    if (!document.hidden && !reducedMotion) draw();
  });

  resizeCanvas();
});
