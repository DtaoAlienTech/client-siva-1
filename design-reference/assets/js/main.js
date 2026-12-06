// Scroll animations — safe version with immediate fallback
function revealAll() {
  document.querySelectorAll('.fade').forEach(function(el) {
    el.classList.add('show');
  });
}

// Try IntersectionObserver with fallback
if ('IntersectionObserver' in window) {
  var io = new IntersectionObserver(function(entries) {
    entries.forEach(function(e) {
      if (e.isIntersecting) { e.target.classList.add('show'); }
    });
  }, { threshold: 0, rootMargin: '50px' });
  document.querySelectorAll('.fade').forEach(function(el) { io.observe(el); });
  // Fallback: show all after 300ms in case observer doesn't fire
  setTimeout(revealAll, 300);
} else {
  revealAll();
}

// Nav scroll shadow
window.addEventListener('scroll', function() {
  document.getElementById('nav').style.boxShadow = scrollY > 50 ? '0 2px 20px rgba(0,0,0,.08)' : '';
});

// Category select
function selCat(el) {
  document.querySelectorAll('.cat-card').forEach(function(c) { c.classList.remove('sel'); });
  el.classList.add('sel');
}

// Add to cart
document.querySelectorAll('.pc-btn').forEach(function(b) {
  b.addEventListener('click', function() {
    var o = this.textContent;
    this.textContent = '✓ Added!';
    this.style.background = '#2a6e43';
    var self = this;
    setTimeout(function() { self.textContent = o; self.style.background = ''; }, 1800);
  });
});
