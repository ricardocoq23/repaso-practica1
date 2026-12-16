const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ActividadModelo = require('./modelos/actividad');

const {
  crearControlador,
  responder
} = require('./controladores/actividades');

function crearAplicacion(
  archivo = process.env.BASE_DATOS ||
  path.join(__dirname, 'datos', 'actividades.sqlite')
) {
  const modelo = new ActividadModelo(archivo);
  const controlar = crearControlador(modelo);

  const publicos = {
    '/': ['index.html', 'text/html'],
    '/app.js': ['app.js', 'text/javascript'],
    '/estilos.css': ['estilos.css', 'text/css']
  };

  const servidor = http.createServer(async (req, res) => {
    try {
      const ruta = new URL(req.url, 'http://localhost').pathname;

      if (await controlar(req, res, ruta)) return;

      const recurso = Object.hasOwn(publicos, ruta)
        ? publicos[ruta]
        : null;

      if (recurso && req.method === 'GET') {
        const contenido = fs.readFileSync(
          path.join(__dirname, '..', 'frontend', recurso[0])
        );

        res.writeHead(200, {
          'Content-Type': recurso[1] + '; charset=utf-8'
        });

        return res.end(contenido);
      }

      responder(res, 404, {
        error: 'Ruta no encontrada.'
      });

    } catch (error) {
      console.error(error);

      responder(res, 500, {
        error: 'No se pudo consultar o guardar la información. Intenta de nuevo.'
      });
    }
  });

  servidor.on('close', () => modelo.cerrar());

  return servidor;
}

if (require.main === module) {
  const servidor = crearAplicacion();

  servidor.listen(
    Number(process.env.PORT || 3000),
    '127.0.0.1',
    () => {
      console.log(
        'Sistema de gestión escolar: http://127.0.0.1:' +
        servidor.address().port
      );
    }
  );

  for (const senal of ['SIGINT', 'SIGTERM']) {
    process.on(senal, () => servidor.close());
  }
}

module.exports = { crearAplicacion };