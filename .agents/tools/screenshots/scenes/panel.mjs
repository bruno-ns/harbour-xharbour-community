// Videos of the screen designer: resizing controls and filling in their properties. They are part
// of the scenes of motion.mjs and use the same empty screen as the videos of the columns.
import { sleep, keys } from '../vscode.mjs';
import { paletteAdd, setProp, dRect, center } from '../designer.mjs';
import { must, press, fill, choose, newScreen, panels, tab, restore } from './columns.mjs';

/** Drags an element of the drawing by dx, dy (pixels of the window), keeping the button down. */
async function drag(page, F, selector, dx, dy) {
  const r = await dRect(F, selector);
  must(r, selector);
  const c = center(r);
  await page.mouse.move(c.x, c.y, { steps: 10 });
  await sleep(300);
  await page.mouse.down();
  for (let i = 1; i <= 20; i++) { await page.mouse.move(c.x + (dx * i) / 20, c.y + (dy * i) / 20); await sleep(60); }
  await sleep(1200);
}

const control = (n) => `#canvas .ctl[data-shots-n="${n}"]`;
/** Marks the controls of the drawing with their order, as the drawing is made again after each change. */
const mark = (F) => F.evaluate(() => document.querySelectorAll('#canvas .ctl').forEach((c, i) => { c.dataset.shotsN = String(i); }));
const box = async (F, n) => { await mark(F); return dRect(F, control(n)); };

async function select(page, F, n, { add = false } = {}) {
  const c = center(await box(F, n));
  await page.mouse.move(c.x, c.y, { steps: 10 });
  if (add) await page.keyboard.down('Shift');
  await page.mouse.click(c.x, c.y);
  if (add) await page.keyboard.up('Shift');
  await sleep(700);
}

/** Two fields and a button, one below the other, with different sizes. */
async function threeControls(page, F) {
  for (const [component, top, width] of [['Field (GET)', '20', '150'], ['Field (GET)', '50', '90'], ['Button (BUTTON)', '90', '60']]) {
    await tab(page, F, 'Components').catch(() => {});
    await paletteAdd(page, F, component).catch(() => paletteAdd(page, F, component));
    await setProp(page, F, 'Left', '40');
    await setProp(page, F, 'Top', top);
    await setProp(page, F, 'Width', width);
  }
}

export const scenes = {
  'designer-resize': {
    title: 'Resize the controls',
    gifLangs: ['en', 'pt'],
    lightGif: true,
    async run({ page, start, say, poster, end }) {
      try {
        const F = await newScreen(page);
        await threeControls(page, F);
        await select(page, F, 1);
        await start();
        say('Drag a handle to resize', 'Arraste uma alça para redimensionar');
        const first = await box(F, 0);
        const second = await box(F, 1);
        await drag(page, F, '#canvas .handle[data-handle="e"]', first.w - second.w, 0);
        say('Guides and distances show when it lines up', 'Guias e distâncias mostram quando alinha');
        await poster();
        await sleep(1500);
        await page.mouse.up();
        await sleep(1000);
        say('A corner changes width and height together', 'Um canto muda largura e altura juntas');
        await select(page, F, 2);
        await drag(page, F, '#canvas .handle[data-handle="se"]', 60, 24);
        await page.mouse.up();
        await sleep(1200);
        say('Or use Ctrl + arrows, one unit at a time', 'Ou use Ctrl + setas, uma unidade por vez');
        await page.keyboard.down('Control');
        for (let i = 0; i < 6; i++) { await page.keyboard.press('ArrowLeft'); await sleep(350); }
        await page.keyboard.up('Control');
        await sleep(1000);
        say('Shift+click several and give them the same width', 'Shift+clique em vários e iguale a largura');
        await select(page, F, 0);
        await select(page, F, 2, { add: true });
        await press(page, F, '#toolbar button[title="Same width"]');
        await sleep(2500);
        end();
      } finally {
        await restore(page);
      }
    },
  },

  'designer-panel': {
    title: 'Properties of a control',
    gifLangs: ['en', 'pt'],
    lightGif: true,
    async run({ page, start, say, poster, end }) {
      try {
        const F = await newScreen(page);
        await threeControls(page, F);
        await panels(page, F, 'tabs');
        await select(page, F, 0);
        await tab(page, F, 'Properties');
        await start();
        say('Select a control to see its properties', 'Selecione um controle para ver as propriedades');
        await sleep(2000);
        say('Size and position, typed or with the mouse', 'Tamanho e posição, digitados ou com o mouse');
        await fill(page, F, 'Width', '180');
        await fill(page, F, 'Left', '60');
        say('Alignment of the text', 'Alinhamento do texto');
        await choose(page, F, 'Alignment', 'right');
        await sleep(800);
        say('The name of the variable goes to the REDEFINE', 'O nome da variável vai para o REDEFINE');
        await fill(page, F, 'Variable', 'oGetName');
        await poster();
        await sleep(1500);
        say('The clauses of the command: just the value', 'As cláusulas do comando: só o valor');
        await fill(page, F, 'PICTURE', '@!');
        await fill(page, F, 'VALID', 'ValidName()');
        await sleep(1500);
        say('P searches a property', 'P procura uma propriedade');
        await press(page, F, '#client');
        await select(page, F, 0);
        await page.keyboard.press('p');
        await sleep(500);
        await page.keyboard.type('valid', { delay: 120 });
        await sleep(2500);
        await keys(page, 'Control+A');
        await page.keyboard.press('Backspace');
        await sleep(500);
        end();
      } finally {
        await restore(page);
      }
    },
  },
};
