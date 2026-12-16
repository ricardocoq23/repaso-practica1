const { DatabaseSync } = require('node:sqlite');
const { mkdirSync } = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

// Modelo: toda la persistencia queda encapsulada aquí,
// con consultas parametrizadas.
class ActividadModelo {
  constructor(archivo) {
    if (archivo !== ':memory:') {
      mkdirSync(path.dirname(archivo), { recursive: true });
    }

    this.db = new DatabaseSync(archivo);

    this.db.exec(`
      PRAGMA busy_timeout = 5000;

      CREATE TABLE IF NOT EXISTS actividades (
        id TEXT PRIMARY KEY,
        nombre TEXT NOT NULL CHECK(length(trim(nombre)) BETWEEN 1 AND 100),
        materia TEXT NOT NULL CHECK(length(trim(materia)) BETWEEN 1 AND 100),
        estado TEXT NOT NULL DEFAULT 'Pendiente'
          CHECK(estado IN ('Pendiente', 'En proceso', 'Completada')),
        prioridad TEXT NOT NULL CHECK(prioridad IN ('Alta', 'Media', 'Baja'))
      );
    `);
  }

  listar() {
    return this.db.prepare(
      'SELECT * FROM actividades ORDER BY rowid DESC'
    ).all();
  }

  buscar(id) {
    return this.db.prepare(
      'SELECT * FROM actividades WHERE id = ?'
    ).get(id);
  }

  crear({ nombre, materia, prioridad }) {
    const id = randomUUID();

    this.db.prepare(
      'INSERT INTO actividades (id, nombre, materia, prioridad) VALUES (?, ?, ?, ?)'
    ).run(id, nombre, materia, prioridad);

    return this.buscar(id);
  }

  actualizar(id, { nombre, materia, estado, prioridad }) {
    const resultado = this.db.prepare(
      'UPDATE actividades SET nombre = ?, materia = ?, estado = ?, prioridad = ? WHERE id = ?'
    ).run(nombre, materia, estado, prioridad, id);

    return resultado.changes ? this.buscar(id) : null;
  }

  eliminar(id) {
    return this.db.prepare(
      'DELETE FROM actividades WHERE id = ?'
    ).run(id).changes > 0;
  }

  cerrar() {
    this.db.close();
  }
}

module.exports = ActividadModelo;