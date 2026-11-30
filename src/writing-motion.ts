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
    hideContent();
    gsap.set(content, { autoAlpha: 0 });
    const timeline = gsap.timeline({
      scrollTrigger: { trigger: section, start: 'top top', end: '+=120%', pin: true, scrub: 0.4, invalidateOnRefresh: true },
    });
    const centered = {
      x: () => {
        const column = frame.offsetParent as HTMLElement;
        return innerWidth / 2 - (section.getBoundingClientRect().left + column.offsetLeft + frame.offsetLeft + frame.offsetWidth / 2);
      },
      y: () => {
        const column = frame.offsetParent as HTMLElement;
        return innerHeight / 2 - (column.offsetTop + frame.offsetTop + frame.offsetHeight / 2);
      },
    };
    timeline.fromTo(frame, { ...centered, scale: 1.35 }, { scale: 1, duration: 0.4 })
      .to(frame, { x: 0, y: 0, duration: 1 });
    timeline.to(content, { autoAlpha: 1, duration: 0.25, onStart: revealContent, onReverseComplete: hideContent }, '+=0.05');
    return () => { timeline.scrollTrigger?.kill(); timeline.kill(); gsap.set([frame, content], { clearProps: 'transform,opacity,visibility' }); revealContent(); };
  });
}
