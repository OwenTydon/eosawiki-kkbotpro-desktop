// KOOK 真实连接层：API + 网关长连接（秒级事件），绕开服务器入站拦截/备案卡点。
// 机器人令牌只存本机加密文件（safeStorage），不进仓库、不进聊天、不打包进 exe。
const fs = require('fs');
const path = require('path');
let WebSocket = null;
try { WebSocket = require('ws'); } catch (_) {}

const API = 'https://www.kookapp.cn/api/v3';
const TALK_CHANNEL_ID = '1221692995255066'; // Talk 私密同步频道（EOSA WIKI）
const TALK_GUILD_ID = '5838815943523915';

class KookClient {
  constructor(app, safeStorage, emit) {
    this.app = app; this.safeStorage = safeStorage; this.emit = emit || (() => {});
    this.token = '';
    this.ws = null; this.wsAlive = false; this.reconnectTimer = null; this.pingTimer = null;
    this.loadToken();
  }
  tokenPath() { return path.join(this.app.getPath('userData'), 'kook-token.bin'); }
  loadToken() {
    try {
      const buf = fs.readFileSync(this.tokenPath());
      const raw = this.safeStorage.isEncryptionAvailable()
        ? this.safeStorage.decryptString(buf) : buf.toString('utf8');
      this.token = KookClient.normalizeToken(raw);
    } catch (_) { this.token = ''; }
  }
  static normalizeToken(t) {
    // 容忍粘贴时带上的引号、Bot 前缀、换行空格
    return String(t || '').trim().replace(/^["']|["']$/g, '').replace(/^Bot\s+/i, '').replace(/\s+/g, '');
  }
  async validateAndSetToken(t) {
    const token = KookClient.normalizeToken(t);
    if (!token) throw new Error('先粘贴机器人令牌');
    const old = this.token;
    this.token = token;
    let guilds;
    try {
      const g = await this.api('GET', '/guild/list?page=1&page_size=50');
      guilds = g.items || [];
    } catch (e) {
      this.token = old;
      throw new Error('令牌验证失败：' + (e.message || e) + '。请确认粘贴的是机器人 Token 本身（不要带 Bot 前缀），且机器人已加入服务器');
    }
    if (!guilds.length) { this.token = old; throw new Error('令牌有效但机器人还没加入任何服务器，先把机器人拉进服务器再连接'); }
    this.setToken(token);
    return { ok: true, guildCount: guilds.length, guilds: guilds.map(g => g.name) };
  }
  setToken(t) {
    this.token = KookClient.normalizeToken(t);
    fs.mkdirSync(path.dirname(this.tokenPath()), { recursive: true });
    const buf = this.safeStorage.isEncryptionAvailable()
      ? this.safeStorage.encryptString(this.token) : Buffer.from(this.token, 'utf8');
    fs.writeFileSync(this.tokenPath(), buf);
    this.disconnectGateway();
    if (this.token) this.connectGateway();
    return !!this.token;
  }
  hasToken() { return !!this.token; }
  async api(method, p, body) {
    if (!this.token) throw new Error('尚未填写机器人令牌');
    let r;
    try {
      r = await fetch(API + p, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bot ' + this.token },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(15000),
      });
    } catch (e) {
      throw new Error(e.name === 'TimeoutError' ? '连接 KOOK 超时（15 秒），检查网络/代理后重试' : '连不上 KOOK：' + (e.message || e));
    }
    const d = await r.json().catch(() => ({}));
    if (d.code !== 0) throw new Error((d.message || ('KOOK 接口错误 ' + d.code)) + (d.code ? '（' + d.code + '）' : ''));
    return d.data;
  }
  async directory() {
    const g = await this.api('GET', '/guild/list?page=1&page_size=50');
    const guilds = g.items || [];
    const out = [];
    for (const guild of guilds) {
      // 单个服务器/身份组接口失败不拖垮全部三服务器
      const view = await this.api('GET', '/guild/view?guild_id=' + guild.id).catch(() => ({ channels: [] }));
      const roles = await this.api('GET', '/guild-role/list?guild_id=' + guild.id + '&page=1&page_size=100').catch(() => ({ items: [] }));
      const chans = view.channels || [];
      const groups = chans.filter(c => c.is_category || c.type === 0);
      const groupName = id => (groups.find(x => String(x.id) === String(id)) || {}).name || '未分组';
      out.push({
        id: String(guild.id), name: guild.name, icon: (guild.name || '?').slice(0, 1), tone: '#22c98d',
        groups: groups.map(c => c.name),
        channels: chans.filter(c => !(c.is_category || c.type === 0)).map(c => ({
          id: String(c.id), name: c.name, group: groupName(c.parent_id),
          priv: !!(c.permission_overwrites && c.permission_overwrites.length),
          visible: [], users: [],
        })),
        roles: (roles.items || []).map(r => ({
          id: String(r.role_id), name: r.name,
          admin: (Number(r.permissions) & 1) === 1 || Number(r.permissions) > 1000000,
        })),
      });
    }
    return out;
  }
  async talkRead(channelId) {
    const ch = channelId || TALK_CHANNEL_ID;
    const d = await this.api('GET', '/message/list?target_id=' + ch + '&page_size=50');
    const found = {};
    for (const m of (d.items || [])) {
      const c = String(m.content || '');
      for (const marker of ['FER_ONLINE_V1', 'FER_BOT_STATUS_V1', 'FER_PANEL_CONFIG_V1']) {
        if (!found[marker] && c.startsWith(marker)) {
          try { found[marker] = { msgId: m.id, data: JSON.parse(c.split('\n').slice(1).join('\n')) }; } catch (_) {}
        }
      }
    }
    return {
      talk: { guildId: TALK_GUILD_ID, channelId: ch },
      online: found.FER_ONLINE_V1 ? found.FER_ONLINE_V1.data : null,
      status: found.FER_BOT_STATUS_V1 ? found.FER_BOT_STATUS_V1.data : null,
      config: found.FER_PANEL_CONFIG_V1 ? found.FER_PANEL_CONFIG_V1.data : null,
      configMsgId: found.FER_PANEL_CONFIG_V1 ? found.FER_PANEL_CONFIG_V1.msgId : '',
    };
  }
  async publishConfig(cfg, channelId, msgId) {
    const content = 'FER_PANEL_CONFIG_V1\n' + JSON.stringify(cfg);
    if (msgId) return this.api('POST', '/message/update', { msg_id: msgId, content });
    return this.api('POST', '/message/create', { type: 9, target_id: channelId || TALK_CHANNEL_ID, content });
  }
  async send(channelId, type, content) {
    return this.api('POST', '/message/create', { type, target_id: channelId, content });
  }
  async connectGateway() {
    if (!this.token || !WebSocket || this.ws) return;
    try {
      const d = await this.api('GET', '/gateway/index?compress=0');
      const url = d.url;
      const ws = new WebSocket(url);
      this.ws = ws;
      ws.on('open', () => {
        this.wsAlive = true; this.emit({ type: 'gateway', state: 'open' });
        clearInterval(this.pingTimer);
        this.pingTimer = setInterval(() => { try { ws.send(JSON.stringify({ s: 2 })); } catch (_) {} }, 25000);
      });
      ws.on('message', raw => {
        let m; try { m = JSON.parse(raw.toString()); } catch (_) { return; }
        if (m.s === 1) { this.emit({ type: 'gateway', state: 'hello' }); return; }
        if (m.s === 0 && m.d) {
          // 秒级事件：Talk 同步消息/白名单申请/回应一到立刻通知界面刷新
          this.emit({ type: 'event', eventType: m.d.type, channelId: m.d.target_id, at: Date.now() });
        }
      });
      const down = () => {
        this.wsAlive = false; this.ws = null; clearInterval(this.pingTimer);
        this.emit({ type: 'gateway', state: 'closed' });
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => this.connectGateway(), 2000);
      };
      ws.on('close', down); ws.on('error', () => { try { ws.close(); } catch (_) {} });
    } catch (e) {
      this.emit({ type: 'gateway', state: 'error', message: String(e.message || e) });
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = setTimeout(() => this.connectGateway(), 3000);
    }
  }
  disconnectGateway() {
    clearTimeout(this.reconnectTimer); clearInterval(this.pingTimer);
    if (this.ws) { try { this.ws.close(); } catch (_) {} this.ws = null; }
  }
}
module.exports = { KookClient, TALK_CHANNEL_ID, TALK_GUILD_ID };
