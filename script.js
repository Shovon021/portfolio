/* ==========================================================================
   Sarfaraz Ahamed Shovon — Portfolio Interactions & Smart Media Controller
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const closeMenuBtn = document.getElementById('closeMenuBtn');
  const mainNav = document.getElementById('mainNav');
  const menuOverlay = document.getElementById('menuOverlay');

  function openMenu() {
    mainNav.classList.add('open');
    menuOverlay.classList.add('open');
  }

  function closeMenu() {
    mainNav.classList.remove('open');
    menuOverlay.classList.remove('open');
  }

  if (mobileMenuBtn && closeMenuBtn && mainNav && menuOverlay) {
    mobileMenuBtn.addEventListener('click', openMenu);
    closeMenuBtn.addEventListener('click', closeMenu);
    menuOverlay.addEventListener('click', closeMenu);
  }

  const searchBtn = document.getElementById('searchBtn');
  if (searchBtn) {
    searchBtn.addEventListener('click', () => {
      const query = prompt("What are you looking for?");
      if (query) {
        if (window.find) {
          const found = window.find(query);
          if (!found) alert("No results found for '" + query + "'.");
        } else {
          alert("Search query: " + query);
        }
      }
    });
  }

  // ── Shared Image Hydration (Idempotent) ─────────────────────────────────
  function trackImageLoad(img, container) {
    if (!img) return;
    const markLoaded = () => {
      img.classList.add('loaded');
      if (container && img.classList.contains('active')) {
        container.classList.remove('is-loading');
      }
    };

    if (img.getAttribute('src') && img.complete && img.naturalWidth > 0) {
      markLoaded();
      return;
    }

    if (container && img.classList.contains('active') && img.getAttribute('src')) {
      container.classList.add('is-loading');
    }

    if (img.dataset.loadTracked === 'true') return;
    img.dataset.loadTracked = 'true';

    img.addEventListener('load', markLoaded, { once: true });
    img.addEventListener('error', () => {
      if (container && img.classList.contains('active')) {
        container.classList.remove('is-loading');
      }
    }, { once: true });
  }

  function hydrateImage(img, container) {
    if (!img || img.dataset.hydrated === 'true') return;
    if (img.dataset.srcset) {
      img.setAttribute('srcset', img.dataset.srcset);
      img.removeAttribute('data-srcset');
    }
    if (img.dataset.src) {
      img.setAttribute('src', img.dataset.src);
      img.removeAttribute('data-src');
    }
    img.dataset.hydrated = 'true';
    trackImageLoad(img, container);
  }

  /**
   * Idempotently hydrates deferred images inside any root (section wrapper or carousel).
   * @param {Element} root
   * @param {{ slides?: 'first' | 'all' }} [options]
   */
  function hydrate(root, { slides = 'all' } = {}) {
    if (!root) return;
    if (root.classList.contains('carousel-container')) {
      const imgs = slides === 'first'
        ? root.querySelectorAll('.carousel-img.active')
        : root.querySelectorAll('.carousel-img');
      imgs.forEach((img) => hydrateImage(img, root));
      return;
    }

    const containers = root.querySelectorAll('.carousel-container');
    containers.forEach((container) => {
      if (container.offsetParent === null) return;
      const imgs = slides === 'first'
        ? container.querySelectorAll('.carousel-img.active')
        : container.querySelectorAll('.carousel-img');
      imgs.forEach((img) => hydrateImage(img, container));
    });
  }

  // ── Carousel Controller (Single Timer + Visibility + A11y + Swipe) ─────
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReducedMotion = reducedMotionQuery.matches;
  const carouselStates = new Map();

  function stopAutoPlay(state) {
    if (!state || state.userInteracted) return;
    state.userInteracted = true;
    if (state.track) {
      state.track.setAttribute('aria-live', 'polite');
    }
  }

  function goToSlide(state, direction, { fromUser = false } = {}) {
    const { container, images } = state;
    if (images.length <= 1) return;

    if (fromUser) {
      stopAutoPlay(state);
    }

    // Ensure all slides in this carousel are hydrated on interaction
    hydrate(container, { slides: 'all' });

    const nextIndex = (state.currentIndex + direction + images.length) % images.length;
    const targetImg = images[nextIndex];

    // If auto-playing and next slide isn't ready yet, wait for next tick rather than flashing blank
    if (!fromUser && (!targetImg.getAttribute('src') || !targetImg.complete || targetImg.naturalWidth === 0)) {
      return;
    }

    images[state.currentIndex].classList.remove('active');
    targetImg.classList.add('active');
    state.currentIndex = nextIndex;

    if (targetImg.classList.contains('loaded') || (targetImg.complete && targetImg.naturalWidth > 0)) {
      targetImg.classList.add('loaded');
      container.classList.remove('is-loading');
    } else {
      container.classList.add('is-loading');
      trackImageLoad(targetImg, container);
    }
  }

  const carouselObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          const state = carouselStates.get(entry.target);
          if (!state) return;
          state.isVisible = entry.isIntersecting;
          if (entry.isIntersecting) {
            hydrate(entry.target, { slides: 'all' });
          }
        });
      }, { rootMargin: '200px 0px', threshold: 0.05 })
    : null;

  document.querySelectorAll('.carousel-container').forEach((container) => {
    const track = container.querySelector('.carousel-track');
    const images = track ? Array.from(track.querySelectorAll('.carousel-img')) : [];
    if (images.length === 0) return;

    images.forEach((img) => trackImageLoad(img, container));

    const state = {
      container,
      track,
      images,
      currentIndex: Math.max(0, images.findIndex((img) => img.classList.contains('active'))),
      isVisible: false,
      isHovered: false,
      userInteracted: false,
    };
    carouselStates.set(container, state);

    const prevBtn = container.querySelector('.prev-btn');
    const nextBtn = container.querySelector('.next-btn');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => goToSlide(state, -1, { fromUser: true }));
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => goToSlide(state, 1, { fromUser: true }));
    }

    container.addEventListener('mouseenter', () => { state.isHovered = true; });
    container.addEventListener('mouseleave', () => { state.isHovered = false; });

    container.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goToSlide(state, -1, { fromUser: true });
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goToSlide(state, 1, { fromUser: true });
      }
    });

    let touchStartX = 0;
    let touchStartY = 0;
    container.addEventListener('touchstart', (event) => {
      if (event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    }, { passive: true });

    container.addEventListener('touchend', (event) => {
      if (event.changedTouches.length !== 1) return;
      const dx = event.changedTouches[0].clientX - touchStartX;
      const dy = event.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        goToSlide(state, dx < 0 ? 1 : -1, { fromUser: true });
      }
    }, { passive: true });

    if (carouselObserver) {
      carouselObserver.observe(container);
    } else {
      state.isVisible = true;
      hydrate(container, { slides: 'all' });
    }
  });

  // Single shared auto-play timer for all visible carousels
  let sharedTimer = null;

  function startSharedTimer() {
    if (sharedTimer || prefersReducedMotion || document.hidden || carouselStates.size === 0) return;
    sharedTimer = window.setInterval(() => {
      if (prefersReducedMotion || document.hidden) return;
      carouselStates.forEach((state) => {
        if (
          state.images.length > 1 &&
          state.isVisible &&
          !state.isHovered &&
          !state.userInteracted &&
          state.container.offsetParent !== null
        ) {
          goToSlide(state, 1, { fromUser: false });
        }
      });
    }, 3000);
  }

  function stopSharedTimer() {
    if (!sharedTimer) return;
    clearInterval(sharedTimer);
    sharedTimer = null;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopSharedTimer();
    } else {
      startSharedTimer();
    }
  });

  if (reducedMotionQuery.addEventListener) {
    reducedMotionQuery.addEventListener('change', (event) => {
      prefersReducedMotion = event.matches;
      if (prefersReducedMotion) {
        stopSharedTimer();
      } else {
        startSharedTimer();
      }
    });
  }

  startSharedTimer();

  // ── See More Projects Logic (Expand + Hydrate First Slides) ─────────────
  function setupExpandSection(btnId, sectionId, storageKey, onReveal) {
    const btn = document.getElementById(btnId);
    const section = document.getElementById(sectionId);
    if (!btn || !section) return;

    const reveal = ({ persist }) => {
      section.style.display = 'block';
      btn.style.display = 'none';
      hydrate(section, { slides: 'first' });
      if (onReveal) onReveal();
      if (persist) localStorage.setItem(storageKey, 'true');
    };

    if (localStorage.getItem(storageKey) === 'true') {
      reveal({ persist: false });
    } else {
      section.style.display = 'none';
      btn.style.display = 'inline-block';
    }

    btn.addEventListener('click', () => reveal({ persist: true }));
  }

  setupExpandSection('seeMoreProjectsBtn', 'extraProjects', 'extraProjectsExpanded');
  setupExpandSection('seeMoreProjectsBtn2', 'extraProjects2', 'extraProjects2Expanded', () => {
    const githubLinkSection = document.getElementById('githubLinkSection');
    if (githubLinkSection) githubLinkSection.style.display = 'block';
  });
});
