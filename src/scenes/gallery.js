const motion=matchMedia('(prefers-reduced-motion: no-preference)');
const hover=matchMedia('(hover:hover)');
const elements=document.querySelectorAll('.film,.project,.essay,.exhibit,.video-work,.note-row,.entry');
if(elements.length && 'IntersectionObserver' in window){
  const appear=new IntersectionObserver((entries,observer)=>{
    for(const entry of entries){
      if(!entry.isIntersecting) continue;
      const item=entry.target;
      if(motion.matches && entry.boundingClientRect.top>innerHeight*.59){
        item.classList.add('arriving');
        item.addEventListener('animationend',()=>item.classList.remove('arriving'),{once:true});
      }
      observer.unobserve(item);
    }
  });
  for(const item of elements){
    appear.observe(item);
    const windowFrame=item.querySelector('.art-window');
    if(!windowFrame) continue;
    item.addEventListener('pointermove',event=>{
      if(!motion.matches || !hover.matches || event.pointerType==='touch') return;
      const rect=item.getBoundingClientRect();
      const x=(event.clientX-rect.left)/rect.width-.5;
      const y=(event.clientY-rect.top)/rect.height-.5;
      windowFrame.style.setProperty('--pitch',(-y*4).toFixed(2)+'deg');
      windowFrame.style.setProperty('--yaw',(x*5.2).toFixed(2)+'deg');
    });
    item.addEventListener('pointerleave',()=>{
      windowFrame.style.removeProperty('--pitch');
      windowFrame.style.removeProperty('--yaw');
    });
  }
}
