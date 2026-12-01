import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const section = document.querySelector<HTMLElement>('#writing');
const frame = section?.querySelector<HTMLElement>('.writing-art-frame');
const content = section?.lastElementChild as HTMLElement | null;

let completed = false;

if (section && frame && content) {
  gsap.matchMedia().add('(min-width: 900px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)', () => {
    if (completed || document.body.classList.contains('title-paused') || section.offsetHeight > innerHeight ||
        (location.hash && location.hash !== '#top') ||
        performance.getEntriesByType('navigation').some(entry => (entry as PerformanceNavigationTiming).type === 'back_forward') ||
        (!document.documentElement.hasAttribute('data-writing-pending') && scrollY > 0 && section.getBoundingClientRect().top < innerHeight)) return;
    const hideContent = () => {
      content.inert = true;
      content.setAttribute('aria-hidden', 'true');
    };
    const revealContent = () => {
      content.inert = false;
      content.removeAttribute('aria-hidden');
    };
    const updateReveal = () => {
      const clear = Math.max(0, Math.min(content.offsetWidth, frame.getBoundingClientRect().right - content.getBoundingClientRect().left));
      content.style.clipPath = `inset(0 0 0 ${clear}px)`;
      if (clear < content.offsetWidth) revealContent();
      else hideContent();
    };
    const resetToNatural = () => {
      revealContent();
      gsap.set([frame, content], { clearProps: 'transform,opacity,visibility,clip-path' });
    };
    const centered = {
      x: () => {
        const column = frame.offsetParent as HTMLElement;
        return innerWidth / 2 - (section.getBoundingClientRect().left + column.offsetLeft + frame.offsetLeft + frame.offsetWidth / 2);
      },
      y: () => {
        const column = frame.offsetParent as HTMLElement;
        return section.offsetHeight / 2 - (column.offsetTop + frame.offsetTop + frame.offsetHeight / 2);
      },
    };
    const prepare = () => {
      hideContent();
      content.style.clipPath = 'inset(0 0 0 100%)';
      gsap.set(frame, { ...centered, scale: Math.min(section.offsetWidth / frame.offsetWidth, section.offsetHeight / frame.offsetHeight) });
    };
    prepare();
    let finishFrame = 0;
    const finish = () => {
      if (completed) return;
      completed = true;
      cancelAnimationFrame(finishFrame);
      const anchor = section.nextElementSibling ?? section.parentElement?.nextElementSibling;
      const pastPinStart = scrollY >= (timeline.scrollTrigger?.start ?? Infinity);
      const before = pastPinStart ? anchor?.getBoundingClientRect().top : undefined;
      pauseObserver.disconnect();
      window.removeEventListener('hashchange', navigate);
      document.removeEventListener('keydown', keyboard);
      content.removeEventListener('focusin', finish);
      timeline.scrollTrigger?.kill();
      timeline.kill();
      resetToNatural();
      if (anchor && before !== undefined) window.scrollBy(0, anchor.getBoundingClientRect().top - before);
      ScrollTrigger.refresh();
    };
    const navigate = () => {
      if (location.hash && location.hash !== '#top') finish();
    };
    const keyboard = (event: KeyboardEvent) => { if (event.key === 'Tab') finish(); };
    const pauseObserver = new MutationObserver(() => {
      if (document.body.classList.contains('title-paused')) finish();
    });
    pauseObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('hashchange', navigate);
    document.addEventListener('keydown', keyboard);
    content.addEventListener('focusin', finish);
    const timeline = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: 'top 1px',
        end: '+=120%',
        pin: true,
        scrub: 0.4,
        invalidateOnRefresh: true,
        onLeave: () => { finishFrame = requestAnimationFrame(finish); },
        onEnterBack: () => cancelAnimationFrame(finishFrame),
        onLeaveBack: (self) => {
          cancelAnimationFrame(finishFrame);
          self.getTween()?.pause();
          timeline.progress(0);
          prepare();
        },
        onRefresh: (self) => {
          if (!self.isActive && self.progress === 0) prepare();
        },
      },
      onUpdate: () => {
        if (!timeline.scrollTrigger?.isActive) return;
        if (timeline.time() <= 0.4) {
          hideContent();
          content.style.clipPath = 'inset(0 0 0 100%)';
        } else updateReveal();
      },
    });
    timeline.fromTo(frame, { ...centered, scale: () => Math.min(section.offsetWidth / frame.offsetWidth, section.offsetHeight / frame.offsetHeight) }, { scale: 1, duration: 0.4, immediateRender: false })
      .to(frame, { x: 0, y: 0, duration: 1 });
    timeline.to(content, { clipPath: 'inset(0 0 0 0px)', duration: 0.25 }, '+=0');
    if (!timeline.scrollTrigger?.isActive && timeline.scrollTrigger?.progress === 0) prepare();
    return () => {
      cancelAnimationFrame(finishFrame);
      pauseObserver.disconnect();
      window.removeEventListener('hashchange', navigate);
      document.removeEventListener('keydown', keyboard);
      content.removeEventListener('focusin', finish);
      timeline.scrollTrigger?.kill();
      timeline.kill();
      resetToNatural();
    };
  });
}
delete document.documentElement.dataset.writingPending;
