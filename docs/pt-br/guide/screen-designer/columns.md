# Colunas de uma grade

Uma grade (`XBROWSE`, ou uma grade da sua biblioteca) tem as colunas desenhadas e editadas no editor de telas. O editor escreve os comandos das colunas no `.prg` e os lê de volta, então você não precisa escrever `oBrw:aCols[ 3 ]:nDataStrAlign := AL_RIGHT` à mão.

Abaixo, o caminho completo: da grade vazia até o código. Cada etapa desta página tem a sua animação.

## Adicionando colunas

1. Coloque uma **grade (XBROWSE)** na tela e selecione.
2. Nas propriedades, em **Colunas**, escolha de onde vêm os **Dados** (array, array de Hash, alias ou objeto de query) e digite a **Origem** (`aItens`, o alias, a variável da query).
3. Clique em **Adicionar coluna**, ou em **Importar** para criar todas de uma vez a partir do SQL, JSON ou lista de nomes da área de transferência.
4. Gere o `.prg` com <kbd>Shift</kbd>+<kbd>F7</kbd>.

O **Importar** lê os nomes de um `SELECT` (também como escrito num `.prg`, com `+ ;`), as chaves da primeira lista de objetos de um JSON de exemplo, ou nomes separados por vírgula. Se a área de transferência não tiver nada disso, ele pergunta. Uma tela com dataset na bandeja oferece também **Do dataset**.

![Adicionando uma grade e as colunas, e gerando o código](/motion/browse-columns.pt.gif)

## Editando

- **No desenho:** clique no título para selecionar a coluna, arraste para reordenar, arraste a borda direita para mudar a largura. Durante o arraste, a largura em pixels acompanha o mouse, e as outras colunas com a mesma largura são indicadas e contornadas.
- **No painel de propriedades:** título, campo, largura, alinhamento, máscara, edição, opções do combo (uma `valor = texto` por linha), cores, fonte, imagens, soma no rodapé.
- **Editar colunas...:** todas as colunas numa tabela.
- **ƒ:** cria uma `STATIC FUNCTION` vazia no `.prg` para uma validação ou evento e a chama.

![Redimensionando e movendo colunas, propriedades, opções de combo e a tabela de colunas](/motion/browse-columns-edit.pt.gif)

## O código

Cada grade escolhe o **Estilo do código**:

| Estilo | O que é escrito |
| :--- | :--- |
| Um comando por coluna | `ADD COLUMN TO XBROWSE oBrw DATA ... HEADER 'Nome' SIZE 120` |
| Listas e linhas por coluna | `FIELDS`, `HEADERS` e `FIELDSIZES` no `REDEFINE`, depois `oBrw:aCols[ n ]:...` |

## Mudanças escritas no .prg

Ao salvar o `.prg`, as colunas voltam para a tela. Uma linha sobre uma coluna que o editor não conhece (`oCol:nDataLines := 2`) fica guardada com a coluna e é escrita de novo. Só o código entre `// designer:begin` e `// designer:end` é lido: grades escritas à mão em outros lugares nunca são alteradas.

![Uma coluna editável, uma função de validação, um título alterado no .prg e os dois estilos de código](/motion/browse-columns-code.pt.gif)

## Quando não funciona

- **`LOCAL` duplicado na origem dos dados:** o editor declara o array. Desmarque **Declarar a variável** quando o seu código já declara.
- **O valor editado não é gravado:** com objeto de query o editor não sabe como gravar: preencha **Após editar**.
- **As colunas não estão no `.prg`:** gere de novo com <kbd>Shift</kbd>+<kbd>F7</kbd>; a grade precisa de pelo menos uma coluna.

## Colunas na sua própria grade

Um componente de uma [biblioteca](./libraries) tem colunas quando tem um `grid`. `command` é o comando de uma coluna, e cada propriedade diz como o valor vira código: `clause` (palavras do comando), `code` (uma linha depois dele) ou `array` (um item de uma cláusula em lista da grade).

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

## Formato do código

Cada grade com colunas ganha um comentário de título, e cada coluna um comentário com o número e o título dela, com uma linha em branco antes da seguinte. O comando da coluna é quebrado com `;`: o dado, a aparência (título, largura, alinhamento, máscara) e uma linha para cada uma das outras cláusulas. As linhas `oCol:` ficam recuadas sob a coluna. Botões seguidos dividem um título, sem linha em branco entre eles. Salvar a tela no editor reescreve uma região no formato antigo; comentários digitados dentro da região não são mantidos. Quando o `.prg` ligado não tem a região `// designer:begin`, a barra de status avisa que ele não foi atualizado.
