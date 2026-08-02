// renderer/scripts/ui.js
let _bubbleTimer = null;

export function createUI(container) {
  const petContainer = document.createElement('div');
  petContainer.id = 'pet-container';

  const bubble = document.createElement('div');
  bubble.id = 'bubble';
  petContainer.appendChild(bubble);

  const pet = document.createElement('div');
  pet.id = 'pet';
  petContainer.appendChild(pet);

  container.appendChild(petContainer);

  const debug = document.createElement('div');
  debug.id = 'debug-info';
  debug.innerHTML = `
    <div>角度: <span data-debug="angle">0</span>°</div>
    <div>帧号: <span data-debug="frame">0</span></div>
    <div>状态: <span data-debug="state">LOOK</span></div>
    <div>目标: <span data-debug="target">(-,-)</span></div>
    <div>FPS:  <span data-debug="fps">0</span></div>
  `;
  container.appendChild(debug);

  let debugVisible = false;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'd' || e.key === 'D') {
      debugVisible = !debugVisible;
      debug.classList.toggle('show', debugVisible);
    }
  });

  return {
    petContainer,
    pet,
    bubble,
    debug,
    showBubble(text, ms = 2000) {
      bubble.textContent = text;
      bubble.classList.add('show');
      if (_bubbleTimer) clearTimeout(_bubbleTimer);
      _bubbleTimer = setTimeout(() => bubble.classList.remove('show'), ms);
    },
    hideBubble() {
      bubble.classList.remove('show');
    },
    setDebug(fields) {
      if (!debugVisible) return;
      for (const [k, v] of Object.entries(fields)) {
        const el = debug.querySelector(`[data-debug="${k}"]`);
        if (el) el.textContent = String(v);
      }
    },
    showContextMenu(x, y, items) {
      const menu = document.createElement('div');
      menu.className = 'context-menu';
      menu.style.left = `${x}px`;
      menu.style.top = `${y}px`;
      for (const item of items) {
        if (item.separator) {
          const sep = document.createElement('div');
          sep.className = 'context-menu-separator';
          menu.appendChild(sep);
          continue;
        }
        const el = document.createElement('div');
        el.className = 'context-menu-item';
        el.textContent = item.label;
        el.addEventListener('click', () => {
          item.onClick?.();
          if (menu.parentNode) menu.parentNode.removeChild(menu);
        });
        menu.appendChild(el);
      }
      document.body.appendChild(menu);
      const off = (e) => {
        if (!menu.contains(e.target)) {
          if (menu.parentNode) menu.parentNode.removeChild(menu);
          document.removeEventListener('mousedown', off);
        }
      };
      setTimeout(() => document.addEventListener('mousedown', off), 0);
    }
  };
}