const fs = require('fs');
const {
  AuditLogEvent: A, Events, EmbedBuilder, SlashCommandBuilder, MessageFlags,
  InteractionContextType, ChannelType, PermissionFlagsBits: P
} = require('discord.js');

// Dokunulmaz roller (üyeleri korumadan etkilenmez)
const SAFE_ROLES = ['1566846225884651632', '1529204461560402090'];
// Dokunulmaz kullanıcı/bot ID'leri (bot buraya yazılırsa atılmaz, işlemleri engellenmez)
const SAFE_USERS = ['762217899355013120', '1578793161512460288'];

// /koruma komutunu sadece bu kullanıcılar kullanabilir
const COMMAND_USERS = ['1578793161512460288'];
const EPH = MessageFlags.Ephemeral;
const DB = (process.env.DATA_DIR || '.') + '/koruma.json';

// Eşikler: [limit, süre ms]
const LIM = {
  kanalSil: [1, 10000], rolSil: [1, 10000],
  ban: [3, 15000], kick: [3, 15000], rolAl: [3, 15000], spam: [5, 4000],
};
const DANGER = [P.Administrator, P.ManageGuild, P.ManageRoles, P.ManageChannels, P.BanMembers,
  P.KickMembers, P.ManageWebhooks, P.MentionEveryone, P.ModerateMembers, P.ManageNicknames];
const DANGER_MASK = DANGER.reduce((a, b) => a | b, 0n);

const FEATURES = {
  kanal: 'Kanal silen / oluşturan', rol: 'Rol silen / oluşturan / toplu rol alan',
  yetki: 'Rollere tehlikeli yetki veren', ban: 'Toplu ban atan', kick: 'Toplu kick atan / prune',
  bot: 'Bot ekleyen (bot atılır)', webhook: 'Webhook oluşturan', sunucu: 'Sunucu ayarını değiştiren',
  everyone: '@everyone / @here atan', spam: 'Spam / toplu etiket', davet: 'Davet linki paylaşan',
  geri: 'Silinen kanal/rolü geri yükle',
};

const LABELS = {
  [A.ChannelCreate]: '📁 Kanal oluşturuldu', [A.ChannelDelete]: '🗑️ Kanal silindi', [A.ChannelUpdate]: '✏️ Kanal düzenlendi',
  [A.RoleCreate]: '🏷️ Rol oluşturuldu', [A.RoleDelete]: '🗑️ Rol silindi', [A.RoleUpdate]: '✏️ Rol düzenlendi',
  [A.MemberBanAdd]: '🔨 Ban atıldı', [A.MemberBanRemove]: '♻️ Ban kaldırıldı', [A.MemberKick]: '👢 Kick atıldı',
  [A.MemberPrune]: '🧹 Toplu üye temizliği', [A.MemberRoleUpdate]: '🎭 Üye rolü değişti', [A.MemberUpdate]: '👤 Üye düzenlendi',
  [A.BotAdd]: '🤖 Bot eklendi', [A.WebhookCreate]: '🪝 Webhook oluşturuldu', [A.WebhookDelete]: '🪝 Webhook silindi',
  [A.GuildUpdate]: '⚙️ Sunucu ayarı değişti', [A.InviteCreate]: '🔗 Davet oluşturuldu', [A.EmojiDelete]: '😀 Emoji silindi',
};

const load = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; } };
const save = (d) => fs.writeFileSync(DB, JSON.stringify(d, null, 2));
const cfgOf = (gid) => {
  const c = load()[gid] || {};
  const features = {};
  for (const k of Object.keys(FEATURES)) features[k] = c.features ? c.features[k] !== false : true;
  return { enabled: c.enabled !== false, log: c.log || null, features, white: c.white || [] };
};
const setCfg = (gid, fn) => { const db = load(); const c = cfgOf(gid); fn(c); db[gid] = c; save(db); };

module.exports = (client) => {
  const hits = new Map();
  const punished = new Set();
  const snapCh = new Map();
  const snapRole = new Map();

  // Yedekleri dosyaya kaydet, açılışta geri yükle
  const YEDEK = (process.env.DATA_DIR || '.') + '/koruma_yedek.json';
  const rep = (k, v) => (typeof v === 'bigint' ? v.toString() : v);
  try {
    const y = JSON.parse(fs.readFileSync(YEDEK, 'utf8'));
    for (const [k, v] of Object.entries(y.ch || {})) {
      v.ow = (v.ow || []).map(o => ({ ...o, allow: BigInt(o.allow), deny: BigInt(o.deny) }));
      snapCh.set(k, v);
    }
    for (const [k, v] of Object.entries(y.role || {})) { v.perms = BigInt(v.perms); snapRole.set(k, v); }
    console.log('[KORUMA] Yedekler dosyadan yüklendi.');
  } catch {}
  setInterval(() => {
    try {
      fs.writeFileSync(YEDEK, JSON.stringify({ ch: Object.fromEntries(snapCh), role: Object.fromEntries(snapRole) }, rep));
    } catch (e) { console.error('Yedek yazılamadı:', e.message); }
  }, 30000);

  const command = new SlashCommandBuilder()
    .setName('koruma').setDescription('Sunucu koruma sistemini yönetir')
    .setContexts(InteractionContextType.Guild)
    .addSubcommand(s => s.setName('durum').setDescription('Koruma durumunu gösterir'))
    .addSubcommand(s => s.setName('hepsi').setDescription('Korumayı tamamen açar/kapatır')
      .addBooleanOption(o => o.setName('acik').setDescription('Açık mı?').setRequired(true)))
    .addSubcommand(s => s.setName('ayar').setDescription('Tek bir korumayı açar/kapatır')
      .addStringOption(o => o.setName('ozellik').setDescription('Hangi koruma?').setRequired(true)
        .addChoices(...Object.entries(FEATURES).map(([value, name]) => ({ name: name.slice(0, 100), value }))))
      .addBooleanOption(o => o.setName('acik').setDescription('Açık mı?').setRequired(true)))
    .addSubcommand(s => s.setName('log').setDescription('Koruma log kanalını ayarlar')
      .addChannelOption(o => o.setName('kanal').setDescription('Log kanalı').addChannelTypes(ChannelType.GuildText).setRequired(true)))
    .addSubcommand(s => s.setName('beyaz').setDescription('Dokunulmaz kullanıcı listesi')
      .addStringOption(o => o.setName('islem').setDescription('İşlem').setRequired(true)
        .addChoices({ name: 'Ekle', value: 'ekle' }, { name: 'Çıkar', value: 'cikar' }, { name: 'Liste', value: 'liste' }))
      .addUserOption(o => o.setName('kullanici').setDescription('Kullanıcı')));

  const on = (b) => (b ? '🟢' : '🔴');
  const short = (t, n = 1000) => (t && t.length > n ? t.slice(0, n) + '…' : t || '-');

  const count = (key, [, win], value) => {
    const now = Date.now();
    const arr = (hits.get(key) || []).filter(x => now - x.t < win);
    arr.push({ t: now, v: value });
    hits.set(key, arr);
    return arr;
  };

  async function isSafe(guild, id) {
    if (!id) return false;
    if (id === client.user.id || id === guild.ownerId || SAFE_USERS.includes(id)) return true;
    if (cfgOf(guild.id).white.includes(id)) return true;
    const m = await guild.members.fetch(id).catch(() => null);
    return !!m && m.roles.cache.some(r => SAFE_ROLES.includes(r.id));
  }

  async function log(guild, title, desc, color = 0x3498db, fields = []) {
    console.log('[KORUMA]', title, '|', String(desc).replace(/\n/g, ' '));
    const id = cfgOf(guild.id).log;
    if (!id) return;
    const ch = await guild.channels.fetch(id).catch(() => null);
    if (!ch) return;
    const e = new EmbedBuilder().setColor(color).setTitle(title).setDescription(short(String(desc), 3500))
      .setFooter({ text: 'SancakMC • Koruma' }).setTimestamp();
    if (fields.length) e.addFields(fields);
    ch.send({ embeds: [e] }).catch(() => {});
  }

  async function punish(guild, id, reason) {
    if (!id || punished.has(id)) return false;
    if (await isSafe(guild, id)) return false;
    punished.add(id);
    setTimeout(() => punished.delete(id), 60000);
    try {
      await guild.members.ban(id, { reason: `Koruma: ${reason}`, deleteMessageSeconds: 3600 });
      await log(guild, '🚨 Saldırgan Banlandı', `<@${id}> (\`${id}\`)\n**Sebep:** ${reason}`, 0xe74c3c);
      return true;
    } catch {
      const m = await guild.members.fetch(id).catch(() => null);
      if (m) await m.roles.set([], 'Koruma: ban başarısız, roller alındı').catch(() => {});
      await log(guild, '⚠️ Banlanamadı', `<@${id}> (\`${id}\`)\n**Sebep:** ${reason}\nBotun rolü bu kişinin üstünde olmalı. Rolleri alınmaya çalışıldı.`, 0xf39c12);
      return false;
    }
  }

  // ---------- Yedekleme ----------
  const snapC = (ch) => ({
    name: ch.name, type: ch.type, topic: ch.topic ?? undefined, nsfw: ch.nsfw,
    rateLimitPerUser: ch.rateLimitPerUser, bitrate: ch.bitrate, userLimit: ch.userLimit,
    parent: ch.parentId, position: ch.rawPosition,
    ow: ch.permissionOverwrites ? ch.permissionOverwrites.cache.map(o => ({ id: o.id, type: o.type, allow: o.allow.bitfield, deny: o.deny.bitfield })) : [],
  });
  const snapR = (r) => ({ name: r.name, color: r.color, hoist: r.hoist, mentionable: r.mentionable, perms: r.permissions.bitfield, position: r.position });
  const takeCh = (ch) => { if (ch.guild && !ch.isThread?.()) snapCh.set(ch.id, snapC(ch)); };

  async function restoreChannel(guild, id) {
    const s = snapCh.get(id);
    if (!s) return;
    const opt = { name: s.name, type: s.type, reason: 'Koruma: silinen kanal geri yüklendi', permissionOverwrites: s.ow };
    if (s.topic) opt.topic = s.topic;
    if (s.nsfw !== undefined) opt.nsfw = s.nsfw;
    if (s.rateLimitPerUser) opt.rateLimitPerUser = s.rateLimitPerUser;
    if (s.bitrate && s.type === ChannelType.GuildVoice) { opt.bitrate = Math.min(s.bitrate, 96000); opt.userLimit = s.userLimit; }
    if (s.parent && guild.channels.cache.has(s.parent)) opt.parent = s.parent;
    const ch = await guild.channels.create(opt).catch(() => null);
    if (ch) { await ch.setPosition(s.position).catch(() => {}); await log(guild, '♻️ Kanal Geri Yüklendi', `**${s.name}** yeniden oluşturuldu (mesajlar geri gelmez).`, 0x2ecc71); }
  }

  async function restoreRole(guild, id) {
    const s = snapRole.get(id);
    if (!s) return;
    const r = await guild.roles.create({ name: s.name, color: s.color, hoist: s.hoist, mentionable: s.mentionable, permissions: s.perms, reason: 'Koruma: silinen rol geri yüklendi' }).catch(() => null);
    if (r) { await r.setPosition(s.position).catch(() => {}); await log(guild, '♻️ Rol Geri Yüklendi', `**${s.name}** yeniden oluşturuldu (üyelere geri verilmez).`, 0x2ecc71); }
  }

  client.once(Events.ClientReady, () => {
    for (const g of client.guilds.cache.values()) {
      g.channels.cache.forEach(takeCh);
      g.roles.cache.forEach(r => snapRole.set(r.id, snapR(r)));
    }
    console.log('[KORUMA] Yedekler alındı.');
    // index.js toplu kayıt yaptıktan sonra /koruma yoksa kaydet
    setTimeout(async () => {
      const ex = await client.application.commands.fetch().catch(() => null);
      if (ex && !ex.some(c => c.name === 'koruma')) {
        await client.application.commands.create(command.toJSON())
          .then(() => console.log('[KORUMA] /koruma kaydedildi.'))
          .catch(e => console.error('Komut kaydı:', e.message));
      }
    }, 10000);
  });
  client.on(Events.ChannelCreate, takeCh);
  client.on(Events.ChannelUpdate, (_, n) => takeCh(n));
  client.on(Events.GuildRoleCreate, r => snapRole.set(r.id, snapR(r)));
  client.on(Events.GuildRoleUpdate, (_, n) => snapRole.set(n.id, snapR(n)));

  // ---------- Bot girişi: muaf bot hariç hepsi atılır, ekleyen banlanır ----------
  client.on(Events.GuildMemberAdd, async (m) => {
    try {
      const g = m.guild;
      await log(g, '📥 Üye Katıldı', `${m.user} (\`${m.id}\`)\n**Hesap:** <t:${Math.floor(m.user.createdTimestamp / 1000)}:R>`, 0x2ecc71);
      if (!m.user.bot || m.id === client.user.id || SAFE_USERS.includes(m.id)) return;
      const c = cfgOf(g.id);
      if (!c.enabled || !c.features.bot) return;
      await m.kick('Koruma: bot eklenemez').catch(() => {});
      await new Promise(r => setTimeout(r, 1500));
      const logs = await g.fetchAuditLogs({ type: A.BotAdd, limit: 5 }).catch(() => null);
      const e = logs && logs.entries.find(x => x.targetId === m.id);
      await log(g, '🤖 İzinsiz Bot Atıldı', `${m.user} (\`${m.id}\`)\n**Ekleyen:** ${e ? `<@${e.executorId}>` : 'Bulunamadı'}`, 0xe74c3c);
      if (e && e.executorId) await punish(g, e.executorId, 'İzinsiz bot ekledi');
    } catch (err) { console.error('Bot koruma hatası:', err.message); }
  });

  // ---------- Denetim kaydı ----------
  const chg = (e, key) => e.changes?.find(x => x.key === key) || null;

  client.on(Events.GuildAuditLogEntryCreate, async (entry, guild) => {
    try {
      const who = entry.executorId;
      if (!who || who === client.user.id) return;
      const c = cfgOf(guild.id);
      const safe = await isSafe(guild, who);
      const label = LABELS[entry.action];
      const nameCh = chg(entry, 'name');
      if (label) await log(guild, label,
        `**Yapan:** <@${who}> (\`${who}\`) ${safe ? '✅ Muaf' : ''}\n**Hedef:** ${entry.targetId ? `\`${entry.targetId}\`` : '-'}` +
        (nameCh ? `\n**Ad:** ${nameCh.old ?? ''} ${nameCh.new ? '→ ' + nameCh.new : ''}` : '') +
        (entry.reason ? `\n**Sebep:** ${entry.reason}` : ''), safe ? 0x95a5a6 : 0xe67e22);
      if (!c.enabled || safe) return;
      const f = c.features;

      switch (entry.action) {
        case A.ChannelDelete:
          if (!f.kanal) break;
          await punish(guild, who, 'Kanal sildi');
          if (f.geri) await restoreChannel(guild, entry.targetId);
          break;
        case A.ChannelCreate:
          if (!f.kanal) break;
          await guild.channels.delete(entry.targetId, 'Koruma: izinsiz kanal').catch(() => {});
          await punish(guild, who, 'Kanal oluşturdu');
          break;
        case A.RoleDelete:
          if (!f.rol) break;
          await punish(guild, who, 'Rol sildi');
          if (f.geri) await restoreRole(guild, entry.targetId);
          break;
        case A.RoleCreate:
          if (!f.rol) break;
          await guild.roles.delete(entry.targetId, 'Koruma: izinsiz rol').catch(() => {});
          await punish(guild, who, 'Rol oluşturdu');
          break;
        case A.RoleUpdate: {
          if (!f.yetki) break;
          const pc = chg(entry, 'permissions');
          const role = guild.roles.cache.get(entry.targetId);
          if (pc && role) {
            const before = BigInt(pc.old ?? 0), after = BigInt(pc.new ?? 0);
            if (((after & ~before) & DANGER_MASK) !== 0n) {
              await role.setPermissions(before, 'Koruma: yetki geri alındı').catch(() => {});
              await punish(guild, who, 'Role tehlikeli yetki verdi');
            }
          }
          break;
        }
        case A.MemberRoleUpdate: {
          const add = chg(entry, '$add');
          const rem = chg(entry, '$remove');
          if (f.yetki && add?.new) {
            for (const r of add.new) {
              const role = guild.roles.cache.get(r.id);
              if (role && role.permissions.any(DANGER)) {
                const m = await guild.members.fetch(entry.targetId).catch(() => null);
                if (m) await m.roles.remove(role, 'Koruma: izinsiz yetkili rol').catch(() => {});
                await punish(guild, who, `Yetkili rol dağıttı (${role.name})`);
              }
            }
          }
          if (f.rol && rem && entry.targetId !== who &&
              count(`rl:${who}`, LIM.rolAl, entry.targetId).length >= LIM.rolAl[0])
            await punish(guild, who, 'Toplu rol aldı');
          break;
        }
        case A.MemberBanAdd: {
          if (!f.ban) break;
          const arr = count(`ba:${who}`, LIM.ban, entry.targetId);
          if (arr.length >= LIM.ban[0] && await punish(guild, who, 'Toplu ban attı'))
            for (const x of arr) await guild.members.unban(x.v, 'Koruma: toplu ban geri alındı').catch(() => {});
          break;
        }
        case A.MemberKick:
          if (f.kick && count(`ki:${who}`, LIM.kick, entry.targetId).length >= LIM.kick[0])
            await punish(guild, who, 'Toplu kick attı');
          break;
        case A.MemberPrune:
          if (f.kick) await punish(guild, who, 'Üye temizliği (prune) yaptı');
          break;
        case A.WebhookCreate: {
          if (!f.webhook) break;
          const hooks = await guild.fetchWebhooks().catch(() => null);
          const h = hooks && hooks.get(entry.targetId);
          if (h) await h.delete('Koruma').catch(() => {});
          await punish(guild, who, 'Webhook oluşturdu');
          break;
        }
        case A.GuildUpdate:
          if (!f.sunucu) break;
          if (nameCh && nameCh.old) await guild.setName(nameCh.old, 'Koruma').catch(() => {});
          await punish(guild, who, 'Sunucu ayarlarını değiştirdi');
          break;
      }
    } catch (e) { console.error('Koruma hatası:', e.message); }
  });

  // ---------- Mesaj koruması ve loglar ----------
  const INVITE = /(discord\.gg|discord(app)?\.com\/invite)\/\S+/i;

  client.on(Events.MessageCreate, async (msg) => {
    try {
      if (!msg.guild) return;
      const c = cfgOf(msg.guild.id);
      if (!c.enabled) return;
      const hasEveryone = msg.content.includes('@everyone') || msg.content.includes('@here');

      if (msg.webhookId) {
        if (c.features.everyone && hasEveryone) await msg.delete().catch(() => {});
        return;
      }
      if (msg.author.bot || !msg.member) return;
      if (await isSafe(msg.guild, msg.author.id)) return;

      if (c.features.everyone && (hasEveryone || msg.mentions.everyone)) {
        await msg.delete().catch(() => {});
        return void await punish(msg.guild, msg.author.id, '@everyone / @here attı');
      }
      if (c.features.davet && INVITE.test(msg.content)) {
        await msg.delete().catch(() => {});
        await msg.member.timeout(600000, 'Koruma: davet linki').catch(() => {});
        return void await log(msg.guild, '🔗 Davet Linki Silindi', `<@${msg.author.id}> 10 dk susturuldu.\n${short(msg.content, 300)}`, 0xf39c12);
      }
      if (c.features.spam) {
        if (msg.mentions.users.size >= 5) {
          await msg.delete().catch(() => {});
          return void await punish(msg.guild, msg.author.id, 'Toplu etiket attı');
        }
        const arr = count(`sp:${msg.author.id}`, LIM.spam, msg.id);
        if (arr.length >= LIM.spam[0]) {
          await punish(msg.guild, msg.author.id, 'Sohbette spam yaptı');
          msg.channel.bulkDelete(arr.map(x => x.v).filter(Boolean), true).catch(() => {});
        }
      }
    } catch (e) { console.error('Koruma hatası:', e.message); }
  });

  client.on(Events.MessageDelete, (m) => {
    if (!m.guild || m.author?.bot) return;
    log(m.guild, '🗑️ Mesaj Silindi', `**Yazan:** ${m.author ? `<@${m.author.id}>` : 'Bilinmiyor'}\n**Kanal:** <#${m.channelId}>\n${short(m.content, 1500)}`, 0x7f8c8d);
  });
  client.on(Events.MessageUpdate, (o, n) => {
    if (!n.guild || n.author?.bot || o.content === n.content) return;
    log(n.guild, '✏️ Mesaj Düzenlendi', `**Yazan:** <@${n.author.id}> • <#${n.channelId}>`, 0x7f8c8d,
      [{ name: 'Önce', value: short(o.content, 1000) }, { name: 'Sonra', value: short(n.content, 1000) }]);
  });
  client.on(Events.GuildMemberRemove, (m) =>
    log(m.guild, '📤 Üye Ayrıldı', `${m.user} (\`${m.id}\`)`, 0x95a5a6));

  // ---------- Komut ----------
  async function onCommand(i) {
    const ok = i.inGuild() && COMMAND_USERS.includes(i.user.id);
    if (!ok) return i.reply({ content: '❌ Bu komutu kullanma yetkin yok.', flags: EPH });
    const gid = i.guild.id;
    const sub = i.options.getSubcommand();

    if (sub === 'hepsi') { const v = i.options.getBoolean('acik'); setCfg(gid, c => { c.enabled = v; }); }
    if (sub === 'ayar') { const k = i.options.getString('ozellik'), v = i.options.getBoolean('acik'); setCfg(gid, c => { c.features[k] = v; }); }
    if (sub === 'log') { const ch = i.options.getChannel('kanal'); setCfg(gid, c => { c.log = ch.id; }); }
    if (sub === 'beyaz') {
      const op = i.options.getString('islem'), u = i.options.getUser('kullanici');
      if (op !== 'liste' && !u) return i.reply({ content: '❌ Kullanıcı seçmelisin.', flags: EPH });
      if (op === 'ekle') setCfg(gid, c => { if (!c.white.includes(u.id)) c.white.push(u.id); });
      if (op === 'cikar') setCfg(gid, c => { c.white = c.white.filter(x => x !== u.id); });
    }

    const c = cfgOf(gid);
    const me = i.guild.members.me;
    const top = i.guild.roles.highest.id === me.roles.highest.id;
    const embed = new EmbedBuilder()
      .setColor(c.enabled ? 0x2ecc71 : 0xe74c3c)
      .setTitle('🛡️ Koruma Sistemi')
      .setDescription(
        `**Genel durum:** ${on(c.enabled)} ${c.enabled ? 'Açık' : 'Kapalı'}\n` +
        `**Log kanalı:** ${c.log ? `<#${c.log}>` : 'Yok (sadece konsol)'}\n` +
        `**Bot rolü en üstte mi:** ${top ? '✅ Evet' : '⚠️ Hayır, rolü en üste taşı!'}\n` +
        `**Muaf botlar/kullanıcılar:** ${[...SAFE_USERS, ...c.white].map(x => `<@${x}>`).join(', ') || 'Yok'}`)
      .addFields({ name: 'Korumalar', value: Object.entries(FEATURES).map(([k, n]) => `${on(c.features[k])} ${n}`).join('\n') })
      .setFooter({ text: 'Dokunulmaz roller ve sunucu sahibi etkilenmez' })
      .setTimestamp();
    await i.reply({ embeds: [embed], flags: EPH });
  }

  client.on('interactionCreate', async (i) => {
    try { if (i.isChatInputCommand() && i.commandName === 'koruma') return await onCommand(i); }
    catch (e) { console.error(e); if (i.isRepliable() && !i.replied) i.reply({ content: '❌ Bir hata oluştu.', flags: EPH }).catch(() => {}); }
  });

  return { commands: [command] };
};
