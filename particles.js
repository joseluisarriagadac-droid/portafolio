(() => {
  const canvas = document.getElementById('particles-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('No se encontró el canvas de partículas.');
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el contexto 2D del canvas.');
  }

  const colors = [
    [56, 189, 248],
    [96, 165, 250],
    [129, 140, 248],
    [192, 132, 252],
    [255, 255, 255]
  ];
  const particles = [];
  const mouse = { x: -1000, y: -1000 };
  const spacing = 38;
  const sideWidthRatio = 0.32;
  const maxLineDistance = 56;
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let elapsed = 0;
  let previousTime = 0;
  let animationFrame = 0;

  function createParticle(x, y, side) {
    const colorIndex = Math.random() < 0.15
      ? colors.length - 1
      : Math.floor(Math.random() * (colors.length - 1));

    return {
      baseX: x,
      baseY: y,
      x,
      y,
      side,
      color: colors[colorIndex],
      phaseX: Math.random() * Math.PI * 2,
      phaseY: Math.random() * Math.PI * 2,
      pulsePhase: Math.random() * Math.PI * 2,
      frequency: 0.4 + Math.random() * 0.6,
      amplitudeX: 3 + Math.random() * 5,
      amplitudeY: 4 + Math.random() * 6,
      radius: 1.8 + Math.random() * 1.8,
      alpha: 0.15 + Math.random() * 0.25
    };
  }

  function createParticles() {
    particles.length = 0;
    const sideWidth = width * sideWidthRatio;

    for (let y = spacing / 2; y < height; y += spacing) {
      const rowOffset = (Math.floor(y / spacing) % 2) * (spacing / 2);

      for (let x = spacing / 2; x < sideWidth; x += spacing) {
        const leftX = x + rowOffset;
        const rightX = width - x - rowOffset;

        if (leftX < sideWidth) {
          particles.push(createParticle(leftX, y, 'left'));
        }
        if (rightX > width - sideWidth) {
          particles.push(createParticle(rightX, y, 'right'));
        }
      }
    }
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    createParticles();
  }

  function updateParticles(deltaTime) {
    elapsed += deltaTime;

    for (const particle of particles) {
      const waveX = Math.sin(
        elapsed * particle.frequency * 0.7 + particle.phaseX + particle.baseY * 0.015
      ) * particle.amplitudeX;
      const waveY = Math.cos(
        elapsed * particle.frequency * 0.5 + particle.phaseY + particle.baseX * 0.015
      ) * particle.amplitudeY;
      let targetX = particle.baseX + waveX;
      let targetY = particle.baseY + waveY;

      const dx = particle.x - mouse.x;
      const dy = particle.y - mouse.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 130 && distance > 0) {
        const force = (1 - distance / 130) * 18;
        targetX += (dx / distance) * force;
        targetY += (dy / distance) * force;
      }

      const distanceFromEdge = particle.side === 'left'
        ? particle.baseX
        : width - particle.baseX;
      const edgeFade = Math.max(
        0,
        1 - (distanceFromEdge / (width * sideWidthRatio)) * 0.85
      );
      const pulse = (
        Math.sin(elapsed * 1.2 - particle.baseY * 0.008 + particle.pulsePhase) + 1
      ) / 2;

      particle.alpha = (0.12 + pulse * 0.4) * edgeFade;
      particle.x += (targetX - particle.x) * 0.12;
      particle.y += (targetY - particle.y) * 0.12;
    }
  }

  function drawConnections() {
    const cellSize = maxLineDistance;
    const cells = new Map();

    for (let index = 0; index < particles.length; index += 1) {
      const particle = particles[index];
      const cellX = Math.floor(particle.x / cellSize);
      const cellY = Math.floor(particle.y / cellSize);
      const key = `${cellX},${cellY}`;
      const cell = cells.get(key) || [];
      cell.push(index);
      cells.set(key, cell);
    }

    ctx.lineWidth = 0.75;
    for (let index = 0; index < particles.length; index += 1) {
      const particle = particles[index];
      if (particle.alpha < 0.2) continue;

      const cellX = Math.floor(particle.x / cellSize);
      const cellY = Math.floor(particle.y / cellSize);
      for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
        for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
          const nearby = cells.get(`${cellX + offsetX},${cellY + offsetY}`) || [];
          for (const otherIndex of nearby) {
            if (otherIndex <= index) continue;
            const other = particles[otherIndex];
            if (other.side !== particle.side || other.alpha < 0.2) continue;

            const dx = particle.x - other.x;
            const dy = particle.y - other.y;
            const distance = Math.hypot(dx, dy);
            if (distance >= maxLineDistance) continue;

            const alpha = (1 - distance / maxLineDistance)
              * Math.min(particle.alpha, other.alpha) * 0.4;
            ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(particle.x, particle.y);
            ctx.lineTo(other.x, other.y);
            ctx.stroke();
          }
        }
      }
    }
  }

  function drawParticles() {
    ctx.clearRect(0, 0, width, height);
    drawConnections();

    for (const particle of particles) {
      if (particle.alpha <= 0.01) continue;
      const [red, green, blue] = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${particle.alpha})`;
      ctx.fill();
    }
  }

  function animate(currentTime) {
    const deltaTime = previousTime
      ? Math.min((currentTime - previousTime) / 1000, 0.1)
      : 0;
    previousTime = currentTime;
    updateParticles(deltaTime);
    drawParticles();
    animationFrame = window.requestAnimationFrame(animate);
  }

  window.addEventListener('resize', resize);
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement);
  window.addEventListener('pointermove', (event) => {
    const bounds = canvas.getBoundingClientRect();
    mouse.x = event.clientX - bounds.left;
    mouse.y = event.clientY - bounds.top;
  });
  window.addEventListener('pointerleave', () => {
    mouse.x = -1000;
    mouse.y = -1000;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      window.cancelAnimationFrame(animationFrame);
      previousTime = 0;
    } else {
      animationFrame = window.requestAnimationFrame(animate);
    }
  });

  resize();
  animationFrame = window.requestAnimationFrame(animate);
})();
