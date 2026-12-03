(() => {
  const album = document.querySelector('[data-album]');
  const stage = album.querySelector('.album-stage');
  const cards = [...album.querySelectorAll('.album-card')];
  const toolbar = album.querySelector('.album-toolbar');
  const viewButtons = [...album.querySelectorAll('[data-view]')];
  const chapterList = album.querySelector('.album-chapters');
  const help = toolbar.querySelector('[data-orbit-help]');
  const viewer = document.querySelector('.photo-viewer');
  const viewerTitle = viewer.querySelector('#photo-title');
  const viewerImage = viewer.querySelector('img');
  const viewerCount = viewer.querySelector('.viewer-count');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // Retain a common 3D origin, with six positions chosen to frame the title at rest.
  const positions = [
    [-0.68, -0.57, 0.46], [0.07, -0.95, -0.31], [-0.84, 0.46, -0.28],
    [0.72, -0.56, 0.39], [0.83, 0.39, 0.42], [-0.04, 0.94, 0.34]
  ].map(vector => {
    const length = Math.hypot(...vector);
    return vector.map(axis => axis / length);
  });

  let yaw = 0;
  let pitch = 0;
  let radiusX = 0;
  let radiusY = 0;
  let radiusZ = 0;
  let velocityX = 0;
  let velocityY = 0;
  let frame = 0;
  let drag = null;
  let suppressClick = false;
  let current = 0;
  let activeTrigger;

  function paint() {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosX = Math.cos(pitch);
    const sinX = Math.sin(pitch);

    cards.forEach((card, index) => {
      const [x, y, z] = positions[index];
      const horizontal = x * cosY + z * sinY;
      const intermediate = z * cosY - x * sinY;
      const vertical = y * cosX - intermediate * sinX;
      const depth = y * sinX + intermediate * cosX;
      card.style.transform = `translate3d(${horizontal * radiusX}px, ${vertical * radiusY}px, ${depth * radiusZ}px) translate(-50%, -50%)`;
      card.style.setProperty('--shade', String(.38 * (1 - depth) / 2));
    });
  }

  function measure() {
    if (album.dataset.view !== 'orbit') return;
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    const narrow = width < 550;
    const cardWidth = Math.min(256, Math.max(79, width * (narrow ? .285 : .215)));
    radiusX = (width - cardWidth) * (narrow ? .43 : .48);
    radiusY = height * (narrow ? .33 : .31);
    radiusZ = Math.min(133, width * .185);
    stage.style.setProperty('--photo-width', `${cardWidth}px`);
    stage.style.setProperty('--album-perspective', `${Math.max(650, width)}px`);
    stage.style.setProperty('--title-depth', `${radiusZ * .72}px`);
    paint();
  }

  function stopSpin() {
    cancelAnimationFrame(frame);
    frame = 0;
    velocityX = 0;
    velocityY = 0;
  }

  function rotate(dx, dy) {
    yaw = (yaw + dx) % (2 * Math.PI);
    const pitchLimit = .56;
    pitch = Math.max(-pitchLimit, Math.min(pitchLimit, pitch + dy));
    paint();
  }

  function spin() {
    velocityX *= .91;
    velocityY *= .91;
    if (Math.hypot(velocityX, velocityY) < .001) {
      stopSpin();
      return;
    }
    rotate(velocityX, velocityY);
    frame = requestAnimationFrame(spin);
  }

  function setView(view) {
    stopSpin();
    drag = null;
    stage.classList.remove('is-dragging');
    album.dataset.view = view;
    viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
    help.hidden = view !== 'orbit';
    if (view === 'orbit') {
      measure();
    } else {
      cards.forEach(card => {
        card.style.removeProperty('transform');
        card.style.removeProperty('--shade');
      });
    }
  }

  stage.addEventListener('pointerdown', event => {
    if (album.dataset.view !== 'orbit' || event.button !== 0 || !event.isPrimary) return;
    stopSpin();
    suppressClick = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, active: false, lastMove: event.timeStamp };
  });

  stage.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.active) {
      if (Math.hypot(dx, dy) < 7) return;
      if (event.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx)) {
        drag = null;
        return;
      }
      drag.active = true;
      stage.setPointerCapture(event.pointerId);
      stage.classList.add('is-dragging');
    }

    const slide = .006;
    const dxAngle = dx * slide;
    const dyAngle = dy * slide;
    velocityX = Math.max(-.075, Math.min(.075, dxAngle * .54));
    velocityY = Math.max(-.045, Math.min(.045, dyAngle * .54));
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.lastMove = event.timeStamp;
    rotate(dxAngle, dyAngle);
  });

  function endDrag(event) {
    if (drag?.id !== event.pointerId) return;
    if (drag.active) {
      suppressClick = true;
      stage.classList.remove('is-dragging');
      if (event.type === 'pointerup' && event.timeStamp - drag.lastMove < 75 && !reducedMotion.matches) {
        frame = requestAnimationFrame(spin);
      }
    }
    drag = null;
  }

  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('lostpointercapture', endDrag);
  stage.addEventListener('dragstart', event => event.preventDefault());
  stage.addEventListener('click', event => {
    if (suppressClick && event.detail > 0) {
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    }
  }, { capture: true });

  function updateViewer() {
    const card = cards[current];
    viewerTitle.textContent = card.dataset.title;
    viewerImage.src = card.href;
    viewerImage.alt = card.querySelector('img').alt;
    viewerCount.textContent = `${current + 1} de ${cards.length}`;
  }

  function openViewer(index, trigger) {
    stopSpin();
    current = index;
    activeTrigger = trigger;
    updateViewer();
    viewer.showModal();
  }

  cards.forEach((card, index) => {
    card.addEventListener('click', event => {
      if (typeof viewer.showModal !== 'function' || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openViewer(index, card);
    });

    if (typeof viewer.showModal === 'function') {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chapter';
      button.textContent = card.dataset.title;
      button.addEventListener('click', () => openViewer(index, button));
      chapterList.append(button);
    }
  });

  function changeViewer(step) {
    current = (current + step + cards.length) % cards.length;
    updateViewer();
  }

  viewer.querySelectorAll('[data-viewer-step]').forEach(button => {
    button.addEventListener('click', () => changeViewer(Number(button.dataset.viewerStep)));
  });
  viewer.querySelector('[data-viewer-close]').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    const bounds = viewer.getBoundingClientRect();
    if (event.target === viewer &&
      (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) {
      viewer.close();
    }
  });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      changeViewer(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  viewer.addEventListener('close', () => activeTrigger?.focus({ preventScroll: true }));
  viewButtons.forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
  new ResizeObserver(measure).observe(stage);
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) setView('grid');
  });

  setView(reducedMotion.matches ? 'grid' : 'orbit');
  toolbar.hidden = false;
  chapterList.hidden = chapterList.childElementCount === 0;
})();
