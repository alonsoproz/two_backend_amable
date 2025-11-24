// smooth scroll accesible para anchors
document.querySelectorAll('a[href^="#"]').forEach(a=>{
  a.addEventListener('click', function(e){
    const target = document.querySelector(this.getAttribute('href'));
    if(!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // enfoque accesible posterior
    setTimeout(() => target.setAttribute('tabindex','-1'), 500);
    setTimeout(() => target.focus({ preventScroll: true }), 600);
  });
});

