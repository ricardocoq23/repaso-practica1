const ESTADOS = ['Pendiente', 'En proceso', 'Completada'];
const PRIORIDADES = ['Alta', 'Media', 'Baja'];

function responder(res, codigo, datos) {
  res.writeHead(codigo, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });

  res.end(JSON.stringify(datos));
}

async function leerDatos(req) {
  const partes = [];
  let bytes = 0;

  for await (const parte of req) {
    bytes += parte.length;

    if (bytes > 16384) {
      throw new Error('La solicitud es demasiado grande.');
    }

    partes.push(parte);
  }

  return JSON.parse(Buffer.concat(partes).toString('utf8'));
}

function validar(datos, creando) {
  const errores = {};

  for (const campo of ['nombre', 'materia']) {
    if (
      typeof datos?.[campo] !== 'string' ||
      !datos[campo].trim() ||
      datos[campo].trim().length > 100
    ) {
      errores[campo] = `El campo ${campo} debe tener entre 1 y 100 caracteres.`;
    }
  }

  if (!PRIORIDADES.includes(datos?.prioridad)) {
    errores.prioridad = 'Selecciona una prioridad: Alta, Media o Baja.';
  }

  if (!creando && !ESTADOS.includes(datos?.estado)) {
    errores.estado = 'Selecciona un estado válido.';
  }

  // Un cliente tampoco puede crear una actividad con otro estado.
  if (
    creando &&
    datos?.estado !== undefined &&
    datos.estado !== 'Pendiente'
  ) {
    errores.estado = 'Las actividades nuevas deben comenzar en Pendiente.';
  }

  return errores;
}

// Controlador: recibe las solicitudes, valida y llama al modelo.
function crearControlador(modelo) {
  return async (req, res, ruta) => {
    const coincidencia = ruta.match(
      /^\/api\/actividades\/([a-zA-Z0-9-]+)$/
    );

    const coleccion = ruta === '/api/actividades';

    if (!coleccion && !coincidencia) return false;

    const id = coincidencia?.[1];

    if (req.method === 'GET') {
      const datos = id ? modelo.buscar(id) : modelo.listar();

      responder(
        res,
        datos ? 200 : 404,
        datos || { error: 'Actividad no encontrada.' }
      );

    } else if (
      (coleccion && req.method === 'POST') ||
      (id && req.method === 'PUT')
    ) {
      let datos;

      try {
        datos = await leerDatos(req);
      } catch (error) {
        responder(res, 400, {
          error: error instanceof SyntaxError
            ? 'El JSON enviado no es válido.'
            : error.message
        });

        return true;
      }

      const creando = req.method === 'POST';
      const errores = validar(datos, creando);

      if (Object.keys(errores).length) {
        responder(res, 400, {
          error: 'Revisa los campos del formulario.',
          errores
        });

        return true;
      }

      const campos = {
        nombre: datos.nombre.trim(),
        materia: datos.materia.trim(),
        prioridad: datos.prioridad,
        estado: datos.estado
      };

      const actividad = creando
        ? modelo.crear(campos)
        : modelo.actualizar(id, campos);

      responder(
        res,
        actividad ? (creando ? 201 : 200) : 404,
        actividad || { error: 'Actividad no encontrada.' }
      );

    } else if (id && req.method === 'DELETE') {
      const eliminada = modelo.eliminar(id);

      responder(
        res,
        eliminada ? 200 : 404,
        eliminada
          ? { mensaje: 'Actividad eliminada.' }
          : { error: 'Actividad no encontrada.' }
      );

    } else {
      res.setHeader(
        'Allow',
        coleccion ? 'GET, POST' : 'GET, PUT, DELETE'
      );

      responder(res, 405, {
        error: 'Método no permitido.'
      });
    }

    return true;
  };
}

module.exports = { crearControlador, responder };