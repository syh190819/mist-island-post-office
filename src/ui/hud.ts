const el = (id: string): HTMLElement => document.getElementById(id)!;

let toastTimer = 0;

export const hud = {
  hideStart(): void {
    el('start-screen').classList.add('hidden');
  },
  showHud(): void {
    el('hud').classList.remove('hidden');
  },
  setProgress(n: number, total: number): void {
    el('hud-progress').textContent = `信件 ${n}/${total}`;
  },
  setObjective(text: string): void {
    el('hud-objective').textContent = text;
  },
  showPrompt(text: string): void {
    const p = el('prompt');
    p.textContent = text;
    p.classList.remove('hidden');
  },
  hidePrompt(): void {
    el('prompt').classList.add('hidden');
  },
  showToast(text: string, ms = 4200): void {
    const t = el('toast');
    t.textContent = text;
    t.classList.remove('hidden');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => t.classList.add('hidden'), ms);
  },
  showComplete(): void {
    el('complete-screen').classList.remove('hidden');
  },
  hideComplete(): void {
    el('complete-screen').classList.add('hidden');
  },
};
