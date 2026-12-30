import { GAME_CONFIG, PALETTE_SWATCHES, saveConfig } from './game-config.js';

export function createUiOverlay({
  onNewRound, onConfigChange, onEmitFake, onOpenCrate, onTriggerSpecial, onToggleBridge, getBridgeState, getRoundHistory
}) {
  const menu = document.getElementById('esc-menu');
  const paper = document.getElementById('menu-paper');
  const navBtns = [...menu.querySelectorAll('.nav-btn[data-tab]')];
  let activeTab = 'controls', lastCloseAt = 0;

  const isOpen = () => menu.classList.contains('open');
  const setOpen = (open, tab = activeTab) => {
    if (!open && isOpen()) lastCloseAt = performance.now();
    menu.classList.toggle('open', open);
    if (open) renderTab(tab);
  };

  const renderSwatches = (teamKey) => PALETTE_SWATCHES.map((s) => (
    `<button type="button" class="swatch ${GAME_CONFIG.teams[teamKey].color === s.hex ? 'active' : ''}" data-swatch="${teamKey}:${s.hex}" style="background:${s.hex}" title="${s.name}"></button>`
  )).join('');

  const renderTab = (tab) => {
    activeTab = tab;
    navBtns.forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    if (tab === 'resume') { setOpen(false); return; }

    if (tab === 'controls') {
      paper.innerHTML = `
        <h2>Kontroller</h2>
        <p class="hint">Kamera senin elinde, kendi kendine oynamaz. Savaşı izleyiciler yürütür.</p>
        <div class="ctrl-row"><span class="pill">WASD</span><span>Sahada gezer, ok tuşları da olur</span></div>
        <div class="ctrl-row"><span class="pill">SHIFT</span><span>Basılı tutunca hızlı gezer</span></div>
        <div class="ctrl-row"><span class="pill">TEKERLEK</span><span>İmlecin gösterdiği yere yaklaşır, uzaklaşır</span></div>
        <div class="ctrl-row"><span class="pill">SAĞ TUŞ</span><span>Basılı tutup sürükle: etrafa bakar</span></div>
        <div class="ctrl-row"><span class="pill">SOL TUŞ</span><span>Basılı tutup sürükle: sahayı kaydırır</span></div>
        <div class="ctrl-row"><span class="pill">Q E</span><span>Bakılan yerin çevresinde döner</span></div>
        <div class="ctrl-row"><span class="pill">BOŞLUK</span><span>Başlangıç görünümüne döner</span></div>
        <div class="ctrl-row"><span class="pill k-dark">ENTER</span><span>Tur bitince yeni turu başlatır</span></div>
        <div class="ctrl-row"><span class="pill k-dark">ESC</span><span>Menüyü açar, geri döner</span></div>
        <div class="ctrl-row"><span class="pill k-dark">F11</span><span>Pencere ile tam ekran arasında geçer</span></div>
        <div class="ctrl-row"><span class="pill k-green">1 YAZ</span><span>Sohbete 1 yazan soldaki yeşil orduya katılır</span></div>
        <div class="ctrl-row"><span class="pill k-red">2 YAZ</span><span>Sohbete 2 yazan sağdaki kırmızı orduya katılır</span></div>
      `;
      return;
    }

    if (tab === 'test') {
      paper.innerHTML = `
        <h2>Test et</h2>
        <div class="test-grid">
          <button type="button" class="action-btn" id="t-c1">Sol Takim +50 (Pelerinli Asker)</button>
          <button type="button" class="action-btn warn" id="t-c2">Sag Takim +50 (Pelerinli Asker)</button>
          <button type="button" class="action-btn" id="t-crate-g">Kasa Ac (Sol)</button>
          <button type="button" class="action-btn warn" id="t-crate-r">Kasa Ac (Sag)</button>
          <button type="button" class="action-btn sec" id="t-cannon-g">Dev Top Atisi (Sol)</button>
          <button type="button" class="action-btn sec" id="t-cannon-r">Dev Top Atisi (Sag)</button>
          <button type="button" class="action-btn sec" id="t-arrows-g">Ok Yagmuru (Sol)</button>
          <button type="button" class="action-btn sec" id="t-arrows-r">Ok Yagmuru (Sag)</button>
          <button type="button" class="action-btn sec" id="t-cavalry-g">Atli Birlik (Sol)</button>
          <button type="button" class="action-btn sec" id="t-cavalry-r">Atli Birlik (Sag)</button>
          <button type="button" class="action-btn sec" id="t-golem-g">Dev Tas Adam (Sol)</button>
          <button type="button" class="action-btn sec" id="t-golem-r">Dev Tas Adam (Sag)</button>
        </div>
      `;
      const emitSoldiers = (team, baseUser, count) => {
        for (let i = 0; i < count; i += 1) {
          onEmitFake?.({ type: 'gift', user: { id: `${team[0]}_${baseUser}`, name: baseUser }, gift: { id: 'test_50', name: 'TestAsker' }, count: 1, fake: true, forceTeam: team, silentFeed: i > 0 });
        }
      };
      paper.querySelector('#t-c1').onclick = () => emitSoldiers('green', 'Zeynep', 50);
      paper.querySelector('#t-c2').onclick = () => emitSoldiers('red', 'Mert', 50);
      paper.querySelector('#t-crate-g').onclick = () => { setOpen(false); onOpenCrate?.('green'); };
      paper.querySelector('#t-crate-r').onclick = () => { setOpen(false); onOpenCrate?.('red'); };
      paper.querySelector('#t-cannon-g').onclick = () => { setOpen(false); onTriggerSpecial?.('cannon', 'green', 'Zeynep'); };
      paper.querySelector('#t-cannon-r').onclick = () => { setOpen(false); onTriggerSpecial?.('cannon', 'red', 'Mert'); };
      paper.querySelector('#t-arrows-g').onclick = () => { setOpen(false); onTriggerSpecial?.('arrows', 'green', 'Zeynep'); };
      paper.querySelector('#t-arrows-r').onclick = () => { setOpen(false); onTriggerSpecial?.('arrows', 'red', 'Mert'); };
      paper.querySelector('#t-cavalry-g').onclick = () => { setOpen(false); onTriggerSpecial?.('cavalry', 'green', 'Zeynep'); };
      paper.querySelector('#t-cavalry-r').onclick = () => { setOpen(false); onTriggerSpecial?.('cavalry', 'red', 'Mert'); };
      paper.querySelector('#t-golem-g').onclick = () => { setOpen(false); onTriggerSpecial?.('golem', 'green', 'Zeynep'); };
      paper.querySelector('#t-golem-r').onclick = () => { setOpen(false); onTriggerSpecial?.('golem', 'red', 'Mert'); };
      return;
    }

    if (tab === 'settings') {
      const cg = GAME_CONFIG.colorGrading;
      const ba = GAME_CONFIG.blenderAssets;
      paper.innerHTML = `
        <h2>Ayarlar, Grafik &amp; Blender</h2>
        <div class="form-grid">
          <div class="field"><label>Kasadan buyuk carpan cikmasi</label>
            <select id="s-luck">
              <option value="low" ${GAME_CONFIG.crateLuck === 'low' ? 'selected' : ''}>Dusuk</option>
              <option value="normal" ${GAME_CONFIG.crateLuck === 'normal' ? 'selected' : ''}>Normal</option>
              <option value="high" ${GAME_CONFIG.crateLuck === 'high' ? 'selected' : ''}>Yuksek</option>
            </select>
          </div>
          <div class="field"><label>Vadinin havasi</label>
            <select id="s-weather">
              <option value="day" ${GAME_CONFIG.weather === 'day' ? 'selected' : ''}>Gunduz</option>
              <option value="sunset" ${GAME_CONFIG.weather === 'sunset' ? 'selected' : ''}>Gun Batimi</option>
              <option value="night" ${GAME_CONFIG.weather === 'night' ? 'selected' : ''}>Gece</option>
              <option value="storm" ${GAME_CONFIG.weather === 'storm' ? 'selected' : ''}>Firtina</option>
            </select>
          </div>
          <div class="field"><label>Kale Cani</label><input id="s-hp" type="number" min="1000" step="1000" value="${GAME_CONFIG.castleMaxHp}" /></div>
          <div class="field"><label>Asker Siniri (0 = Sinirsiz)</label><input id="s-cap" type="number" min="0" step="500" value="${GAME_CONFIG.maxSoldiers}" /></div>
        </div>

        <h3>Color Grading &amp; Shadow Map</h3>
        <div class="form-grid">
          <div class="field"><label>Renk Tonu (Grading)</label>
            <select id="cg-preset">
              <option value="cinematic" ${cg.preset === 'cinematic' ? 'selected' : ''}>Sinematik</option>
              <option value="vibrant" ${cg.preset === 'vibrant' ? 'selected' : ''}>Canli</option>
              <option value="noir" ${cg.preset === 'noir' ? 'selected' : ''}>Noir</option>
              <option value="warm" ${cg.preset === 'warm' ? 'selected' : ''}>Sicak</option>
            </select>
          </div>
          <div class="field"><label>Golge Haritasi (Shadow Map)</label>
            <select id="s-shadow">
              <option value="low" ${GAME_CONFIG.shadowQuality === 'low' ? 'selected' : ''}>Dusuk (1024)</option>
              <option value="medium" ${GAME_CONFIG.shadowQuality === 'medium' ? 'selected' : ''}>Orta (2048)</option>
              <option value="high" ${GAME_CONFIG.shadowQuality === 'high' ? 'selected' : ''}>Yuksek (4096)</option>
            </select>
          </div>
          <div class="field"><label>Pozlama (Exposure)</label><input id="cg-exp" type="number" step="0.05" min="0.5" max="2.2" value="${cg.exposure}" /></div>
          <div class="field"><label>Displacement Gucu</label><input id="s-disp" type="number" step="0.2" min="0" max="8" value="${GAME_CONFIG.displacementScale}" /></div>
        </div>

        <h3>Blender GLB Yollari</h3>
        <div class="form-grid">
          <div class="field"><label>Asker GLB</label><input id="ba-soldier" value="${ba.soldierUrl}" /></div>
          <div class="field"><label>Golem GLB</label><input id="ba-golem" value="${ba.golemUrl}" /></div>
          <div class="field"><label>Sol Kale GLB</label><input id="ba-cg" value="${ba.castleGreenUrl}" /></div>
          <div class="field"><label>Sag Kale GLB</label><input id="ba-cr" value="${ba.castleRedUrl}" /></div>
        </div>

        <h3>Takimlar</h3>
        <div class="form-grid">
          <div class="field"><label>Soldaki takimin adi</label><input id="t-g-name" value="${GAME_CONFIG.teams.green.name}" placeholder="Bossa rengi yazar" /></div>
          <div class="field"><label>Sagdakı takimin adi</label><input id="t-r-name" value="${GAME_CONFIG.teams.red.name}" placeholder="Bossa rengi yazar" /></div>
        </div>
        <div class="field"><label>Soldaki takimin rengi</label><div class="swatch-row">${renderSwatches('green')}</div></div>
        <div class="field"><label>Sagdakı takimin rengi</label><div class="swatch-row">${renderSwatches('red')}</div></div>
        <div class="form-grid">
          <div class="field"><label>Soldaki askerlerin sirtindaki resim</label><input id="t-g-img" type="file" accept="image/*" /></div>
          <div class="field"><label>Sagdakı askerlerin sirtindaki resim</label><input id="t-r-img" type="file" accept="image/*" /></div>
        </div>

        <h3>Kamera &amp; Efektler</h3>
        <label style="font-size:13px;font-weight:700;"><input type="checkbox" id="s-auto" ${GAME_CONFIG.autoCamera ? 'checked' : ''} /> Kamera savasin icinde dolassin (R geri verir)</label>
        <label style="font-size:13px;font-weight:700;"><input type="checkbox" id="s-shake" ${GAME_CONFIG.screenShake ? 'checked' : ''} /> Kule yikilinca ekran sarsilsin</label>
        <label style="font-size:13px;font-weight:700;"><input type="checkbox" id="s-slowmo" ${GAME_CONFIG.slowMoFinish ? 'checked' : ''} /> Son yikilis agir cekim olsun</label>
        <label style="font-size:13px;font-weight:700;"><input type="checkbox" id="s-lb" ${GAME_CONFIG.showLeaderboard ? 'checked' : ''} /> En cok asker cikaranlar gorunsun</label>

        <div><button type="button" class="action-btn" id="s-save">Kaydet ve Uygula</button></div>
      `;

      paper.querySelectorAll('[data-swatch]').forEach((btn) => {
        btn.onclick = () => {
          const [teamKey, hex] = btn.dataset.swatch.split(':');
          GAME_CONFIG.teams[teamKey].color = hex;
          renderTab('settings');
        };
      });

      const readFile = (inputId, teamKey) => {
        const inp = paper.querySelector(inputId);
        inp?.addEventListener('change', () => {
          const f = inp.files?.[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => { GAME_CONFIG.teams[teamKey].capeDataUrl = String(reader.result); };
          reader.readAsDataURL(f);
        });
      };
      readFile('#t-g-img', 'green');
      readFile('#t-r-img', 'red');

      paper.querySelector('#s-save').onclick = () => {
        GAME_CONFIG.crateLuck = paper.querySelector('#s-luck').value;
        GAME_CONFIG.weather = paper.querySelector('#s-weather').value;
        GAME_CONFIG.castleMaxHp = Math.max(1000, Number(paper.querySelector('#s-hp').value) || 700000);
        GAME_CONFIG.maxSoldiers = Math.max(0, Number(paper.querySelector('#s-cap').value) || 0);
        GAME_CONFIG.colorGrading.preset = paper.querySelector('#cg-preset').value;
        GAME_CONFIG.shadowQuality = paper.querySelector('#s-shadow').value;
        GAME_CONFIG.colorGrading.exposure = Math.max(0.5, Math.min(2.2, Number(paper.querySelector('#cg-exp').value) || 1.08));
        GAME_CONFIG.displacementScale = Math.max(0, Math.min(8, Number(paper.querySelector('#s-disp').value) || 2.6));
        GAME_CONFIG.blenderAssets.soldierUrl = paper.querySelector('#ba-soldier').value.trim();
        GAME_CONFIG.blenderAssets.golemUrl = paper.querySelector('#ba-golem').value.trim();
        GAME_CONFIG.blenderAssets.castleGreenUrl = paper.querySelector('#ba-cg').value.trim();
        GAME_CONFIG.blenderAssets.castleRedUrl = paper.querySelector('#ba-cr').value.trim();
        GAME_CONFIG.teams.green.name = paper.querySelector('#t-g-name').value.trim();
        GAME_CONFIG.teams.red.name = paper.querySelector('#t-r-name').value.trim();
        GAME_CONFIG.autoCamera = paper.querySelector('#s-auto').checked;
        GAME_CONFIG.screenShake = paper.querySelector('#s-shake').checked;
        GAME_CONFIG.slowMoFinish = paper.querySelector('#s-slowmo').checked;
        GAME_CONFIG.showLeaderboard = paper.querySelector('#s-lb').checked;
        saveConfig(); document.documentElement.style.setProperty('--green-castle-color', GAME_CONFIG.greenCastleColor || '#22c55e'); document.documentElement.style.setProperty('--red-castle-color', GAME_CONFIG.redCastleColor || '#ef4444');
        onConfigChange?.();
        renderTab('settings');
      };
      return;
    }

    if (tab === 'interactions') {
      const sg = GAME_CONFIG.specialGifts;
      paper.innerHTML = `
        <h2>Ozel Hediyeler &amp; Yetenekler</h2>
        <div class="skill-card">
          <div class="skill-head"><span>1) Dev Top Atisi (Karsi Kaleye Hasar)</span></div>
          <div class="form-grid">
            <div class="field"><label>Hediye Adi</label><input id="sg-cannon-name" value="${sg.cannon.giftName}" /></div>
            <div class="field"><label>Kale Hasari</label><input id="sg-cannon-dmg" type="number" value="${sg.cannon.damage}" /></div>
          </div>
        </div>
        <div class="skill-card">
          <div class="skill-head"><span>2) Ok Yagmuru (Karsi Askerlere 3D)</span></div>
          <div class="form-grid">
            <div class="field"><label>Hediye Adi</label><input id="sg-arrows-name" value="${sg.arrows.giftName}" /></div>
            <div class="field"><label>Oldurecegi Asker Sayisi</label><input id="sg-arrows-kills" type="number" value="${sg.arrows.kills}" /></div>
          </div>
        </div>
        <div class="skill-card">
          <div class="skill-head"><span>3) Dort Nala Atli Birlik</span></div>
          <div class="form-grid">
            <div class="field"><label>Hediye Adi</label><input id="sg-cav-name" value="${sg.cavalry.giftName}" /></div>
            <div class="field"><label>Atli Sayisi / Asker Degeri</label><div style="display:flex;gap:6px;"><input id="sg-cav-cnt" type="number" value="${sg.cavalry.count}" /><input id="sg-cav-val" type="number" value="${sg.cavalry.soldierValue}" /></div></div>
          </div>
        </div>
        <div class="skill-card">
          <div class="skill-head"><span>4) Dev Tas Adam (Dumanli + Isimli)</span></div>
          <div class="form-grid">
            <div class="field"><label>Hediye Adi</label><input id="sg-golem-name" value="${sg.golem.giftName}" /></div>
            <div class="field"><label>Cani / Kale Hasari</label><div style="display:flex;gap:6px;"><input id="sg-golem-hp" type="number" value="${sg.golem.hp}" /><input id="sg-golem-dmg" type="number" value="${sg.golem.damage}" /></div></div>
          </div>
        </div>
        <div><button type="button" class="action-btn" id="sg-save">Ozel Hediyeleri Kaydet</button></div>
      `;
      const mappings = Object.values(GAME_CONFIG.giftMappings || {});
      const rowsHtml = mappings.map((m, idx) => `
        <tr data-gm-idx="${idx}">
          <td><input class="gm-name" value="${m.giftName || ''}" placeholder="Örn: Rose" style="width:100%;padding:4px 6px;" /></td>
          <td>
            <select class="gm-action" style="width:100%;padding:4px 6px;">
              <option value="spawn" ${(!m.action || m.action === 'spawn' || m.action.startsWith('spawn_')) ? 'selected' : ''}>Asker Bas (+Adet)</option>
              <option value="crate" ${m.action === 'crate' ? 'selected' : ''}>Çarpan Kasası Aç</option>
              <option value="cannon" ${m.action === 'cannon' ? 'selected' : ''}>Dev Top</option>
              <option value="arrows" ${m.action === 'arrows' ? 'selected' : ''}>Ok Yağmuru</option>
              <option value="cavalry" ${m.action === 'cavalry' ? 'selected' : ''}>Dört Nala Atlı Birlik</option>
              <option value="golem" ${m.action === 'golem' ? 'selected' : ''}>Dev Taş Adam</option>
            </select>
          </td>
          <td><input class="gm-count" type="number" min="1" max="500" value="${m.count || 15}" style="width:72px;padding:4px 6px;" /></td>
          <td><button type="button" class="action-btn warn gm-del" style="padding:4px 8px;font-size:11px;">Sil</button></td>
        </tr>
      `).join('');

      const extraCard = document.createElement('div');
      extraCard.className = 'skill-card';
      extraCard.innerHTML = `
        <div class="skill-head"><span>Hediye Tetikleme Paneli (İzleyici Tarafına Göre Çalışır)</span></div>
        <label style="font-size:13px;font-weight:700;">
          <input type="checkbox" id="gm-req-team" ${GAME_CONFIG.requireTeamForGifts ? 'checked' : ''} />
          Taraf seçmeden (1 veya 2 yazmadan) hediye atanların hediyesini aktif etme
        </label>
        <label style="font-size:13px;font-weight:700;">
          <input type="checkbox" id="gm-req-follow-team" ${GAME_CONFIG.requireTeamForFollow ? 'checked' : ''} />
          Taraf seçmeden takip edenlerin askerini aktif etme
        </label>
        <div class="grid2">
          <div class="field">
            <label>Beğeni Eşiği (varsayılan 100)</label>
            <input id="gm-like-threshold" type="number" min="1" max="10000" value="${GAME_CONFIG.likesPerSoldier || 100}" />
          </div>
          <div class="field">
            <label>Eşikte Gelen Asker (varsayılan 10)</label>
            <input id="gm-like-soldiers" type="number" min="1" max="500" value="${GAME_CONFIG.likeRewardSoldiers || 15}" />
          </div>
        </div>
        <div class="grid2">
          <div class="field">
            <label>Takip Edenin Takımına Gelen Asker (varsayılan 25)</label>
            <input id="gm-follow-soldiers" type="number" min="1" max="500" value="${GAME_CONFIG.followRewardSoldiers || 25}" />
          </div>
          <div class="field">
            <label>Yorum ile Katılma (1 / 2) Gelen Asker (varsayılan 5)</label>
            <input id="gm-join-soldiers" type="number" min="1" max="500" value="${GAME_CONFIG.roundJoinSoldiers || 5}" />
          </div>
        </div>
        <div class="field">
          <label>Kasa Açan Hediye Adları (virgülle ayır)</label>
          <input id="gm-crate-names" value="${(GAME_CONFIG.crateGiftNames || []).join(', ')}" />
        </div>
        <table class="tbl" id="gm-table">
          <thead><tr><th>Hediye Adı</th><th>Ne Tetikler?</th><th>Asker Adedi</th><th></th></tr></thead>
          <tbody>${rowsHtml || '<tr><td colspan="4">Henüz eşleşme yok.</td></tr>'}</tbody>
        </table>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="action-btn sec" id="gm-add">+ Hediye Eşleşmesi Ekle</button>
          <button type="button" class="action-btn" id="gm-save">Eşleşmeleri Kaydet</button>
        </div>
      `;
      paper.appendChild(extraCard);

      const syncTableFromDom = () => {
        const list = [];
        paper.querySelectorAll('#gm-table tbody tr[data-gm-idx]').forEach((tr) => {
          const giftName = tr.querySelector('.gm-name')?.value.trim() || '';
          const action = tr.querySelector('.gm-action')?.value || 'spawn';
          const count = Math.max(1, Math.min(500, Number(tr.querySelector('.gm-count')?.value) || 15));
          if (giftName) list.push({ giftId: null, giftName, team: 'green', count, action });
        });
        const nextMap = {};
        list.forEach((item, i) => { nextMap[`rule_${i}_${item.giftName}`] = item; });
        GAME_CONFIG.giftMappings = nextMap;
      };

      paper.querySelector('#gm-add').onclick = () => {
        syncTableFromDom();
        const idx = Object.keys(GAME_CONFIG.giftMappings || {}).length;
        GAME_CONFIG.giftMappings[`rule_${idx}_Yeni`] = { giftId: null, giftName: 'Heart Me', team: 'green', count: 10, action: 'spawn' };
        renderTab('interactions');
      };

      paper.querySelectorAll('.gm-del').forEach((btn) => {
        btn.onclick = () => {
          const tr = btn.closest('tr');
          const name = tr?.querySelector('.gm-name')?.value.trim();
          syncTableFromDom();
          if (name) {
            for (const k of Object.keys(GAME_CONFIG.giftMappings)) {
              if (GAME_CONFIG.giftMappings[k]?.giftName === name) delete GAME_CONFIG.giftMappings[k];
            }
          }
          renderTab('interactions');
        };
      });

      paper.querySelector('#gm-save').onclick = () => {
        GAME_CONFIG.requireTeamForGifts = paper.querySelector('#gm-req-team').checked;
        GAME_CONFIG.requireTeamForFollow = paper.querySelector('#gm-req-follow-team').checked;
        GAME_CONFIG.likesPerSoldier = Math.max(1, Math.min(10000, Number(paper.querySelector('#gm-like-threshold').value) || 100));
        GAME_CONFIG.likeRewardSoldiers = Math.max(1, Math.min(500, Number(paper.querySelector('#gm-like-soldiers').value) || 15));
        GAME_CONFIG.followRewardSoldiers = Math.max(1, Math.min(500, Number(paper.querySelector('#gm-follow-soldiers').value) || 25));
        GAME_CONFIG.roundJoinSoldiers = Math.max(1, Math.min(500, Number(paper.querySelector('#gm-join-soldiers').value) || 5));
        GAME_CONFIG.crateGiftNames = (paper.querySelector('#gm-crate-names').value || '')
          .split(',').map((s) => s.trim()).filter(Boolean);
        syncTableFromDom();
        saveConfig(); document.documentElement.style.setProperty('--green-castle-color', GAME_CONFIG.greenCastleColor || '#22c55e'); document.documentElement.style.setProperty('--red-castle-color', GAME_CONFIG.redCastleColor || '#ef4444');
        renderTab('interactions');
      };

      paper.querySelector('#sg-save').onclick = () => {
        sg.cannon.giftName = paper.querySelector('#sg-cannon-name').value.trim() || 'Cannon';
        sg.cannon.damage = Math.max(100, Number(paper.querySelector('#sg-cannon-dmg').value) || 45000);
        sg.arrows.giftName = paper.querySelector('#sg-arrows-name').value.trim() || 'Arrows';
        sg.arrows.kills = Math.max(1, Number(paper.querySelector('#sg-arrows-kills').value) || 25);
        sg.cavalry.giftName = paper.querySelector('#sg-cav-name').value.trim() || 'Cavalry';
        sg.cavalry.count = Math.max(1, Number(paper.querySelector('#sg-cav-cnt').value) || 6);
        sg.cavalry.soldierValue = Math.max(1, Number(paper.querySelector('#sg-cav-val').value) || 5);
        sg.golem.giftName = paper.querySelector('#sg-golem-name').value.trim() || 'Golem';
        sg.golem.hp = Math.max(200, Number(paper.querySelector('#sg-golem-hp').value) || 3500);
        sg.golem.damage = Math.max(50, Number(paper.querySelector('#sg-golem-dmg').value) || 650);
        saveConfig(); document.documentElement.style.setProperty('--green-castle-color', GAME_CONFIG.greenCastleColor || '#22c55e'); document.documentElement.style.setProperty('--red-castle-color', GAME_CONFIG.redCastleColor || '#ef4444');
        renderTab('interactions');
      };
      return;
    }

    if (tab === 'live') {
      const st = getBridgeState?.() || { connected: false, statusText: 'Bagli degil' };
      paper.innerHTML = `
        <h2>Yayina Baglan</h2>
        <p class="hint">Kopru komutu: <code class="inline">npm run bridge</code></p>
        <div class="form-grid">
          <div class="field"><label>Kullanici Adi</label><input id="l-user" value="${GAME_CONFIG.liveUsername}" /></div>
          <div class="field"><label>WebSocket</label><input id="l-ws" value="${GAME_CONFIG.liveBridgeUrl}" /></div>
        </div>
        <p><b>Durum:</b> ${st.statusText}</p>
        <button type="button" class="action-btn" id="l-conn">${st.connected ? 'Kes' : 'Baglan'}</button>
      `;
      paper.querySelector('#l-conn').onclick = () => {
        GAME_CONFIG.liveUsername = paper.querySelector('#l-user').value.trim();
        GAME_CONFIG.liveBridgeUrl = paper.querySelector('#l-ws').value.trim() || 'ws://localhost:8081';
        saveConfig(); document.documentElement.style.setProperty('--green-castle-color', GAME_CONFIG.greenCastleColor || '#22c55e'); document.documentElement.style.setProperty('--red-castle-color', GAME_CONFIG.redCastleColor || '#ef4444');
        onToggleBridge?.(!st.connected);
        setTimeout(() => renderTab('live'), 140);
      };
      return;
    }

    if (tab === 'rounds') {
      const hist = getRoundHistory?.() || [];
      paper.innerHTML = `
        <h2>Turlar</h2>
        <table class="tbl"><thead><tr><th>Tur</th><th>Kazanan</th><th>Kalan Can</th></tr></thead><tbody>
          ${hist.length === 0 ? '<tr><td colspan="3">Henuz tur bitmedi.</td></tr>' : hist.map((h) => `<tr><td>#${h.round}</td><td>${h.winner}</td><td>${h.remainingHp.toLocaleString('tr-TR')}</td></tr>`).join('')}
        </tbody></table>
      `;
    }
  };

  navBtns.forEach((b) => b.addEventListener('click', () => renderTab(b.dataset.tab)));
  document.getElementById('btn-new-round').addEventListener('click', () => { setOpen(false); onNewRound?.(); });
  document.getElementById('btn-fullscreen').addEventListener('click', () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); });
  document.getElementById('btn-quit').addEventListener('click', () => { window.close(); setOpen(false); });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.repeat) return;
    e.preventDefault();
    if (performance.now() - lastCloseAt < 90 && !isOpen()) return;
    setOpen(!isOpen());
  });

  return { setOpen, isOpen };
}

// v26: Ensure mobile/portrait live readability helper
if (typeof window !== 'undefined') {
  const applyLiveScale = () => {
    const isPortrait = window.innerHeight > window.innerWidth;
    document.documentElement.dataset.liveLayout = isPortrait ? 'portrait' : 'landscape';
  };
  window.addEventListener('resize', applyLiveScale, { passive: true });
  applyLiveScale();
}
