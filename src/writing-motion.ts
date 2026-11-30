import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const section = document.querySelector<HTMLElement>('#writing');
const frame = section?.querySelector<HTMLElement>('.writing-art-frame');
const content = section?.lastElementChild as HTMLElement | null;

if (section && frame && content) {
  gsap.matchMedia().add('(min-width: 900px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)', () => {
    if (section.offsetHeight > innerHeight) return;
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
    const timeline = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: 'top 1px',
        end: '+=120%',
        pin: true,
        scrub: 0.4,
        invalidateOnRefresh: true,
        onEnter: () => {
          hideContent();
          content.style.clipPath = 'inset(0 0 0 100%)';
        },
        onLeaveBack: resetToNatural,
        onRefresh: (self) => {
          if (!self.isActive && self.progress === 0) resetToNatural();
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
    timeline.fromTo(frame, { ...centered, scale: () => Math.min(section.offsetWidth / frame.offsetWidth, section.offsetHeight / frame.offsetHeight) }, { scale: 1, duration: 0.4, immediateRender: false })
      .to(frame, { x: 0, y: 0, duration: 1 });
    timeline.to(content, { clipPath: 'inset(0 0 0 0px)', duration: 0.25 }, '+=0');
    if (!timeline.scrollTrigger?.isActive && timeline.scrollTrigger?.progress === 0) resetToNatural();
    return () => { timeline.scrollTrigger?.kill(); timeline.kill(); resetToNatural(); };
  });
}
