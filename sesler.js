const fs = require('fs');
const {
  Events, EmbedBuilder, SlashCommandBuilder, MessageFlags, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, InteractionContextType, ChannelType, PermissionFlagsBits: P, ModalBuilder,
  TextInputBuilder, TextInputStyle, UserSelectMenuBuilder, AttachmentBuilder
} = require('discord.js');

const SITE = 'https://www.sancakmc.com';
const COLOR = 0x2ecc71;
const EPH = MessageFlags.Ephemeral;
const DB = (process.env.DATA_DIR || '.') + '/sesler.json';
const TRIGGER_NAME = 'ꜱᴇꜱ-ᴋᴀɴᴀʟɪ-ᴏʟᴜꜱᴛᴜʀ';

const COMMAND_USERS = ['1578793161512460288'];
const COMMAND_ROLES = ['1566846225884651632', '1529204461560402090'];

// Panelde kullanılan sunucu emojileri: [emoji adı, bulunamazsa yedek emoji]
const EMO = {
  mace: ['mace', '⚔️'], ely: ['ely', '🪽'],
  name: ['emoji_38', '✏️'], limit: ['emoji_41', '👥'], kick: ['emoji_31', '👢'],
  permit: ['emoji_22', '✅'], ban: ['emoji_21', '⛔'], claim: ['emoji_25', '👑'],
  lock: [null, '🔒'], unlock: [null, '🔓'], hide: [null, '🙈'], show: [null, '👁️'], del: [null, '🗑️'],
};

async function resolveEmojis(guild) {
  const all = await guild.emojis.fetch().catch(() => guild.emojis.cache);
  const out = {};
  for (const [key, [name, fb]] of Object.entries(EMO)) {
    const e = name && all.find(x => x.name === name);
    out[key] = e
      ? { text: `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`, btn: { id: e.id, name: e.name, animated: e.animated } }
      : { text: fb, btn: fb };
  }
  return out;
}

const load = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; } };
const save = (d) => fs.writeFileSync(DB, JSON.stringify(d, null, 2));
const cfgOf = (gid) => { const c = load()[gid] || {}; return { enabled: c.enabled !== false, trigger: c.trigger || null, channels: c.channels || {} }; };
const mutate = (gid, fn) => { const db = load(); const c = cfgOf(gid); fn(c); db[gid] = c; save(db); };

const isAdmin = (m) => COMMAND_USERS.includes(m.id) || m.id === m.guild.ownerId || m.roles.cache.some(r => COMMAND_ROLES.includes(r.id));
const isTrigger = (ch, cfg) => ch && ch.type === ChannelType.GuildVoice && (ch.id === cfg.trigger || (!cfg.trigger && ch.name.includes(TRIGGER_NAME)));

async function panelPayload(guild, image) {
  const E = await resolveEmojis(guild);
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`${E.mace.text}  SANCAKMC | SES KANALI PANELİ`)
    .setDescription(
      `${E.ely.text} **➕｜ꜱᴇꜱ-ᴋᴀɴᴀʟɪ-ᴏʟᴜꜱᴛᴜʀ** kanalına girerek kendi özel ses kanalını aç, aşağıdaki butonlarla yönet.\n` +
      `${E.ely.text} Butonları sadece **kendi ses kanalındayken** ve kanalın sahibiysen kullanabilirsin.\n\n` +
      `**📖 Butonlar ne işe yarar?**\n` +
      `${E.lock.text} **Kilitle:** Kimse yeni giremez (izin verdiklerin hariç)\n` +
      `${E.unlock.text} **Kilidi Aç:** Herkes tekrar girebilir\n` +
      `${E.hide.text} **Gizle:** Kanal diğer üyelerden gizlenir\n` +
      `${E.show.text} **Göster:** Kanal herkese tekrar görünür\n` +
      `${E.name.text} **İsim:** Kanalın adını değiştirir\n` +
      `${E.limit.text} **Limit:** Kanala girebilecek kişi sayısını belirler (0 = sınırsız)\n` +
      `${E.kick.text} **At:** Seçtiğin kişiyi kanaldan çıkarır\n` +
      `${E.permit.text} **İzin Ver:** Seçtiğin kişi kilitli/gizli olsa bile girebilir\n` +
      `${E.ban.text} **Yasakla:** Seçtiğin kişi kanala bir daha giremez\n` +
      `${E.claim.text} **Sahipliği Al:** Sahip kanaldan çıktıysa kanalı devralırsın\n` +
      `${E.del.text} **Sil:** Kanalı tamamen siler\n\n` +
      `||🔥 SancakMC'de macera seni bekliyor!||`
    )
    .setFooter({ text: 'SANCAKMC | Rekabetin Yeni Adresi' });
  if (image) embed.setImage('attachment://' + image.name);
  else if (guild.iconURL()) embed.setThumbnail(guild.iconURL({ size: 256 }));

  const b = (id, label, key, style = ButtonStyle.Secondary) => new ButtonBuilder().setCustomId(id).setLabel(label).setEmoji(E[key].btn).setStyle(style);
  const rows = [
    new ActionRowBuilder().addComponents(b('sv_lock', 'Kilitle', 'lock', ButtonStyle.Danger), b('sv_unlock', 'Kilidi Aç', 'unlock', ButtonStyle.Success), b('sv_hide', 'Gizle', 'hide'), b('sv_show', 'Göster', 'show'), b('sv_name', 'İsim', 'name', ButtonStyle.Primary)),
    new ActionRowBuilder().addComponents(b('sv_limit', 'Limit', 'limit', ButtonStyle.Primary), b('sv_kick', 'At', 'kick'), b('sv_permit', 'İzin Ver', 'permit', ButtonStyle.Success), b('sv_ban', 'Yasakla', 'ban', ButtonStyle.Danger), b('sv_claim', 'Sahipliği Al', 'claim')),
    new ActionRowBuilder().addComponents(b('sv_delete', 'Sil', 'del', ButtonStyle.Danger), new ButtonBuilder().setLabel('Web Sitemiz').setEmoji(E.ely.btn).setStyle(ButtonStyle.Link).setURL(SITE)),
  ];
  return { embeds: [embed], components: rows, files: image ? [image.file] : [] };
}

module.exports = (client) => {
  const creating = new Set();

  const command = new SlashCommandBuilder()
    .setName('sespanel').setDescription('Özel ses kanalı sistemi')
    .setContexts(InteractionContextType.Guild)
    .addSubcommand(s => s.setName('panel').setDescription('Kontrol paneli mesajını kanala gönderir')
      .addChannelOption(o => o.setName('kanal').setDescription('Gönderilecek kanal (boşsa bu kanal)').addChannelTypes(ChannelType.GuildText))
      .addAttachmentOption(o => o.setName('gorsel').setDescription('Panelde görünecek görsel')))
    .addSubcommand(s => s.setName('ac').setDescription('Otomatik ses kanalı sistemini açar'))
    .addSubcommand(s => s.setName('kapat').setDescription('Otomatik ses kanalı sistemini kapatır'))
    .addSubcommand(s => s.setName('durum').setDescription('Sistem durumunu gösterir'))
    .addSubcommand(s => s.setName('liste').setDescription('Açık özel ses kanallarını listeler'))
    .addSubcommand(s => s.setName('kanal').setDescription('Kanal oluşturma kanalını seçer (boş bırakırsan ada göre bulur)')
      .addChannelOption(o => o.setName('kanal').setDescription('Ses kanalı').addChannelTypes(ChannelType.GuildVoice)));

  async function cleanup(ch) {
    if (!ch || !ch.guild) return;
    const cfg = cfgOf(ch.guild.id);
    if (!cfg.channels[ch.id]) return;
    if (ch.members.size > 0) return;
    mutate(ch.guild.id, c => { delete c.channels[ch.id]; });
    await ch.delete('Özel ses kanalı boşaldı').catch(() => {});
  }

  async function createFor(member, trigger) {
    if (member.user.bot || creating.has(member.id)) return;
    creating.add(member.id);
    try {
      const guild = member.guild;
      const cfg = cfgOf(guild.id);
      for (const [id, rec] of Object.entries(cfg.channels)) {
        if (rec.owner !== member.id) continue;
        const ex = guild.channels.cache.get(id);
        if (ex) return void await member.voice.setChannel(ex).catch(() => {});
      }
      const base = trigger.parent ? trigger.parent.permissionOverwrites.cache.map(o => ({ id: o.id, type: o.type, allow: o.allow, deny: o.deny })) : [];
      const own = [P.ViewChannel, P.Connect, P.Speak, P.Stream];
      const idx = base.findIndex(o => o.id === member.id);
      if (idx >= 0) base[idx] = { id: member.id, type: 1, allow: own, deny: [] }; else base.push({ id: member.id, type: 1, allow: own });
      const ch = await guild.channels.create({
        name: `🔊｜${member.displayName}`.slice(0, 32), type: ChannelType.GuildVoice, parent: trigger.parentId,
        bitrate: Math.min(trigger.bitrate || 64000, guild.maximumBitrate), permissionOverwrites: base, reason: 'Özel ses kanalı',
      });
      mutate(guild.id, c => { c.channels[ch.id] = { owner: member.id, created: Date.now() }; });
      const moved = await member.voice.setChannel(ch).then(() => true).catch(() => false);
      if (!moved) setTimeout(() => cleanup(ch), 10000);
    } catch (e) { console.error('[SESLER]', e.message); }
    finally { setTimeout(() => creating.delete(member.id), 4000); }
  }

  client.on(Events.VoiceStateUpdate, async (o, n) => {
    try {
      if (!n.guild) return;
      const cfg = cfgOf(n.guild.id);
      if (n.channelId && n.channelId !== o.channelId && cfg.enabled && isTrigger(n.channel, cfg)) await createFor(n.member, n.channel);
      if (o.channelId && o.channelId !== n.channelId) await cleanup(o.channel);
    } catch (e) { console.error('[SESLER]', e.message); }
  });

  client.once(Events.ClientReady, () => {
    setTimeout(async () => {
      try { await client.application.commands.create(command.toJSON()); console.log('[SESLER] /sespanel kaydedildi.'); }
      catch (e) { console.error('[SESLER] Komut kaydi:', e.message); }
    }, 40000);
    setTimeout(async () => {
      for (const g of client.guilds.cache.values()) {
        for (const id of Object.keys(cfgOf(g.id).channels)) {
          const ch = await g.channels.fetch(id).catch(() => null);
          if (!ch) mutate(g.id, c => { delete c.channels[id]; }); else await cleanup(ch);
        }
      }
    }, 20000);
  });

  async function ctx(i, claim = false) {
    const ch = i.member.voice.channel;
    const rec = ch && cfgOf(i.guild.id).channels[ch.id];
    if (!rec) { await i.reply({ content: '❌ Önce **kendi özel ses kanalına** girmelisin.', flags: EPH }); return null; }
    if (!claim && rec.owner !== i.user.id && !isAdmin(i.member)) { await i.reply({ content: '❌ Bu kanalın sahibi sen değilsin.', flags: EPH }); return null; }
    return { ch, rec };
  }
  async function ctxById(i, chId) {
    const rec = cfgOf(i.guild.id).channels[chId];
    const ch = i.guild.channels.cache.get(chId);
    if (!rec || !ch) { await i.reply({ content: '❌ Bu kanal artık yok.', flags: EPH }); return null; }
    if (rec.owner !== i.user.id && !isAdmin(i.member)) { await i.reply({ content: '❌ Bu kanalın sahibi sen değilsin.', flags: EPH }); return null; }
    return { ch, rec };
  }

  async function onButton(i) {
    const id = i.customId;
    if (id === 'sv_claim') {
      const c = await ctx(i, true); if (!c) return;
      if (c.rec.owner === i.user.id) return i.reply({ content: 'ℹ️ Zaten kanalın sahibisin.', flags: EPH });
      if (c.ch.members.has(c.rec.owner)) return i.reply({ content: '❌ Sahip hâlâ kanalda, devralamazsın.', flags: EPH });
      mutate(i.guild.id, x => { x.channels[c.ch.id].owner = i.user.id; });
      await c.ch.permissionOverwrites.edit(i.user.id, { ViewChannel: true, Connect: true, Speak: true }).catch(() => {});
      return i.reply({ content: '👑 Kanalın yeni sahibi sensin.', flags: EPH });
    }
    const c = await ctx(i); if (!c) return;
    const ev = i.guild.roles.everyone;
    if (id === 'sv_lock') { await c.ch.permissionOverwrites.edit(ev, { Connect: false }); return i.reply({ content: '🔒 Kanal kilitlendi.', flags: EPH }); }
    if (id === 'sv_unlock') { await c.ch.permissionOverwrites.edit(ev, { Connect: null }); return i.reply({ content: '🔓 Kanalın kilidi açıldı.', flags: EPH }); }
    if (id === 'sv_hide') { await c.ch.permissionOverwrites.edit(ev, { ViewChannel: false }); return i.reply({ content: '🙈 Kanal gizlendi.', flags: EPH }); }
    if (id === 'sv_show') { await c.ch.permissionOverwrites.edit(ev, { ViewChannel: null }); return i.reply({ content: '👁️ Kanal herkese görünür.', flags: EPH }); }
    if (id === 'sv_delete') {
      mutate(i.guild.id, x => { delete x.channels[c.ch.id]; });
      await i.reply({ content: '🗑️ Kanal siliniyor.', flags: EPH });
      return void await c.ch.delete('Sahibi sildi').catch(() => {});
    }
    if (id === 'sv_name') {
      const m = new ModalBuilder().setCustomId('sv_m_name:' + c.ch.id).setTitle('Kanal İsmi');
      m.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('v').setLabel('Yeni isim').setStyle(TextInputStyle.Short).setMinLength(1).setMaxLength(25).setRequired(true)));
      return i.showModal(m);
    }
    if (id === 'sv_limit') {
      const m = new ModalBuilder().setCustomId('sv_m_limit:' + c.ch.id).setTitle('Kullanıcı Limiti');
      m.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('v').setLabel('Limit (0-99, 0 = sınırsız)').setStyle(TextInputStyle.Short).setMinLength(1).setMaxLength(2).setRequired(true)));
      return i.showModal(m);
    }
    const kinds = { sv_kick: ['kick', 'At'], sv_permit: ['permit', 'İzin ver'], sv_ban: ['ban', 'Yasakla'] };
    if (kinds[id]) {
      const menu = new UserSelectMenuBuilder().setCustomId(`sv_s_${kinds[id][0]}:${c.ch.id}`).setPlaceholder(`${kinds[id][1]}: bir kullanıcı seç`).setMinValues(1).setMaxValues(1);
      return i.reply({ content: `${kinds[id][1]} işlemi için kullanıcıyı seç:`, components: [new ActionRowBuilder().addComponents(menu)], flags: EPH });
    }
  }

  async function onModal(i) {
    const [kind, chId] = i.customId.split(':');
    const c = await ctxById(i, chId); if (!c) return;
    const v = i.fields.getTextInputValue('v').trim();
    if (kind === 'sv_m_name') {
      await i.deferReply({ flags: EPH });
      const ok = await c.ch.setName(`🔊｜${v}`.slice(0, 32)).then(() => true).catch(() => false);
      return i.editReply(ok ? '✏️ İsim değiştirildi.' : '❌ İsim değiştirilemedi. Discord 10 dakikada en fazla 2 kez isim değişikliğine izin verir.');
    }
    if (kind === 'sv_m_limit') {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0 || n > 99) return i.reply({ content: '❌ 0 ile 99 arasında bir sayı yaz.', flags: EPH });
      await c.ch.setUserLimit(n).catch(() => {});
      return i.reply({ content: n ? `👥 Limit **${n}** kişi yapıldı.` : '👥 Limit kaldırıldı.', flags: EPH });
    }
  }

  async function onSelect(i) {
    const [kind, chId] = i.customId.split(':');
    const rec = cfgOf(i.guild.id).channels[chId];
    const ch = i.guild.channels.cache.get(chId);
    if (!rec || !ch) return i.update({ content: '❌ Bu kanal artık yok.', components: [] });
    if (rec.owner !== i.user.id && !isAdmin(i.member)) return i.update({ content: '❌ Bu kanalın sahibi sen değilsin.', components: [] });
    const target = await i.guild.members.fetch(i.values[0]).catch(() => null);
    if (!target) return i.update({ content: '❌ Kullanıcı bulunamadı.', components: [] });
    if (target.user.bot || target.id === rec.owner || target.id === i.user.id) return i.update({ content: '❌ Bu kullanıcıya işlem yapılamaz.', components: [] });

    if (kind === 'sv_s_kick') {
      if (target.voice.channelId !== ch.id) return i.update({ content: '❌ Kullanıcı kanalında değil.', components: [] });
      await target.voice.disconnect('Kanal sahibi attı').catch(() => {});
      return i.update({ content: `👢 ${target} kanaldan atıldı.`, components: [] });
    }
    if (kind === 'sv_s_permit') {
      await ch.permissionOverwrites.edit(target.id, { ViewChannel: true, Connect: true }).catch(() => {});
      return i.update({ content: `✅ ${target} artık kanala girebilir.`, components: [] });
    }
    if (kind === 'sv_s_ban') {
      if (isAdmin(target)) return i.update({ content: '❌ Yetkililere işlem yapılamaz.', components: [] });
      await ch.permissionOverwrites.edit(target.id, { Connect: false }).catch(() => {});
      if (target.voice.channelId === ch.id) await target.voice.disconnect('Kanaldan yasaklandı').catch(() => {});
      return i.update({ content: `⛔ ${target} bu kanala artık giremez.`, components: [] });
    }
  }

  async function onCommand(i) {
    if (!isAdmin(i.member)) return i.reply({ content: '❌ Yetkin yok.', flags: EPH });
    const sub = i.options.getSubcommand();
    const gid = i.guild.id;

    if (sub === 'panel') {
      await i.deferReply({ flags: EPH });
      const ch = i.options.getChannel('kanal') || i.channel;
      const att = i.options.getAttachment('gorsel');
      let image = null;
      if (att) {
        if (!(att.contentType || '').startsWith('image/')) return i.editReply('❌ Lütfen bir görsel dosyası seç.');
        const buf = Buffer.from(await (await fetch(att.url)).arrayBuffer());
        const name = 'panel.' + ((att.name.split('.').pop() || 'png').toLowerCase());
        image = { name, file: new AttachmentBuilder(buf, { name }) };
      }
      await ch.send(await panelPayload(i.guild, image));
      return i.editReply(`✅ Panel ${ch} kanalına gönderildi.`);
    }
    if (sub === 'ac') mutate(gid, c => { c.enabled = true; });
    if (sub === 'kapat') mutate(gid, c => { c.enabled = false; });
    if (sub === 'kanal') { const ch = i.options.getChannel('kanal'); mutate(gid, c => { c.trigger = ch ? ch.id : null; }); }

    const c = cfgOf(gid);
    if (sub === 'liste') {
      const list = Object.entries(c.channels).map(([id, r]) => {
        const ch = i.guild.channels.cache.get(id);
        return ch ? `🔊 ${ch} • Sahip: <@${r.owner}> • ${ch.members.size} kişi` : null;
      }).filter(Boolean);
      return i.reply({ flags: EPH, embeds: [new EmbedBuilder().setColor(COLOR).setTitle('🔊 Açık Özel Ses Kanalları').setDescription(list.join('\n').slice(0, 4000) || 'Şu an açık özel ses kanalı yok.')] });
    }
    const trig = c.trigger ? `<#${c.trigger}>` : `Ada göre bulunur (\`${TRIGGER_NAME}\`)`;
    return i.reply({ flags: EPH, embeds: [new EmbedBuilder().setColor(c.enabled ? 0x2ecc71 : 0xe74c3c).setTitle('🔊 Ses Sistemi')
      .setDescription(`**Durum:** ${c.enabled ? '🟢 Açık' : '🔴 Kapalı'}\n**Oluşturma kanalı:** ${trig}\n**Açık özel kanal:** ${Object.keys(c.channels).length}`)] });
  }

  client.on('interactionCreate', async (i) => {
    try {
      if (!i.inGuild()) return;
      if (i.isChatInputCommand() && i.commandName === 'sespanel') return await onCommand(i);
      if (i.isButton() && i.customId.startsWith('sv_')) return await onButton(i);
      if (i.isModalSubmit() && i.customId.startsWith('sv_m_')) return await onModal(i);
      if (i.isUserSelectMenu() && i.customId.startsWith('sv_s_')) return await onSelect(i);
    } catch (e) {
      console.error('[SESLER]', e.message);
      if (i.isRepliable()) {
        const p = { content: '❌ Bir hata oluştu. Botun Kanalları Yönet ve Üyeleri Taşı yetkisi olmalı.', flags: EPH };
        (i.deferred || i.replied ? i.followUp(p) : i.reply(p)).catch(() => {});
      }
    }
  });

  return {};
};
