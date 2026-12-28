# Funzioni e metodi che non esistono

## Perché

Il compilatore controlla un file alla volta, quindi un nome di funzione scritto male emerge solo nel collegamento del programma, e quello di un metodo solo quando la riga viene eseguita. Questo controllo mostra entrambi **mentre scrivi**.

## Che cosa viene segnalato

| Messaggio | Quando |
| :------ | :--- |
| *Function 'x' was not found.* | La funzione non è in questo file, non è una routine pubblica di un altro file e non è una funzione nota |
| *Method 'x' was not found in class 'TFoo'.* | Né la classe dell'oggetto né le sue classi padre hanno il metodo |

```harbour
FUNCTION Main()
   LOCAL oCustomer := TCustomer():New()

   Validate()            // trovato
   Validte()             // segnalato
   oCustomer:Save()      // trovato
   oCustomer:Sav()       // segnalato
RETURN NIL

STATIC FUNCTION Validate()
RETURN .T.

CLASS TCustomer
   METHOD New() CONSTRUCTOR
   METHOD Save()
ENDCLASS
```

## Dove cerca l'estensione

Una funzione viene trovata quando è:

1. una routine o classe dello stesso file (pubblica o `STATIC`);
2. una routine o classe pubblica di un altro file della cartella aperta, fino a `harbour.workspaceDepth` livelli di sottocartelle;
3. nei sorgenti di `harbour.libraryPaths` (`.prg`, `.ch` e sorgenti C con `HB_FUNC`);
4. dichiarata da un include o dal file stesso: `#xtranslate`, `#define`, parole delle regole `#command`, `REQUEST`, `EXTERNAL`, funzioni di DLL;
5. una funzione di Harbour, xHarbour o dei loro contrib;
6. elencata in `harbour.diagnostics.knownFunctions`.

Una routine `STATIC` di un **altro** file viene segnalata, perché non può essere chiamata da qui.

Per evitare falsi allarmi, un metodo viene controllato solo quando la classe dell'oggetto è nota (`o := TCustomer():New()`, `::`, `DEFINE DIALOG oDlg`) e lo sono anche tutte le classi padre. Le classi con dichiarazioni che l'estensione non conosce, come `ERROR HANDLER`, non vengono controllate. Neanche `@Foo()`, le macro (`&nome()`) e `DO Foo`.

## Come configurarlo

Il controllo è attivo. `harbour.diagnostics.unknownFunctions` accetta `off`, `hint` (sottolineatura leggera, fuori dal pannello Problemi), `information` (predefinito) e `warning`.

```json
{
  "harbour.diagnostics.unknownFunctions": "information",
  "harbour.diagnostics.knownFunctions": ["Imp*", "SendReceipt"],
  "harbour.libraryPaths": ["C:\\fwh\\source"],
  "harbour.workspaceDepth": 3
}
```

Per una funzione di una libreria compilata, fai clic sulla lampadina (<kbd>Ctrl</kbd>+<kbd>.</kbd>) e scegli **Aggiungi 'x' alle funzioni note**: il nome viene salvato nelle impostazioni dell'area di lavoro.

## Domande

| Domanda | Risposta |
| :------- | :----- |
| Viene segnalata una funzione del mio progetto | Probabilmente è in una sottocartella: imposta `harbour.workspaceDepth` sopra 0. |
| Vengono segnalate funzioni di FiveWin come `MsgInfo` | Aggiungi la cartella dei sorgenti di FiveWin a `harbour.libraryPaths`. |
| Viene segnalata una funzione di una `.lib` o DLL | Aggiungi il nome, o un modello, a `harbour.diagnostics.knownFunctions`. |
