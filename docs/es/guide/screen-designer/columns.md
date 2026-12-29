# Columnas de una rejilla

Una rejilla (`XBROWSE`, o la de su biblioteca) tiene las columnas dibujadas y editadas en el diseñador. El diseñador escribe los comandos de las columnas en el `.prg` y los vuelve a leer, así no hay que escribir `oBrw:aCols[ 3 ]:nDataStrAlign := AL_RIGHT` a mano.

Abajo, el camino completo: de la rejilla vacía al código. Cada paso de esta página tiene su animación.

## Añadir columnas

1. Coloque una **rejilla (XBROWSE)** en la pantalla y selecciónela.
2. En las propiedades, en **Columnas**, elija de dónde vienen los **Datos** (array, array de hashes, alias u objeto de consulta) y escriba el **Origen**.
3. Pulse **Añadir columna**, o **Importar** para crearlas todas a partir del SQL, JSON o lista de nombres del portapapeles.
4. Genere el `.prg` con <kbd>Shift</kbd>+<kbd>F7</kbd>.

**Importar** lee los nombres de un `SELECT` (también escrito en un `.prg`, con `+ ;`), las claves de la primera lista de objetos de un JSON de ejemplo, o nombres separados por comas. Si el portapapeles no tiene nada de esto, pregunta. Una pantalla con un dataset en la bandeja ofrece además **Del dataset**.

![Añadir una rejilla y sus columnas y generar el código](/motion/browse-columns.en.gif)

## Editarlas

- **En el dibujo:** pulse un título para seleccionar la columna, arrástrelo para reordenar, arrastre su borde derecho para cambiar el ancho. Mientras arrastra, el ancho en píxeles acompaña al ratón, y las demás columnas con el mismo ancho se indican y se resaltan.
- **En el panel de propiedades:** título, campo, ancho, alineación, máscara, edición, opciones del combo (una `valor = texto` por línea), colores, fuente, imágenes, suma en el pie.
- **Editar columnas...:** todas las columnas en una tabla.
- **ƒ:** crea una `STATIC FUNCTION` vacía en el `.prg` para una validación o evento y la llama.

![Cambiar el ancho y mover columnas, sus propiedades, las opciones de un combo y la tabla de columnas](/motion/browse-columns-edit.en.gif)

## El código

Cada rejilla elige su **Estilo del código**:

| Estilo | Qué se escribe |
| :--- | :--- |
| Un comando por columna | `ADD COLUMN TO XBROWSE oBrw DATA ... HEADER 'Nombre' SIZE 120` |
| Listas y líneas por columna | `FIELDS`, `HEADERS` y `FIELDSIZES` en el `REDEFINE`, luego `oBrw:aCols[ n ]:...` |

## Cambios escritos en el .prg

Al guardar el `.prg`, las columnas vuelven a la pantalla. Una línea sobre una columna que el diseñador no conoce (`oCol:nDataLines := 2`) se conserva con esa columna y se vuelve a escribir. Solo se lee el código entre `// designer:begin` y `// designer:end`: las rejillas escritas a mano en otro lugar nunca se modifican.

![Una columna editable, una función de validación, un título cambiado en el .prg y los dos estilos de código](/motion/browse-columns-code.en.gif)

## Cuando no funciona

- **`LOCAL` duplicado en el origen de los datos:** el diseñador declara el array. Desmarque **Declarar la variable** si su código ya lo declara.
- **El valor editado no se guarda:** con un objeto de consulta el diseñador no sabe cómo guardarlo: rellene **Después de editar**.
- **Las columnas no están en el `.prg`:** genere de nuevo con <kbd>Shift</kbd>+<kbd>F7</kbd>; la rejilla necesita al menos una columna.

## Columnas en su propia rejilla

Un componente de una [biblioteca](./libraries) tiene columnas cuando tiene un `grid`. `command` es el comando de una columna, y cada propiedad dice cómo su valor se convierte en código: `clause` (palabras del comando), `code` (una línea después) o `array` (un elemento de una cláusula en lista de la rejilla).

```json
{
  "name": "EXBROWSE",
  "grid": {
    "styles": ["arrays", "command"],
    "command": "ADD EXCOLUMN {col} TO {grid} {clauses}",
    "arrays": { "fields": { "clause": "FIELDS", "wrap": true } },
    "properties": [
      { "name": "FIELD", "kind": "text", "preview": "field", "clause": "FIELD {value}", "array": "fields" },
      { "name": "SIZE", "preview": "width", "clause": "SIZE {value}" },
      { "name": "HIDE", "kind": "flag", "preview": "hidden", "code": "{col}:lHide := .T." }
    ]
  }
}
```

## Formato del código

Cada rejilla con columnas recibe un comentario de título, y cada columna un comentario con su número y su título, con una línea en blanco antes de la siguiente. El comando de la columna se divide con `;`: el dato, la apariencia (título, ancho, alineación, máscara) y una línea para cada una de las demás cláusulas. Las líneas `oCol:` quedan sangradas bajo su columna. Los botones seguidos comparten un título, sin líneas en blanco entre ellos. Guardar la pantalla en el editor reescribe una región con el formato antiguo; los comentarios escritos dentro de la región no se conservan. Cuando el `.prg` vinculado no tiene la región `// designer:begin`, la barra de estado avisa que no se actualizó.
