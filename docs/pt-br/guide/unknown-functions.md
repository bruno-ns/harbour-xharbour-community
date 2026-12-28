# Funções e métodos que não existem

## Por quê

O compilador verifica um arquivo por vez, então o nome de uma função digitado errado só aparece na ligação do programa, e o de um método só quando a linha é executada. Esta verificação mostra os dois **enquanto você digita**.

## O que é informado

| Mensagem | Quando |
| :------ | :--- |
| *Function 'x' was not found.* | A função não está neste arquivo, não é uma rotina pública de outro arquivo e não é uma função conhecida |
| *Method 'x' was not found in class 'TFoo'.* | Nem a classe do objeto nem as classes-pai têm o método |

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

## Onde a extensão procura

Uma função é encontrada quando é:

1. uma rotina ou classe do mesmo arquivo (pública ou `STATIC`);
2. uma rotina ou classe pública de outro arquivo da pasta aberta, até `harbour.workspaceDepth` níveis de subpastas;
3. dos fontes de `harbour.libraryPaths` (`.prg`, `.ch` e fontes C com `HB_FUNC`);
4. declarada por um include ou pelo próprio arquivo: `#xtranslate`, `#define`, palavras das regras `#command`, `REQUEST`, `EXTERNAL`, funções de DLL;
5. uma função do Harbour, do xHarbour ou dos contribs;
6. listada em `harbour.diagnostics.knownFunctions`.

Uma rotina `STATIC` de **outro** arquivo é informada, porque não pode ser chamada daqui.

Para evitar alarmes falsos, um método só é verificado quando a classe do objeto é conhecida (`o := TCustomer():New()`, `::`, `DEFINE DIALOG oDlg`) e todas as suas classes-pai também. Classes com declarações que a extensão não conhece, como `ERROR HANDLER`, não são verificadas. `@Foo()`, macros (`&nome()`) e `DO Foo` também não.

## Como configurar

A verificação vem ligada. `harbour.diagnostics.unknownFunctions` aceita `off`, `hint` (sublinhado leve, fora do painel Problemas), `information` (padrão) e `warning`.

```json
{
  "harbour.diagnostics.unknownFunctions": "information",
  "harbour.diagnostics.knownFunctions": ["Imp*", "SendReceipt"],
  "harbour.libraryPaths": ["C:\\fwh\\source"],
  "harbour.workspaceDepth": 3
}
```

Para uma função de biblioteca compilada, clique na lâmpada (<kbd>Ctrl</kbd>+<kbd>.</kbd>) e escolha **Adicionar 'x' às funções conhecidas**: o nome é gravado nas configurações da área de trabalho.

## Perguntas

| Pergunta | Resposta |
| :------- | :----- |
| Uma função do meu projeto é informada | Provavelmente está em uma subpasta: defina `harbour.workspaceDepth` acima de 0. |
| Funções do FiveWin como `MsgInfo` são informadas | Adicione a pasta dos fontes do FiveWin em `harbour.libraryPaths`. |
| Uma função de uma `.lib` ou DLL é informada | Adicione o nome, ou um padrão, em `harbour.diagnostics.knownFunctions`. |
