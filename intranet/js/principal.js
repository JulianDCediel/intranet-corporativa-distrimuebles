/* Intranet DistriMuebles S.A.S. - funciones de la página (sin librerías externas) */
document.documentElement.classList.add('js');
document.addEventListener('DOMContentLoaded', function () {

  // 1. Marcar en el menú la página actual
  var pagina = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('nav.menu a').forEach(function (a) {
    if (a.getAttribute('href') === pagina) a.classList.add('activo');
  });

  // 2. Menú desplegable en pantallas pequeñas
  var boton = document.querySelector('.hamburguesa');
  var menu = document.querySelector('nav.menu');
  if (boton && menu) boton.addEventListener('click', function () { menu.classList.toggle('abierto'); });

  // 3. Fecha en la barra superior
  var fecha = document.getElementById('fecha-hoy');
  if (fecha) {
    fecha.textContent = new Date().toLocaleDateString('es-CO', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
  }

  // 4. Reloj en vivo y saludo según la hora
  var reloj = document.getElementById('reloj');
  var saludo = document.getElementById('saludo');
  function actualizarReloj() {
    var ahora = new Date();
    if (reloj) reloj.textContent = ahora.toLocaleTimeString('es-CO');
    if (saludo) {
      var h = ahora.getHours();
      saludo.textContent = h < 12 ? '¡Buenos días! ☀️' : (h < 19 ? '¡Buenas tardes! 🌤️' : '¡Buenas noches! 🌙');
    }
  }
  actualizarReloj();
  setInterval(actualizarReloj, 1000);

  // 5. Animación al aparecer + contadores + barras de progreso
  function animarContador(el) {
    var final = parseInt(el.getAttribute('data-numero'), 10);
    var prefijo = el.getAttribute('data-prefijo') || '';
    var sufijo = el.getAttribute('data-sufijo') || '';
    var actual = 0, paso = Math.max(1, Math.ceil(final / 60));
    var t = setInterval(function () {
      actual += paso;
      if (actual >= final) { actual = final; clearInterval(t); }
      el.textContent = prefijo + actual + sufijo;
    }, 25);
  }

  var observador = new IntersectionObserver(function (entradas) {
    entradas.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('visto');
      e.target.querySelectorAll('[data-numero]').forEach(animarContador);
      e.target.querySelectorAll('.barra span').forEach(function (b) {
        b.style.width = b.getAttribute('data-avance');
      });
      observador.unobserve(e.target);
    });
  }, { threshold: 0.15 });
  document.querySelectorAll('.aparecer').forEach(function (el) { observador.observe(el); });

  // Respaldo: si algo no se animó (navegador viejo, captura de pantalla, etc.), mostrarlo igual
  setTimeout(function () {
    document.querySelectorAll('.aparecer:not(.visto)').forEach(function (el) {
      el.classList.add('visto');
      el.querySelectorAll('[data-numero]').forEach(animarContador);
      el.querySelectorAll('.barra span').forEach(function (b) { b.style.width = b.getAttribute('data-avance'); });
      observador.unobserve(el);
    });
  }, 1500);

  // 6. Botón para volver arriba
  var subir = document.getElementById('subir');
  if (subir) {
    window.addEventListener('scroll', function () {
      subir.classList.toggle('visible', window.scrollY > 400);
    });
    subir.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  // 7. Buscador del directorio
  var buscar = document.getElementById('buscar');
  if (buscar) {
    buscar.addEventListener('input', function () {
      var texto = buscar.value.toLowerCase();
      document.querySelectorAll('.tabla-dir tbody tr').forEach(function (fila) {
        fila.style.display = fila.textContent.toLowerCase().indexOf(texto) > -1 ? '' : 'none';
      });
    });
  }
});
