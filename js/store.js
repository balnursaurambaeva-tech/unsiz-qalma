/*
 * «ҮНСІЗ ҚАЛМА» — деректер модулі.
 * -------------------------------------------------------------
 * Барлық деректер осы модуль арқылы ғана оқылып, жазылады.
 * Демо-нұсқада localStorage қолданылады.
 * Нақты дерекқорға (Supabase, Firebase т.б.) көшу үшін тек осы
 * файлдағы функциялардың ішін ауыстыру жеткілікті: функциялар
 * Promise қайтарады, сондықтан желілік сұраныстарға дайын.
 *
 * Мысалы, Supabase-те:
 *   addReport: r => supabase.from('reports').insert(r).select().single()
 *   listReports: () => supabase.from('reports').select('*').order('created', {ascending:false})
 *
 * Кестелер (ұсынылатын құрылым):
 *   players : key, name, cls, quests(json), updated
 *   reports : code, type, cls, place, when, text, name, image, urgent, status, created, demo
 */
(function () {
  const K = {
    me: "uq_me",          // осы құрылғыдағы оқушы
    players: "uq_players",// барлық оқушылардың прогресі (рейтинг үшін)
    reports: "uq_reports",// хабарламалар
    seeded: "uq_seeded_v1"
  };

  const mem = {};
  function read(key, def) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : def;
    } catch (e) {
      return key in mem ? mem[key] : def;
    }
  }
  function write(key, val) {
    mem[key] = val;
    try { localStorage.setItem(key, JSON.stringify(val)); return true; }
    catch (e) { return false; }
  }

  const playerKey = (name, cls) =>
    (name.trim().toLowerCase() + "|" + cls.trim().toLowerCase()).replace(/\s+/g, " ");

  function newCode(existing) {
    let c;
    do { c = "ҮҚ-" + String(Math.floor(1000 + Math.random() * 9000)); }
    while (existing.some(r => r.code === c));
    return c;
  }

  /* ---------- Демо хабарламалар ---------- */
  function seed() {
    if (read(K.seeded, false)) return;
    const day = 864e5, now = Date.now();
    const demo = [
      { code: "ҮҚ-1047", type: "Қорқыту", cls: "8 «Ә»", place: "Желі", text: "Сыныптасыма бейтаныс аккаунт «көресің» деп күнде жазып жүр.", urgent: false, status: "Қаралуда", created: now - 2 * day },
      { code: "ҮҚ-2318", type: "Бопсалау және ақша жинау", cls: "7 «Б»", place: "Аула", text: "Үлкен балалар кішілерден күнде 200 теңгеден жинайды.", urgent: false, status: "Жаңа", created: now - 1 * day },
      { code: "ҮҚ-3592", type: "Әлімжеттік", cls: "", place: "Дәліз", text: "Бір баланы үзіліс сайын итеріп, сөмкесін лақтырады.", urgent: false, status: "Шешілді", created: now - 9 * day },
      { code: "ҮҚ-4821", type: "Цифрлық қауіп", cls: "9 «А»", place: "Желі", text: "Сынып чатына бір қыздың суреті рұқсатсыз салынды.", urgent: false, status: "Шешілді", created: now - 15 * day },
      { code: "ҮҚ-5160", type: "Жедел дабыл", cls: "6 «В»", place: "Мектеп ауласы", text: "Қазір мектеп артында төбелес болып жатыр!", urgent: true, status: "Жаңа", created: now - 3 * 36e5 },
      { code: "ҮҚ-6734", type: "Мектептегі тәртіп", cls: "", place: "Дәретхана", text: "Дәретханада вейп сатып жүр.", urgent: false, status: "Қаралуда", created: now - 20 * day }
    ].map(r => Object.assign({ demo: true, name: "", when: "", image: "" }, r));
    write(K.reports, demo.concat(read(K.reports, [])));
    write(K.seeded, true);
  }
  seed();

  window.Store = {
    /* ---- Оқушы ---- */
    async getMe() { return read(K.me, null); },
    async login(name, cls) {
      const key = playerKey(name, cls);
      const players = read(K.players, {});
      if (!players[key]) players[key] = { key, name: name.trim(), cls: cls.trim(), quests: {}, updated: Date.now() };
      write(K.players, players);
      write(K.me, { key, name: name.trim(), cls: cls.trim() });
      return players[key];
    },
    async logout() { write(K.me, null); },
    async getPlayer(key) { return read(K.players, {})[key] || null; },

    /* Квест нәтижесін сақтау: ең жақсы ұпай есепке алынады */
    async saveQuest(key, questId, data) {
      const players = read(K.players, {});
      const p = players[key];
      if (!p) return null;
      const prev = p.quests[questId] || {};
      const q = Object.assign({}, prev, data);
      if (data.done) q.best = Math.max(prev.best || 0, data.score || 0);
      p.quests[questId] = q;
      p.updated = Date.now();
      write(K.players, players);
      return p;
    },

    /* ---- Рейтинг ---- */
    async leaderboard() {
      const players = Object.values(read(K.players, {}));
      return players.map(p => {
        const qs = Object.values(p.quests || {});
        const total = qs.reduce((s, q) => s + (q.best || 0), 0);
        const badges = qs.filter(q => (q.best || 0) >= 50).length;
        const done = qs.filter(q => q.best != null).length;
        return { name: p.name, cls: p.cls, total, badges, done, updated: p.updated };
      }).sort((a, b) => b.total - a.total || b.badges - a.badges);
    },

    async allPlayers() { return Object.values(read(K.players, {})); },

    /* ---- Хабарламалар ---- */
    /* Осы құрылғыдан жіберілген хабар кодтары (тек ыңғайлылық үшін) */
    async rememberCode(code) {
      const list = read("uq_mycodes", []);
      if (!list.includes(code)) list.unshift(code);
      write("uq_mycodes", list.slice(0, 10));
    },
    async myCodes() { return read("uq_mycodes", []); },

    async addReport(r) {
      const list = read(K.reports, []);
      const item = Object.assign({
        type: "Басқа", cls: "", place: "", when: "", text: "", name: "", image: "",
        urgent: false, demo: false
      }, r, { code: newCode(list), status: "Жаңа", created: Date.now() });
      list.unshift(item);
      if (!write(K.reports, list) && item.image) {
        // Сурет тым үлкен болса – суретсіз сақтаймыз
        item.image = "";
        write(K.reports, list);
      }
      return item;
    },
    async listReports() {
      return read(K.reports, []).slice().sort((a, b) => (b.urgent - a.urgent) || (b.created - a.created));
    },
    async findReport(code) {
      // «ҮҚ-4821», «үқ 4821», «4821» – бәрі бірдей қабылданады
      const digits = String(code).replace(/\D/g, "");
      const norm = "ҮҚ-" + digits;
      return read(K.reports, []).find(r => r.code === norm) || null;
    },
    async setStatus(code, status) {
      const list = read(K.reports, []);
      const r = list.find(x => x.code === code);
      if (r) { r.status = status; r.statusChanged = Date.now(); write(K.reports, list); }
      return r;
    },

    /* ---- Психолог панелі ---- */
    async checkPassword(pw) { return pw === "admin2026"; } // Демо ғана! Нақты жүйеде сервер тексереді.
  };
})();
