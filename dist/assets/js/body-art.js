// Minimal accessible lightbox for /body-art/: a native <dialog>, arrows and Esc, focus returns to the photo that opened it.
// window.baLightbox.open(photos, index, opener, onClose) opens the same dialog for a given list of photos.
(function () {
  var dlg = document.getElementById('baLb');
  if (!dlg || typeof dlg.showModal !== 'function') return; // without it the links simply open the large photo
  var img = document.getElementById('baLbImg'), cap = document.getElementById('baLbCap'), count = document.getElementById('baLbCount');
  var list = [], cur = 0, opener = null, done = null;
  function show(i) {
    cur = (i + list.length) % list.length;
    var p = list[cur];
    // the AVIF file when the browser takes it (a <picture> off the page picks it), else the webp
    var pic = document.createElement('picture'), av = document.createElement('source'), pre = new Image();
    av.type = 'image/avif'; av.srcset = p.src.replace(/\.webp$/, '.avif'); pic.appendChild(av); pic.appendChild(pre);
    pre.onload = function () { if (list[cur] === p) img.src = pre.currentSrc || p.src; };
    pre.onerror = function () { if (list[cur] === p) img.src = p.src; };
    pre.src = p.src;
    img.alt = p.alt;
    img.width = p.w; img.height = p.h;
    cap.textContent = p.cap || '';
    count.textContent = (cur + 1) + ' / ' + list.length;
  }
  // photos: [{src, alt, w, h, cap}]; onClose(index) is told which photo was showing when it closed
  function open(photos, i, from, onClose) {
    list = photos; opener = from || null; done = onClose || null;
    show(i); dlg.showModal(); document.getElementById('baLbClose').focus();
  }
  var links = Array.prototype.slice.call(document.querySelectorAll('.ba-item a'));
  var photos = links.map(function (a) {
    var credit = a.parentNode.querySelector('.ba-credit');
    return {src: a.getAttribute('href'), alt: a.querySelector('img').alt, w: a.dataset.w, h: a.dataset.h, cap: credit ? credit.textContent : ''};
  });
  links.forEach(function (a, i) {
    a.addEventListener('click', function (e) { e.preventDefault(); open(photos, i, a); });
  });
  // #<photo id> (from the home-page wall) opens the lightbox at that photo
  var hashId = decodeURIComponent(location.hash.slice(1));
  if (hashId) links.some(function (a, i) {
    if (a.getAttribute('href').indexOf('/' + hashId + '-') < 0) return false;
    open(photos, i, a); return true;
  });
  document.getElementById('baLbPrev').addEventListener('click', function () { show(cur - 1); });
  document.getElementById('baLbNext').addEventListener('click', function () { show(cur + 1); });
  document.getElementById('baLbClose').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('keydown', function (e) {
    var rtl = document.documentElement.dir === 'rtl';
    if (e.key === 'ArrowRight') { show(cur + (rtl ? -1 : 1)); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { show(cur + (rtl ? 1 : -1)); e.preventDefault(); }
  });
  dlg.addEventListener('close', function () { img.removeAttribute('src'); if (opener) opener.focus(); var f = done; done = null; if (f) f(cur); });
  window.baLightbox = {open: open, dialog: dlg};
})();
