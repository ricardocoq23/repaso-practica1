const $ = (id) => document.getElementById(id);

let actividades = [];
let idEdicion = null;
let enviando = false;

const campos = ['nombre', 'materia', 'prioridad', 'estado'];

async function solicitar(url, opciones) {
  const respuesta = await fetch(url, opciones);
  const datos = await respuesta.json();

  if (!respuesta.ok) {
    const error = new Error(datos.error || 'No se pudo completar la operación.');
    error.campos = datos.errores;
    throw error;
  }

  return datos;
}

function mensaje(texto, error = false) {
  $('mensaje').textContent = texto;
  $('mensaje').classList.toggle('error', error);
}

function errores(lista = {}) {
  for (const campo of campos) {
    $('error-' + campo).textContent = lista[campo] || '';
    $(campo).setAttribute('aria-invalid', lista[campo] ? 'true' : 'false');
  }

  $('error-formulario').textContent = Object.keys(lista).length
    ? 'Corrige los campos indicados.'
    : '';
}

function dibujar() {
  const busqueda = $('buscar').value.trim().toLocaleLowerCase('es');

  const visibles = actividades.filter((a) =>
    (!$('filtro').value || a.estado === $('filtro').value) &&
    (a.nombre + ' ' + a.materia).toLocaleLowerCase('es').includes(busqueda)
  );

  $('actividades').replaceChildren();

  for (const actividad of visibles) {
    const fila = document.createElement('tr');

    for (const campo of campos) {
      if (campo === 'prioridad') continue;

      const celda = document.createElement('td');
      celda.textContent = actividad[campo];

      if (campo === 'nombre') {
        celda.className = 'task-title';
      }

      if (campo === 'estado') {
        const insignia = document.createElement('span');
        insignia.textContent = actividad.estado;

        insignia.className = 'badge ' + {
          Pendiente: 'pending',
          'En proceso': 'progress',
          Completada: 'done'
        }[actividad.estado];

        celda.replaceChildren(insignia);
      }

      fila.append(celda);
    }

    const prioridad = document.createElement('td');
    const insignia = document.createElement('span');

    insignia.textContent = actividad.prioridad;

    insignia.className = 'badge ' + {
      Alta: 'high',
      Media: 'medium',
      Baja: 'low'
    }[actividad.prioridad];

    prioridad.append(insignia);
    fila.append(prioridad);

    const acciones = document.createElement('td');
    const contenedor = document.createElement('div');

    contenedor.className = 'actions';

    for (const [texto, clase, accion] of [
      ['Editar', 'secondary', () => editar(actividad)],
      ['Eliminar', 'danger', () => eliminar(actividad)]
    ]) {
      const boton = document.createElement('button');

      boton.type = 'button';
      boton.textContent = texto;
      boton.className = clase;
      boton.disabled = enviando;
      boton.setAttribute('aria-label', texto + ' ' + actividad.nombre);
      boton.addEventListener('click', accion);

      contenedor.append(boton);
    }

    acciones.append(contenedor);
    fila.append(acciones);
    $('actividades').append(fila);
  }

  $('tabla').hidden = visibles.length === 0;
  $('vacio').hidden = visibles.length > 0;

  $('texto-vacio').textContent = actividades.length
    ? 'No hay actividades que coincidan con los filtros.'
    : 'Todavía no hay actividades.';

  $('resultado').textContent =
    `Mostrando ${visibles.length} de ${actividades.length} actividades`;
}

function editar(actividad) {
  if (enviando) return;

  idEdicion = actividad.id;

  for (const campo of campos) {
    $(campo).value = actividad[campo];
  }

  $('estado').disabled = false;
  $('ayuda-estado').textContent = 'Actualiza el estado según tu avance.';
  $('titulo-formulario').textContent = 'Editar actividad';
  $('guardar').textContent = 'Guardar cambios';
  $('cancelar').hidden = false;

  errores();
  mensaje('');
  $('nombre').focus();
}

function limpiar() {
  idEdicion = null;
  $('formulario').reset();

  $('estado').disabled = true;
  $('ayuda-estado').textContent =
    'Las actividades nuevas comienzan en Pendiente.';

  $('titulo-formulario').textContent = 'Nueva actividad';
  $('guardar').textContent = 'Guardar actividad';
  $('cancelar').hidden = true;

  errores();
}

function bloquear(valor) {
  enviando = valor;
  $('campos').disabled = valor;
  dibujar();
}

async function eliminar(actividad) {
  if (enviando || !window.confirm(`¿Eliminar la actividad «${actividad.nombre}»?`)) {
    return;
  }

  bloquear(true);
  mensaje('');

  try {
    await solicitar('/api/actividades/' + actividad.id, {
      method: 'DELETE'
    });

    actividades = actividades.filter((a) => a.id !== actividad.id);

    if (idEdicion === actividad.id) {
      limpiar();
    }

    mensaje('Actividad eliminada.');
  } catch (error) {
    mensaje(error.message, true);
  } finally {
    bloquear(false);
  }
}

$('cancelar').addEventListener('click', limpiar);
$('buscar').addEventListener('input', dibujar);
$('filtro').addEventListener('change', dibujar);
$('reintentar').addEventListener('click', iniciar);

$('formulario').addEventListener('submit', async (evento) => {
  evento.preventDefault();

  if (enviando) return;

  const datos = Object.fromEntries(
    campos.map((campo) => [campo, $(campo).value.trim()])
  );

  const invalidos = {};

  for (const campo of ['nombre', 'materia']) {
    if (!datos[campo] || datos[campo].length > 100) {
      invalidos[campo] = 'Escribe entre 1 y 100 caracteres.';
    }
  }

  if (!['Alta', 'Media', 'Baja'].includes(datos.prioridad)) {
    invalidos.prioridad = 'Selecciona una prioridad.';
  }

  if (!['Pendiente', 'En proceso', 'Completada'].includes(datos.estado)) {
    invalidos.estado = 'Selecciona un estado válido.';
  }

  errores(invalidos);

  if (Object.keys(invalidos).length) {
    $(Object.keys(invalidos)[0]).focus();
    return;
  }

  const editando = Boolean(idEdicion);

  bloquear(true);
  $('guardar').textContent = 'Guardando…';
  mensaje('');

  try {
    const guardada = await solicitar(
      '/api/actividades' + (editando ? '/' + idEdicion : ''),
      {
        method: editando ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(datos)
      }
    );

    actividades = editando
      ? actividades.map((a) => a.id === guardada.id ? guardada : a)
      : [guardada, ...actividades];

    limpiar();

    mensaje(
      editando
        ? 'Actividad actualizada.'
        : 'Actividad registrada en estado Pendiente.'
    );

  } catch (error) {
    if (error.campos) {
      errores(error.campos);
    }

    $('error-formulario').textContent = error.message;

  } finally {
    bloquear(false);
    $('guardar').textContent = idEdicion
      ? 'Guardar cambios'
      : 'Guardar actividad';
  }
});

async function iniciar() {
  $('reintentar').hidden = true;

  try {
    actividades = await solicitar('/api/actividades');

    mensaje('');
    dibujar();

  } catch (error) {
    mensaje(
      'No se pudieron cargar las actividades. Reintenta la carga.',
      true
    );

    $('resultado').textContent = 'Sin conexión con el servidor';
    $('reintentar').hidden = false;
  }
}

iniciar();