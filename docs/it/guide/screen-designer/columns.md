# Colonne di una griglia

Una griglia (`XBROWSE`, o quella della sua libreria) ha le colonne disegnate e modificate nel designer. Il designer scrive i comandi delle colonne nel `.prg` e li rilegge, così non serve scrivere `oBrw:aCols[ 3 ]:nDataStrAlign := AL_RIGHT` a mano.

Sotto, il percorso completo: dalla griglia vuota al codice. Ogni passo di questa pagina ha la sua animazione.

## Aggiungere colonne

1. Metti una **griglia (XBROWSE)** nella schermata e selezionala.
2. Nelle proprietà, in **Colonne**, scegli da dove vengono i **Dati** (array, array di hash, alias o oggetto query) e scrivi l'**Origine**.
3. Clicca **Aggiungi colonna**, oppure **Importa** per crearle tutte dal SQL, JSON o elenco di nomi negli appunti.
4. Genera il `.prg` con <kbd>Shift</kbd>+<kbd>F7</kbd>.

**Importa** legge i nomi di una `SELECT` (anche come scritta in un `.prg`, con `+ ;`), le chiavi del primo elenco di oggetti di un JSON di esempio, o nomi separati da virgole. Se gli appunti non hanno nulla di questo, lo chiede. Una schermata con un dataset nel vassoio offre anche **Dal dataset**.

![Aggiungere una griglia e le colonne e generare il codice](/motion/browse-columns.en.gif)

## Modificarle

- **Nel disegno:** clicca un titolo per selezionare la colonna, trascinalo per riordinare, trascina il bordo destro per cambiare la larghezza. Durante il trascinamento la larghezza in pixel segue il mouse, e le altre colonne con la stessa larghezza vengono indicate ed evidenziate.
- **Nel pannello delle proprietà:** titolo, campo, larghezza, allineamento, maschera, modifica, opzioni del combo (una `valore = testo` per riga), colori, carattere, immagini, somma nel piè di pagina.
- **Modifica colonne...:** tutte le colonne in una tabella.
- **ƒ:** crea una `STATIC FUNCTION` vuota nel `.prg` per una validazione o un evento e la chiama.

![Ridimensionare e spostare le colonne, le proprietà, le opzioni di un combo e la tabella delle colonne](/motion/browse-columns-edit.en.gif)

## Il codice

Ogni griglia sceglie il suo **Stile del codice**:

| Stile | Cosa viene scritto |
| :--- | :--- |
| Un comando per colonna | `ADD COLUMN TO XBROWSE oBrw DATA ... HEADER 'Nome' SIZE 120` |
| Elenchi e righe per colonna | `FIELDS`, `HEADERS` e `FIELDSIZES` nel `REDEFINE`, poi `oBrw:aCols[ n ]:...` |

## Modifiche scritte nel .prg

Salvando il `.prg` le colonne tornano nella schermata. Una riga su una colonna che il designer non conosce (`oCol:nDataLines := 2`) resta con quella colonna e viene riscritta. Si legge solo il codice tra `// designer:begin` e `// designer:end`: le griglie scritte a mano altrove non vengono mai modificate.

![Una colonna modificabile, una funzione di validazione, un titolo cambiato nel .prg e i due stili di codice](/motion/browse-columns-code.en.gif)

## Quando non funziona

- **`LOCAL` duplicato per l'origine dei dati:** il designer dichiara l'array. Togli **Dichiara la variabile** se il tuo codice lo dichiara già.
- **Il valore modificato non viene salvato:** con un oggetto query il designer non sa come salvarlo: compila **Dopo la modifica**.
- **Le colonne non sono nel `.prg`:** genera di nuovo con <kbd>Shift</kbd>+<kbd>F7</kbd>; la griglia ha bisogno di almeno una colonna.

## Colonne nella propria griglia

Un componente di una [libreria](./libraries) ha le colonne quando ha un `grid`. `command` è il comando di una colonna, e ogni proprietà dice come il suo valore diventa codice: `clause` (parole del comando), `code` (una riga dopo) o `array` (un elemento di una clausola a elenco della griglia).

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

## Formato del codice

Ogni griglia con colonne riceve un commento di titolo, e ogni colonna un commento con il numero e il titolo, con una riga vuota prima della successiva. Il comando della colonna è diviso con `;`: il dato, l'aspetto (titolo, larghezza, allineamento, maschera) e una riga per ciascuna delle altre clausole. Le righe `oCol:` restano rientrate sotto la colonna. I pulsanti consecutivi condividono un titolo, senza righe vuote tra loro. Salvando la schermata nell'editor, una regione nel vecchio formato viene riscritta; i commenti digitati dentro la regione non vengono conservati. Quando il `.prg` collegato non ha la regione `// designer:begin`, la barra di stato avvisa che non è stato aggiornato.
