(() => {
  const PROJECT_ID = '6b32132d00348b2669e8';
  const ENDPOINT = 'https://nyc.cloud.appwrite.io/v1';
  const FUNCTION_ID = 'world-empire-api';
  const $ = (id) => document.getElementById(id);
  const mp = { online: false, account: null, functions: null, userId: null, tileOwners: new Map(), refreshing: false };

  const style = document.createElement('style');
  style.textContent = '.mp-wrap{max-width:1550px;margin:0 auto;padding:0 14px 12px}.mp-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:#0b203b;border:1px solid #245078;border-radius:12px;padding:10px 12px}.mp-status{color:#a9bfd8;font-size:12px;flex:1;min-width:130px}.mp-status.ok{color:#4bd18b}.mp-status.err{color:#ff9b9b}.mp-panel{display:none;margin-top:8px;padding:14px;background:#0b203b;border:1px solid #245078;border-radius:12px}.mp-panel.open{display:block}.mp-fields{display:grid;grid-template-columns:1fr 1fr 90px;gap:8px}.mp-fields label{font-size:12px;color:#a9bfd8}.mp-fields input{margin:4px 0 8px}.mp-actions{display:flex;gap:8px;flex-wrap:wrap}.mp-help{font-size:12px;color:#a9bfd8;margin:6px 0 0}.mp-rank{width:100%;border-collapse:collapse;font-size:13px}.mp-rank td,.mp-rank th{padding:8px;border-bottom:1px solid #245078;text-align:left}.mp-dot{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}@media(max-width:600px){.mp-fields{grid-template-columns:1fr}.mp-fields input[type=color]{height:38px}}';
  document.head.appendChild(style);

  const wrap = document.createElement('div');
  wrap.className = 'mp-wrap';
  wrap.innerHTML = '<div class="mp-bar"><span id="mpStatus" class="mp-status">🌐 Tryb lokalny — możesz dołączyć do wspólnego świata.</span><button id="mpToggle" type="button">Dołącz online</button></div><div id="mpPanel" class="mp-panel"><h2>🌍 Dołącz do Atlas Nations 2 Online</h2><p class="mp-help">Nie potrzebujesz e-maila ani hasła. Gra utworzy konto na tym urządzeniu i zachowa Twoją nazwę państwa.</p><div class="mp-fields"><label>Nazwa państwa<input id="mpName" maxlength="48" placeholder="Np. Republika Północy"></label><label>Prezydent<input id="mpPresident" maxlength="48" placeholder="Imię lub pseudonim"></label><label>Kolor<input id="mpColor" type="color" value="#28d99a"></label></div><div class="mp-actions"><button id="mpJoin" type="button">🚀 Dołącz i zapisz państwo</button><button id="mpRefresh" type="button">Odśwież świat</button></div><p class="mp-help">Konto anonimowe jest przypisane do tej przeglądarki. Nie czyść danych przeglądarki, jeśli chcesz zachować dostęp do tego samego państwa.</p></div>';
  const main = document.querySelector('main');
  if (main) main.parentNode.insertBefore(wrap, main);

  const setStatus = (message, kind = '') => {
    const node = $('mpStatus');
    if (!node) return;
    node.textContent = message;
    node.className = 'mp-status ' + kind;
  };

  function initClient() {
    if (!window.Appwrite) throw new Error('Nie udało się załadować biblioteki Appwrite. Odśwież stronę.');
    const client = new Appwrite.Client().setEndpoint(ENDPOINT).setProject(PROJECT_ID);
    mp.account = new Appwrite.Account(client);
    mp.functions = new Appwrite.Functions(client);
  }

  async function ensureSession() {
    if (!mp.account) initClient();
    try { return await mp.account.get(); }
    catch (_) { await mp.account.createAnonymousSession(); return await mp.account.get(); }
  }

  async function api(payload) {
    if (!mp.functions) initClient();
    const result = await mp.functions.createExecution(FUNCTION_ID, JSON.stringify(payload), false, '/', 'POST', { 'content-type': 'application/json' });
    let data = {};
    try { data = JSON.parse(result.responseBody || '{}'); } catch (_) {}
    if (result.responseStatusCode < 200 || result.responseStatusCode >= 300 || data.ok === false) throw new Error(data.error || 'Serwer gry zwrócił błąd.');
    return data;
  }

  async function refreshWorld() {
    if (mp.refreshing) return;
    mp.refreshing = true;
    try {
      const data = await api({ action: 'world' });
      mp.tileOwners = new Map((data.tiles || []).map(tile => [Number(tile.tileIndex), tile]));
      if (mp.userId) {
        const mine = (data.empires || []).find(empire => empire.userId === mp.userId);
        if (mine) {
          state.nation = mine.name; state.president = mine.president; state.nationColor = mine.color || '#28d99a';
          state.money = Number(mine.balance) || 0;
          state.ownedTiles = (data.tiles || []).filter(tile => tile.empireId === mp.userId).map(tile => Number(tile.tileIndex));
          localStorage.setItem('atlasNations2v4', JSON.stringify(state));
          render();
        }
      }
      if (typeof drawGlobe === 'function') drawGlobe();
      if (typeof updateTilePanel === 'function') updateTilePanel();
      if ($('otherPage') && !$('otherPage').classList.contains('hidden') && $('otherPage').dataset.mpRanking === 'yes') await renderRanking();
      setStatus('🟢 Online — widzisz wspólną mapę i państwa innych graczy.', 'ok');
    } catch (error) { setStatus('⚠️ ' + error.message, 'err'); }
    finally { mp.refreshing = false; }
  }

  async function joinOnline() {
    const button = $('mpJoin'); button.disabled = true;
    try {
      const user = await ensureSession(); mp.userId = user.$id;
      const name = $('mpName').value.trim(), president = $('mpPresident').value.trim();
      if (!name || !president) throw new Error('Wpisz nazwę państwa i prezydenta.');
      const data = await api({ action: 'register', name, president, color: $('mpColor').value, legacyTiles: Array.isArray(state.ownedTiles) ? state.ownedTiles : [], legacyBalance: Number(state.money) || 250000 });
      mp.online = true; $('mpPanel').classList.remove('open'); $('mpToggle').textContent = 'Online ✓';
      setStatus(data.existing ? '🟢 Wrócono do Twojego państwa online.' : '🟢 Państwo dołączyło do wspólnego świata!', 'ok');
      await refreshWorld();
    } catch (error) { setStatus('⚠️ ' + error.message, 'err'); }
    finally { button.disabled = false; }
  }

  async function renderRanking() {
    const box = $('otherPage'); if (!box || !mp.online) return;
    try {
      const data = await api({ action: 'leaderboard' }), entries = data.leaderboard || [];
      box.dataset.mpRanking = 'yes';
      box.innerHTML = '<h2>🏆 Ranking światowy</h2><p class="muted">Wyniki wszystkich graczy w jednym wspólnym świecie.</p>';
      if (!entries.length) { box.insertAdjacentHTML('beforeend', '<p class="muted">Jeszcze nikt nie założył państwa. Możesz być pierwszym graczem!</p>'); return; }
      const table = document.createElement('table'); table.className = 'mp-rank';
      table.innerHTML = '<thead><tr><th>#</th><th>Państwo</th><th>Pola</th><th>Punkty</th><th>Skarbiec</th></tr></thead>';
      const body = document.createElement('tbody');
      entries.forEach((empire, index) => {
        const row = document.createElement('tr');
        const values = [String(index + 1), (empire.flag || '🏳️') + ' ' + empire.name, String(empire.tilesCount || 0), String(empire.points || 0), (Number(empire.balance) || 0).toLocaleString('pl-PL') + ' $'];
        values.forEach((value, i) => {
          const cell = document.createElement('td'); cell.textContent = value;
          if (i === 1) { const dot = document.createElement('span'); dot.className = 'mp-dot'; dot.style.background = empire.color || '#8cae9e'; cell.prepend(dot); }
          row.appendChild(cell);
        });
        body.appendChild(row);
      });
      table.appendChild(body); box.appendChild(table);
    } catch (error) {
      const p = document.createElement('p'); p.className = 'muted'; p.textContent = 'Nie udało się pobrać rankingu: ' + error.message; box.appendChild(p);
    }
  }

  $('mpToggle').addEventListener('click', () => {
    $('mpPanel').classList.toggle('open'); $('mpName').value = state.nation || '';
    $('mpPresident').value = state.president || ''; $('mpColor').value = state.nationColor || '#28d99a';
  });
  $('mpJoin').addEventListener('click', joinOnline);
  $('mpRefresh').addEventListener('click', refreshWorld);

  const buy = $('buyTile');
  if (buy) buy.addEventListener('click', async event => {
    if (!mp.online) return;
    event.preventDefault(); event.stopImmediatePropagation(); buy.disabled = true;
    try {
      await api({ action: 'claim', tileIndex: selectedTile }); await refreshWorld();
      if ($('quizResult')) $('quizResult').textContent = 'Teren został zapisany we wspólnym świecie!';
    } catch (error) { setStatus('⚠️ ' + error.message, 'err'); updateTilePanel(); }
  }, true);

  const originalAnswer = answer;
  answer = function (choice, button) {
    const before = state.answered.length; originalAnswer(choice, button);
    if (mp.online && state.answered.length > before) api({ action: 'quizReward' }).then(refreshWorld).catch(error => setStatus('⚠️ ' + error.message, 'err'));
  };

  const originalShow = show;
  show = function (page) {
    originalShow(page);
    if (page === 'ranking' && mp.online) renderRanking();
    if (page !== 'ranking' && $('otherPage')) delete $('otherPage').dataset.mpRanking;
  };

  (async () => {
    try {
      initClient(); const user = await mp.account.get(); mp.userId = user.$id;
      const data = await api({ action: 'world' }), mine = (data.empires || []).find(empire => empire.userId === mp.userId);
      if (mine) {
        mp.online = true; $('mpToggle').textContent = 'Online ✓';
        $('mpName').value = mine.name; $('mpPresident').value = mine.president; $('mpColor').value = mine.color || '#28d99a';
        await refreshWorld();
      } else {
        setStatus('🟡 Konto na tym urządzeniu jest gotowe — dokończ dołączanie.', '');
        $('mpPanel').classList.add('open');
      }
    } catch (_) { /* No saved anonymous session; local game remains usable. */ }
  })();

  window.setInterval(() => { if (mp.online) refreshWorld(); }, 15000);
  window.AtlasMP = mp;
})();