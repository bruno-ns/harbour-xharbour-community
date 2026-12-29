// Videos of the columns of a browse (XBROWSE) in the screen designer. They are part of the scenes
// of motion.mjs. Each one creates the screen CLIENTS with "New screen" and removes it at the end.
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { cfg, toLocal, POWERSHELL } from '../config.mjs';
import { sleep, keys, command, reset, textRect, clickNotificationButton } from '../vscode.mjs';
import { openDesigner, designerFrame, paletteAdd, setProp, dRect, center } from '../designer.mjs';
import { scenes as designerScenes } from './designer.mjs';

const source = (name) => path.join(toLocal(cfg.workDir), 'project', 'src', name);
const SQL = 'SELECT cad_codigo, cad_nome, cad_tipo, cad_saldo FROM schema.tabela_cadastro';

export const must = (condition, what) => { if (!condition) throw new Error(`the video would not show ${what}`); };

/** Runs with a text in the clipboard of Windows, and puts the previous text back. */
async function withClipboard(text, run) {
  const ps = (script, env = {}) => execSync(`${POWERSHELL} -NoProfile -Command "${script}"`, { env: { ...process.env, ...env } }).toString();
  const set = (value) => ps(`Set-Clipboard -Value ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${Buffer.from(value, 'utf8').toString('base64')}')))`);
  const before = ps('Get-Clipboard -Raw').replace(/\r?\n$/, '');
  set(text);
  try { await run(); } finally { if (before) set(before); }
}

/** Clicks an element of the designer (scrolled into view first). */
export async function press(page, F, selector, text) {
  await F.evaluate((s, t) => {
    const all = [...document.querySelectorAll(s)];
    (t ? all.find((e) => e.textContent.trim() === t) : all[0])?.scrollIntoView({ block: 'center' });
  }, selector, text || null);
  await sleep(300);
  const r = await dRect(F, selector, text);
  must(r, `${text || selector}`);
  const c = center(r);
  await page.mouse.move(c.x, c.y, { steps: 12 });
  await sleep(300);
  await page.mouse.click(c.x, c.y);
  await sleep(900);
}

/**
 * Row of a property by its label: the one of the selected column (after "Column n") when there is
 * one, as `Width` is also a property of the component. Marks it and returns the input's centre.
 */
async function row(F, label) {
  const found = await F.evaluate((label) => {
    const all = [...document.querySelectorAll('#properties h3, #properties .prop')];
    const start = all.findIndex((e) => e.tagName === 'H3' && /^Column \d/.test(e.textContent.trim()));
    const named = (e) => e.classList.contains('prop') && e.querySelector('label')?.childNodes[0]?.textContent.replace(/\s*\*\s*$/, '').trim() === label;
    const match = (start >= 0 && all.slice(start).find(named)) || all.find(named);
    document.querySelectorAll('[data-shots]').forEach((e) => delete e.dataset.shots);
    if (!match) return false;
    match.querySelector('input,select,textarea').dataset.shots = 'input';
    return true;
  }, label);
  must(found, `the property ${label}`);
  await F.evaluate(() => document.querySelector('[data-shots]').scrollIntoView({ block: 'center' }));
  await sleep(300);
  const r = await dRect(F, '[data-shots]');
  return { x: r.x + Math.min(30, r.w / 2), y: r.y + r.h / 2 };
}

/** Moves to the input of a property and clicks it. */
async function click(page, F, label) {
  const at = await row(F, label);
  await page.mouse.move(at.x, at.y, { steps: 12 });
  await sleep(300);
  await page.mouse.click(at.x, at.y);
}

/** Chooses a value of a list of the properties (the native list is not part of the screenshots). */
export async function choose(page, F, label, value) {
  const at = await row(F, label);
  await page.mouse.move(at.x, at.y, { steps: 12 });
  await sleep(500);
  await F.evaluate((value) => {
    const select = document.querySelector('[data-shots]');
    select.value = [...select.options].find((o) => o.value === value || o.textContent === value).value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
  await sleep(900);
}

/** Types in a property as a person does, so the video shows the value arriving. */
export async function fill(page, F, label, value) {
  await click(page, F, label);
  await keys(page, 'Control+A');
  await page.keyboard.type(value, { delay: 60 });
  await page.keyboard.press('Tab');
  await sleep(900);
}

/** Drags from the middle of an element of the drawing. */
async function drag(page, F, selector, dx, { hold = 300 } = {}) {
  const r = await dRect(F, selector);
  must(r, selector);
  const c = center(r);
  await page.mouse.move(c.x, c.y, { steps: 10 });
  await sleep(300);
  await page.mouse.down();
  for (let i = 1; i <= 20; i++) { await page.mouse.move(c.x + (dx * i) / 20, c.y); await sleep(60); }
  await sleep(hold);
}

const column = (n, part) => `#canvas .ctl.primary .gcol[data-column="${n}"] .${part}`;
const header = (page, F, n) => press(page, F, column(n, 'ghead'));

async function removeScreen() {
  for (const f of ['CLIENTS.rc', 'Clients.prg', 'CLIENTS.res']) fs.rmSync(source(f), { force: true });
}

/** The files of an empty screen CLIENTS, made with "New screen" the first time and kept as a model. */
async function emptyScreen(page) {
  const model = path.join(toLocal(cfg.workDir), 'screen-model');
  await reset(page);
  await removeScreen();
  if (!fs.existsSync(model)) {
    await designerScenes['designer-new-screen']({ page, save: async () => {} });
    await reset(page);
    must(fs.existsSync(source('CLIENTS.rc')) && /DIALOG/.test(fs.readFileSync(source('CLIENTS.rc'), 'latin1')), 'the new screen');
    fs.mkdirSync(model);
    for (const f of ['CLIENTS.rc', 'Clients.prg']) fs.copyFileSync(source(f), path.join(model, f));
    return;
  }
  for (const f of ['CLIENTS.rc', 'Clients.prg']) fs.copyFileSync(path.join(model, f), source(f));
  await sleep(1500);
}

/** Side panels as tabs (the properties get the whole height) or one above the other. */
export async function panels(page, F, mode) {
  const tabs = await F.evaluate(() => !!document.querySelector('#sideHeader .side-tab'));
  if (tabs !== (mode === 'tabs')) await press(page, F, `#sideHeader button[title="${await F.evaluate((tabs) => [...document.querySelectorAll('#sideHeader button:not(.side-tab)')].at(-1).title, tabs)}"]`);
}
export const tab = (page, F, text) => press(page, F, '#sideHeader .side-tab', text);

/** An empty screen open in the designer, with the side bar closed. */
export const newScreen = (page) => newBrowse(page, { add: false });

/** A new screen with a browse on it, ready to receive columns. */
async function newBrowse(page, { add = true } = {}) {
  await emptyScreen(page);
  await keys(page, 'Control+B'); // the drawing needs the width of the side bar
  const F = await openDesigner(page, 'CLIENTS.rc');
  // the .rc opened first as text: only the designer stays
  await command(page, 'View: Close Other Editors in Group', { quiet: true });
  await panels(page, F, 'stacked');
  if (add) await addBrowse(page, F);
  return F;
}

async function addBrowse(page, F) {
  // a double click on the palette is lost now and then: one more round before giving up
  await paletteAdd(page, F, 'Browse (XBROWSE)').catch(() => paletteAdd(page, F, 'Browse (XBROWSE)'));
  await setProp(page, F, 'Width', '236');
  await setProp(page, F, 'Height', '96');
  await panels(page, F, 'tabs');
  await tab(page, F, 'Properties');
}

/** The data of the browse and four columns, without showing the steps. */
async function columnsReady(page, F) {
  await choose(page, F, 'Data', 'alias');
  await fill(page, F, 'Source', 'CLIENTS');
  await withClipboard(SQL, async () => { await press(page, F, '#properties button', 'Import'); await sleep(1500); });
  for (const [n, title, width] of [[0, 'Code', '50'], [1, 'Name', '150'], [2, 'Type', '80'], [3, 'Balance', '90']]) {
    await header(page, F, n);
    await fill(page, F, 'Title', title);
    await fill(page, F, 'Width', width);
  }
  await header(page, F, 0);
}

/** Goes to an open editor by clicking its tab, as a person does, and returns the designer's frame. */
async function switchTo(page, name) {
  const at = await page.evaluate((name) => {
    const tab = [...document.querySelectorAll('.tabs-container .tab')].find((t) => t.textContent.trim() === name);
    if (!tab) return null;
    const b = tab.getBoundingClientRect();
    return { x: b.x + b.width / 3, y: b.y + b.height / 2 };
  }, name);
  must(at, `the tab of ${name}`);
  await page.mouse.move(at.x, at.y, { steps: 10 });
  await page.mouse.click(at.x, at.y);
  await sleep(1500);
  return name.endsWith('.rc') ? designerFrame(page) : null;
}

/** Generates the code and leaves the .prg on the screen, at the first line that holds the text. */
async function generate(page, F, text) {
  await press(page, F, '#toolbar button[title*="Shift+F7"]');
  await sleep(3000);
  await reveal(page, text);
}

async function reveal(page, text) {
  await keys(page, 'Control+Home');
  await keys(page, 'Control+F');
  await page.keyboard.type(text, { delay: 10 });
  await page.keyboard.press('Enter');
  await sleep(300);
  await page.keyboard.press('Escape');
  await sleep(300);
  await keys(page, 'Home'); // the editor goes back to its first column
  await keys(page, 'Home');
  await sleep(500);
}

/** Leaves the designer and the project as the other scenes expect them. */
export async function restore(page) {
  const F = await openDesigner(page, 'CLIENTS.rc').catch(() => null);
  if (F) await panels(page, F, 'stacked').catch(() => {});
  await reset(page);
  await removeScreen();
}

export const scenes = {
  'browse-columns': {
    title: 'Columns of a browse',
    gifLangs: ['en', 'pt'],
    lightGif: true,
    async run({ page, start, say, poster, end }) {
      try {
        const F = await newBrowse(page, { add: false });
        await start();
        say('Add a Browse (XBROWSE) from the palette', 'Adicione um Browse (XBROWSE) pela paleta');
        await sleep(1500);
        await addBrowse(page, F);
        say('Choose where the data comes from', 'Escolha de onde vêm os dados');
        await choose(page, F, 'Data', 'alias');
        await fill(page, F, 'Source', 'CLIENTS');
        say('Click Add column to create them one by one', 'Clique em Adicionar coluna para criar uma a uma');
        await press(page, F, '#properties button', 'Add column');
        await fill(page, F, 'Field or index', 'cad_codigo');
        await fill(page, F, 'Title', 'Code');
        await fill(page, F, 'Width', '50');
        say('Or copy a SELECT and click Import', 'Ou copie um SELECT e clique em Importar');
        await withClipboard('SELECT cad_nome, cad_tipo, cad_saldo FROM schema.tabela_cadastro', async () => {
          await press(page, F, '#properties button', 'Import');
          await sleep(2000);
        });
        must((await F.evaluate(() => document.querySelectorAll('#canvas .gcol').length)) === 4, 'the imported columns');
        say('The drawing shows the headers and sample rows', 'O desenho mostra os títulos e linhas de exemplo');
        await poster();
        await sleep(2500);
        say('Shift+F7 writes the code in the .prg', 'Shift+F7 escreve o código no .prg');
        await generate(page, F, 'REDEFINE XBROWSE');
        must(await textRect(page, 'ADD COLUMN'), 'the generated code');
        await sleep(2000);
        say('One ADD COLUMN per column, each with its title', 'Um ADD COLUMN por coluna, cada um com seu título');
        await sleep(3500);
        end();
      } finally {
        await restore(page);
      }
    },
  },

  'browse-columns-edit': {
    title: 'Edit the columns of a browse',
    gifLangs: ['en', 'pt'],
    lightGif: true,
    async run({ page, start, say, poster, end }) {
      try {
        const F = await newBrowse(page);
        await columnsReady(page, F);
        await start();
        say('Drag the edge of a header: the width follows the mouse', 'Arraste a borda do título: a largura segue o mouse');
        const zoom = await F.evaluate(() => document.querySelector('#canvas .ctl.primary .gcol').getBoundingClientRect().width / 50);
        await drag(page, F, column(2, 'gsize'), 10 * zoom, { hold: 2000 });
        say('Columns with the same width are named and outlined', 'Colunas com a mesma largura são indicadas');
        must(await F.evaluate(() => !!document.querySelector('.gwidth.match')), 'the column of the same width');
        await poster();
        await sleep(2000);
        await page.mouse.up();
        await sleep(800);
        say('Drag a header to move the column', 'Arraste o título para mudar a coluna de lugar');
        await drag(page, F, column(3, 'ghead'), -100 * zoom);
        await page.mouse.up();
        await sleep(1800);
        say('Select a column to set alignment, picture and colors', 'Selecione a coluna e defina alinhamento, máscara e cores');
        const balance = await F.evaluate(() => [...document.querySelectorAll('#canvas .ctl.primary .gcol')].findIndex((c) => c.querySelector('.ghead').textContent === 'Balance'));
        must(balance >= 0, 'the column Balance');
        await header(page, F, balance);
        await choose(page, F, 'Alignment', 'RIGHT');
        await fill(page, F, 'Picture', '@E 999,999.99');
        await fill(page, F, 'Color (text)', 'CLR_HBLUE');
        say('Footer totals too', 'Também o total no rodapé');
        await click(page, F, 'Sum in the footer');
        await sleep(2000);
        say('Editing: combo box options, one "value = text" per line', 'Edição: opções de combo, uma "valor = texto" por linha');
        const type = await F.evaluate(() => [...document.querySelectorAll('#canvas .ctl.primary .gcol')].findIndex((c) => c.querySelector('.ghead').textContent === 'Type'));
        await header(page, F, type);
        await click(page, F, 'Options (combo)');
        await page.keyboard.type("'F' = Person", { delay: 60 });
        await page.keyboard.press('Enter');
        await page.keyboard.type("'J' = Company", { delay: 60 });
        await page.keyboard.press('Tab');
        await sleep(2000);
        say('Edit columns... shows all of them in one table', 'Editar colunas... mostra todas numa tabela');
        await press(page, F, '#properties button', 'Edit columns...');
        await sleep(3000);
        await press(page, F, '#column-table button', 'Close');
        end();
      } finally {
        await restore(page);
      }
    },
  },

  'browse-columns-code': {
    title: 'The code of the columns',
    gifLangs: ['en', 'pt'],
    lightGif: true,
    async run({ page, start, say, poster, end }) {
      try {
        let F = await newBrowse(page);
        await columnsReady(page, F);
        await header(page, F, 1);
        await start();
        say('Editable column: check Editable', 'Coluna editável: marque Editável');
        await click(page, F, 'Editable');
        await sleep(1500);
        say('ƒ creates the validation function for you', 'ƒ cria a função de validação para você');
        await F.evaluate(() => {
          const row = [...document.querySelectorAll('#properties .prop')].find((x) => x.querySelector('label')?.textContent.trim() === 'Validation');
          row.querySelector('button').id = 'shots-fn';
        });
        await press(page, F, '#shots-fn');
        await sleep(1200);
        say('Shift+F7 writes the columns and the function', 'Shift+F7 escreve as colunas e a função');
        await generate(page, F, 'ADD COLUMN');
        await poster();
        await sleep(3000);
        await reveal(page, 'STATIC FUNCTION Valid');
        await sleep(2500);
        say('Save the screen...', 'Salve a tela...');
        F = await switchTo(page, 'CLIENTS.rc');
        await press(page, F, '#client');
        await keys(page, 'Control+S');
        await sleep(2000);
        await clickNotificationButton(page, 'Update');
        await sleep(2000);
        say('...then change a title in the .prg and save', '...depois mude um título no .prg e salve');
        await switchTo(page, 'Clients.prg');
        await reveal(page, "HEADER 'Name'");
        const at = await textRect(page, "'Name'");
        must(at, 'the title in the code');
        await page.mouse.click(at.x + at.w / 2, at.y + at.h / 2, { count: 2 });
        await sleep(600);
        await page.keyboard.type('Customer', { delay: 100 });
        await sleep(800);
        await keys(page, 'Control+S');
        await sleep(2000);
        say('The extension asks to update the screen...', 'A extensão pergunta se atualiza a tela...');
        await sleep(2000);
        must(await clickNotificationButton(page, 'Update'), 'the question to update the screen');
        await sleep(2500);
        say('...and the title is back on the screen', '...e o título volta para a tela');
        F = await switchTo(page, 'CLIENTS.rc');
        must(await F.evaluate(() => [...document.querySelectorAll('#canvas .ghead')].some((e) => e.textContent === 'Customer')), 'the new title');
        await sleep(2500);
        say('Or choose lists in the REDEFINE as the code style', 'Ou escolha listas no REDEFINE como estilo de código');
        await header(page, F, 0);
        await choose(page, F, 'Code style', 'lines');
        await generate(page, F, 'REDEFINE XBROWSE');
        must(await textRect(page, 'HEADERS'), 'the lists');
        await sleep(3500);
        end();
      } finally {
        await restore(page);
      }
    },
  },
};
