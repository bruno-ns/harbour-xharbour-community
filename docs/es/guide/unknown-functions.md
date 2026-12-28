# Funciones y métodos que no existen

## Por qué

El compilador comprueba un archivo cada vez, así que un nombre de función mal escrito solo aparece al enlazar el programa, y el de un método solo cuando se ejecuta la línea. Esta comprobación muestra ambos **mientras escribes**.

## Qué se informa

| Mensaje | Cuándo |
| :------ | :--- |
| *Function 'x' was not found.* | La función no está en este archivo, no es una rutina pública de otro archivo y no es una función conocida |
| *Method 'x' was not found in class 'TFoo'.* | Ni la clase del objeto ni sus clases padre tienen el método |

```harbour
FUNCTION Main()
   LOCAL oCustomer := TCustomer():New()

   Validate()            // encontrado
   Validte()             // informado
   oCustomer:Save()      // encontrado
   oCustomer:Sav()       // informado
RETURN NIL

STATIC FUNCTION Validate()
RETURN .T.

CLASS TCustomer
   METHOD New() CONSTRUCTOR
   METHOD Save()
ENDCLASS
```

## Dónde busca la extensión

Una función se encuentra cuando es:

1. una rutina o clase del mismo archivo (pública o `STATIC`);
2. una rutina o clase pública de otro archivo de la carpeta abierta, hasta `harbour.workspaceDepth` niveles de subcarpetas;
3. de los fuentes de `harbour.libraryPaths` (`.prg`, `.ch` y fuentes C con `HB_FUNC`);
4. declarada por un include o por el propio archivo: `#xtranslate`, `#define`, palabras de las reglas `#command`, `REQUEST`, `EXTERNAL`, funciones de DLL;
5. una función de Harbour, xHarbour o sus contribs;
6. incluida en `harbour.diagnostics.knownFunctions`.

Una rutina `STATIC` de **otro** archivo se informa, porque no se puede llamar desde aquí.

Para evitar falsas alarmas, un método solo se comprueba cuando se conoce la clase del objeto (`o := TCustomer():New()`, `::`, `DEFINE DIALOG oDlg`) y también todas sus clases padre. Las clases con declaraciones que la extensión no conoce, como `ERROR HANDLER`, no se comprueban. Tampoco `@Foo()`, las macros (`&nombre()`) ni `DO Foo`.

## Cómo configurarlo

La comprobación viene activada. `harbour.diagnostics.unknownFunctions` admite `off`, `hint` (subrayado leve, fuera del panel Problemas), `information` (predeterminado) y `warning`.

```json
{
  "harbour.diagnostics.unknownFunctions": "information",
  "harbour.diagnostics.knownFunctions": ["Imp*", "SendReceipt"],
  "harbour.libraryPaths": ["C:\\fwh\\source"],
  "harbour.workspaceDepth": 3
}
```

Para una función de una biblioteca compilada, pulsa la bombilla (<kbd>Ctrl</kbd>+<kbd>.</kbd>) y elige **Añadir 'x' a las funciones conocidas**: el nombre se guarda en la configuración del área de trabajo.

## Preguntas

| Pregunta | Respuesta |
| :------- | :----- |
| Se informa una función de mi proyecto | Probablemente está en una subcarpeta: pon `harbour.workspaceDepth` por encima de 0. |
| Se informan funciones de FiveWin como `MsgInfo` | Añade la carpeta de los fuentes de FiveWin a `harbour.libraryPaths`. |
| Se informa una función de una `.lib` o DLL | Añade su nombre, o un patrón, a `harbour.diagnostics.knownFunctions`. |
