/**
 * P1 UI 面板：信件阅读 / 对话气泡 / 图鉴 / 静音按钮 / ?ui-demo 演示模式
 * 全部只使用 AGENTS.md 色板；不改动 hud.ts 既有导出 API。
 */

import { audio } from '../audio';

export interface LetterData {
  from: string;
  title: string;
  body: string;
  sign?: string;
}

export interface CollectionEntry {
  name: string;
  unlocked: boolean;
  desc?: string;
}

export interface CollectionData {
  title?: string;
  fish?: (string | CollectionEntry)[];
  bottles?: (string | CollectionEntry)[];
  stardust?: (string | CollectionEntry)[];
  shell?: (string | CollectionEntry)[];
  progress?: { current: number; total: number };
}

const byId = (id: string): HTMLElement | null => document.getElementById(id);
const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function normalizeEntry(item: string | CollectionEntry): CollectionEntry {
  return typeof item === 'string' ? { name: item, unlocked: true } : item;
}

/* ---------- 信件阅读界面 ---------- */
export function showLetter(data: LetterData, onClose?: () => void): void {
  const panel = byId('letter-screen');
  if (!panel) return;
  byId('letter-from')!.textContent = `寄信人 · ${data.from}`;
  byId('letter-title')!.textContent = data.title;
  byId('letter-body')!.textContent = data.body;
  byId('letter-sign')!.textContent = data.sign ? `—— ${data.sign}` : '';
  panel.classList.remove('hidden');
  audio.playPickup();
  const card = panel.querySelector<HTMLElement>('.letter-paper');
  if (card) card.scrollTop = 0;

  const close = () => {
    closeHandler = null;
    panel.classList.add('hidden');
    audio.playClick();
    byId('btn-letter-close')?.removeEventListener('click', close);
    onClose?.();
  };
  const btn = byId('btn-letter-close');
  if (closeHandler) btn?.removeEventListener('click', closeHandler);
  closeHandler = close;
  btn?.addEventListener('click', close);
}
let closeHandler: (() => void) | null = null;

export function hideLetter(): void {
  const cb = closeHandler;
  closeHandler = null;
  byId('letter-screen')?.classList.add('hidden');
  cb?.();
}

/* ---------- 对话气泡：逐句推进 ---------- */
let dialogueLines: string[] = [];
let dialogueIndex = 0;
let dialogueDone: (() => void) | null = null;

function renderDialogueLine(): void {
  const text = byId('dialogue-text');
  const idx = byId('dialogue-index');
  if (!text) return;
  text.textContent = dialogueLines[dialogueIndex] ?? '';
  if (idx) idx.textContent = `${dialogueIndex + 1} / ${dialogueLines.length}`;
}

export function showDialogue(name: string, lines: string[], onDone?: () => void): void {
  const panel = byId('dialogue-screen');
  if (!panel || lines.length === 0) {
    onDone?.();
    return;
  }
  dialogueLines = lines.slice();
  dialogueIndex = 0;
  dialogueDone = onDone ?? null;
  byId('dialogue-name')!.textContent = name;
  renderDialogueLine();
  panel.classList.remove('hidden');
}

export function advanceDialogue(): void {
  const panel = byId('dialogue-screen');
  if (!panel || panel.classList.contains('hidden')) return;
  if (dialogueIndex + 1 < dialogueLines.length) {
    dialogueIndex += 1;
    renderDialogueLine();
    audio.playClick();
  } else {
    hideDialogue();
  }
}

export function hideDialogue(): void {
  byId('dialogue-screen')?.classList.add('hidden');
  const cb = dialogueDone;
  dialogueDone = null;
  cb?.();
}

/* ---------- 图鉴界面 ---------- */
function renderCollectionRow(
  elId: string,
  items: (string | CollectionEntry)[],
  iconClass: string,
): void {
  const el = byId(elId);
  if (!el) return;
  el.innerHTML = items
    .map(normalizeEntry)
    .map(
      (f) => `<div class="col-card ${f.unlocked ? '' : 'locked'}" title="${esc(f.desc ?? (f.unlocked ? f.name : '尚未发现'))}">
        <div class="col-icon ${iconClass} ${f.unlocked ? '' : 'locked-icon'}">${f.unlocked ? '' : '?'}</div>
        <div class="col-name">${esc(f.unlocked ? f.name : '未解锁')}</div>
      </div>`,
    )
    .join('');
}

let collectionCloseHandler: (() => void) | null = null;
export function showCollection(data: CollectionData, onClose?: () => void): void {
  const panel = byId('collection-screen');
  if (!panel) return;
  const fish = (data.fish ?? []).map(normalizeEntry);
  const bottles = (data.bottles ?? []).map(normalizeEntry);
  const stardust = (data.stardust ?? []).map(normalizeEntry);
  const shell = (data.shell ?? []).map(normalizeEntry);
  const allEntries = [...fish, ...bottles, ...stardust, ...shell];
  const unlocked = allEntries.filter((f) => f.unlocked).length;
  const total = allEntries.length;
  const cur = data.progress?.current ?? unlocked;
  const all = data.progress?.total ?? total;

  byId('collection-title')!.textContent = data.title ?? '雾岛图鉴';
  byId('collection-progress')!.textContent = `已收集 ${cur} / ${all}`;
  renderCollectionRow('collection-fish', fish, 'col-fish-icon');
  renderCollectionRow('collection-bottles', bottles, 'col-bottle-icon');
  renderCollectionRow('collection-stardust', stardust, 'col-star-icon');
  renderCollectionRow('collection-shell', shell, 'col-shell-icon');
  panel.classList.remove('hidden');
  audio.playClick();

  const close = () => {
    panel.classList.add('hidden');
    audio.playClick();
    byId('btn-collection-close')?.removeEventListener('click', close);
    collectionCloseHandler = null;
    onClose?.();
  };
  const btn = byId('btn-collection-close');
  if (collectionCloseHandler) btn?.removeEventListener('click', collectionCloseHandler);
  collectionCloseHandler = close;
  btn?.addEventListener('click', close);
}

export function hideCollection(): void {
  byId('collection-screen')?.classList.add('hidden');
}

/* ---------- 钓鱼时机条 ---------- */
export function showFishingMeter(info: {
  state: string;
  label: string;
  needle: number;
  greenLow: number;
  greenHigh: number;
}): void {
  const panel = byId('fishing-meter');
  if (!panel) return;
  byId('fishing-state')!.textContent = info.state;
  byId('fishing-spot')!.textContent = info.label;
  const green = byId('fishing-green');
  if (green) {
    green.style.left = `${info.greenLow * 100}%`;
    green.style.width = `${(info.greenHigh - info.greenLow) * 100}%`;
  }
  const needle = byId('fishing-needle');
  if (needle) needle.style.left = `${Math.max(0, Math.min(1, info.needle)) * 100}%`;
  panel.classList.remove('hidden');
}

export function hideFishingMeter(): void {
  byId('fishing-meter')?.classList.add('hidden');
}

/* ---------- 静音按钮（HUD 预留位） ---------- */
export function mountMuteButton(): void {
  const btn = byId('btn-mute');
  if (!btn) return;
  const sync = () => {
    const m = audio.isMuted();
    btn.textContent = m ? '静音中' : '声音开';
    btn.setAttribute('aria-pressed', String(m));
  };
  sync();
  btn.addEventListener('click', () => {
    audio.initAudio();
    audio.toggleMute();
    sync();
  });
}

/* ---------- ?ui-demo 演示模式（仅演示，不影响正常游玩） ---------- */
export function initUiDemo(): void {
  const mode = new URLSearchParams(window.location.search).get('ui-demo');
  if (!mode) return;
  byId('start-screen')?.classList.add('hidden');
  byId('hud')?.classList.remove('hidden');
  mountMuteButton();

  if (mode === 'letter') {
    showLetter({
      from: '老灯塔员',
      title: '一封迟到了十二年的信',
      body: '亲爱的猫邮差：\n\n那年雾起的时候，我以为再也不会有人往灯塔来了。灯芯换过三次，窗台上的信却一直空着。\n\n今天听见门廊有脚步声，才知道有些信只是走得慢了一点，并没有走丢。\n\n等雾散了，请你来喝一杯热茶。',
      sign: '灯塔 keeper · 冬月',
    });
  } else if (mode === 'dialogue') {
    showDialogue('面包师', [
      '「刚出炉的面包还热着——正好，配这封迟到了很多年的信。」',
      '「我把它压在烤炉边，怕潮，一压就是好几个冬天。」',
      '「替我谢谢雾岛还肯记得我们。」',
    ]);
  } else if (mode === 'collection') {
    showCollection({
      title: '雾岛图鉴',
      fish: [
        { name: '银鳞沙丁', unlocked: true, desc: '渔港清晨最常见' },
        { name: '雾纹鲈', unlocked: true },
        { name: '灯塔鲷', unlocked: false },
        { name: '月影鳗', unlocked: false },
        { name: '潮音鲤', unlocked: false },
        { name: '琥珀虾', unlocked: false },
      ],
      bottles: [
        { name: '「雾会记得每一封信」', unlocked: true },
        { name: '「今天风从灯塔那头吹来」', unlocked: true },
        { name: '未拾到的漂流瓶', unlocked: false },
        { name: '未拾到的漂流瓶', unlocked: false },
      ],
    });
  }
}

export const uiPanels = {
  showLetter,
  hideLetter,
  showDialogue,
  advanceDialogue,
  hideDialogue,
  showCollection,
  hideCollection,
  showFishingMeter,
  hideFishingMeter,
  mountMuteButton,
  initUiDemo,
};
