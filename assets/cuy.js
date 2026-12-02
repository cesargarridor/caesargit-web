/* La cobaya de la portada: al tocarla (clic o toque) habla y salta. Sin red, sin cookies. */
(function () {
  var box = document.getElementById("cuy");
  if (!box) return;
  var say = document.getElementById("cuysay");
  var img = box.querySelector("img");
  var phrases = ["¡cuy cuy!", "cuy cuy y tal", "cuy cuy cuy…", "¡wiiik wiiik!", "cuy cuy y tal y tal", "¿git qué? cuy cuy", "¡más lechuga! cuy cuy", "commit, push y cuy cuy"];
  var n = 0, timer = 0, reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function heart(x, y) {
    var h = document.createElement("span");
    h.className = "cuy-heart"; h.textContent = ["♥", "✦", "🥬"][Math.floor(Math.random() * 3)];
    h.style.left = x + "px"; h.style.top = y + "px";
    box.appendChild(h);
    setTimeout(function () { if (h.parentNode) h.parentNode.removeChild(h); }, 1100);
  }
  function talk(ev) {
    n++;
    say.textContent = phrases[(n - 1) % phrases.length];
    say.classList.add("on");
    clearTimeout(timer);
    timer = setTimeout(function () { say.classList.remove("on"); }, 1900);
    if (!reduce) {
      img.classList.remove("hop"); void img.offsetWidth; img.classList.add("hop");
      var r = box.getBoundingClientRect(), x = ev && ev.clientX ? ev.clientX - r.left : r.width / 2, y = ev && ev.clientY ? ev.clientY - r.top : r.height / 3;
      for (var i = 0; i < 3; i++) heart(x + (Math.random() * 40 - 20), y - 10);
    }
  }
  box.addEventListener("pointerdown", talk);
  box.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); talk(); } });
})();
