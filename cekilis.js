const fs = require('fs');
const {
  Events, EmbedBuilder, SlashCommandBuilder, MessageFlags, ActionRowBuilder,
  ButtonBuilder, ButtonStyle, InteractionContextType, ChannelType
} = require('discord.js');

const SITE = 'https://www.sancakmc.com';
const COLOR = 0x2ecc71;
const EPH = MessageFlags.Ephemeral;
const DB = (process.env.DATA_DIR || '.') + '/cekilis.json';

const MACE = '<:mace:1579523357802762483>';
const ELY = '<:ely:1579523278769230005>';
const ELY_BTN = { id: '1579523278769230005', name: 'ely' };

const COMMAND_USERS = ['1578793161512460288'];
const COMMAND_ROLES = ['1566846225884651632', '1529204461560402090'];

const load = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; } };
const save = (d) => fs.writeFileSync(DB, JSON.stringify(d, null, 2));

function parseDuration(str) {
  const units = { s: 1000, sn: 1000, m: 60000, dk: 60000, h: 3600000, sa: 3600000, d: 86400000, g: 86400000 };
  let total = 0, found = false;
  for (const m of str.toLowerCase().matchAll(/(\d+)\s*(sn|dk|sa|s|m|h|d|g)/g)) { total += Number(m[1]) * units[m[2]]; found = true; }
  return found ? total : 0;
}

function payload(c) {
  const ended = c.status !== 'active';
  const embed = new EmbedBuilder()
    .setColor(c.status === 'cancelled' ? 0x95a5a6 : ended ? 0xe74c3c : COLOR)
    .setTitle(`🎉 ${c.status === 'cancelled' ? 'ÇEKİLİŞ İPTAL EDİLDİ' : ended ? 'ÇEKİLİŞ SONA ERDİ' : 'ÇEKİLİŞ'} | ${c.prize}`.slice(0, 256))
    .setDescription(
      `${MACE} **Ödül:** ${c.prize}\n` +
      (c.desc ? `\n${c.desc}\n` : '') +
      `\n${ELY} **Kazanan sayısı:** ${c.winners}\n` +
      `${ELY} **${ended ? 'Bitti' : 'Bitiş'}:** <t:${Math.floor(c.end / 1000)}:${ended ? 'f' : 'R'}>\n` +
      `${ELY} **Düzenleyen:** <@${c.host}>\n` +
      `${ELY} **Katılımcı:** ${c.entries.length}\n` +
      (c.role ? `${ELY} **Gerekli rol:** <@&${c.role}>\n` : '') +
      (ended && c.status === 'ended'
        ? `\n🏆 **Kazananlar:** ${c.winnerIds.length ? c.winnerIds.map(x => `<@${x}>`).join(', ') : 'Yeterli katılım olmadı'}`
        : '') +
      (!ended ? `\n🎟️ Katılmak için aşağıdaki butona bas, ayrılmak için tekrar bas.` : '')
    )
    .setFooter({ text: 'SANCAKMC | Rekabetin Yeni Adresi' });
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ck_join').setLabel(ended ? 'Sona erdi' : `Katıl (${c.entries.length})`).setEmoji('🎉')
      .setStyle(ended ? ButtonStyle.Secondary : ButtonStyle.Success).setDisabled(ended),
    new ButtonBuilder().setLabel('Web Sitemiz').setEmoji(ELY_BTN).setStyle(ButtonStyle.Link).setURL(SITE),
  );
  return { embeds: [embed], components: [row] };
}

function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

module.exports = (client) => {
  const busy = new Set();

  const command = new SlashCommandBuilder()
    .setName('çekiliş').setDescription('Çekiliş sistemi')
    .setContexts(InteractionContextType.Guild)
    .addSubcommand(s => s.setName('başlat').setDescription('Yeni çekiliş başlatır')
      .addStringOption(o => o.setName('odul').setDescription('Ödül').setRequired(true).setMaxLength(200))
      .addStringOption(o => o.setName('sure').setDescription('Süre: 10m, 2h, 1d, 1d12h').setRequired(true))
      .addIntegerOption(o => o.setName('kazanan').setDescription('Kaç kişi kazanacak (1-25)').setRequired(true).setMinValue(1).setMaxValue(25))
      .addStringOption(o => o.setName('aciklama').setDescription('Açıklama (isteğe bağlı)').setMaxLength(800))
      .addChannelOption(o => o.setName('kanal').setDescription('Çekilişin atılacağı kanal (boşsa bu kanal)').addChannelTypes(ChannelType.GuildText))
      .addRoleOption(o => o.setName('rol').setDescription('Katılmak için gerekli rol (isteğe bağlı)')))
    .addSubcommand(s => s.setName('bitir').setDescription('Çekilişi hemen bitirir')
      .addStringOption(o => o.setName('mesaj').setDescription('Çekiliş mesajının ID\'si').setRequired(true)))
    .addSubcommand(s => s.setName('yeniden').setDescription('Biten çekilişte yeni kazanan seçer')
      .addStringOption(o => o.setName('mesaj').setDescription('Çekiliş mesajının ID\'si').setRequired(true)))
    .addSubcommand(s => s.setName('iptal').setDescription('Çekilişi iptal eder')
      .addStringOption(o => o.setName('mesaj').setDescription('Çekiliş mesajının ID\'si').setRequired(true)))
    .addSubcommand(s => s.setName('liste').setDescription('Aktif çekilişleri listeler'));

  async function getMsg(c, id) {
    const ch = await client.channels.fetch(c.channel).catch(() => null);
    return ch ? await ch.messages.fetch(id).catch(() => null) : null;
  }

  async function pick(c) {
    const guild = client.guilds.cache.get(c.guild);
    let ids = c.entries;
    if (guild) {
      const members = await guild.members.fetch({ user: ids }).catch(() => null);
      if (members) ids = ids.filter(x => members.has(x) && !members.get(x).user.bot);
    }
    return shuffle(ids).slice(0, c.winners);
  }

  async function finish(id, reroll = false) {
    if (busy.has(id)) return null;
    busy.add(id);
    try {
      const db = load();
      const c = db[id];
      if (!c) return null;
      c.winnerIds = await pick(c);
      c.status = 'ended';
      save(db);

      const msg = await getMsg(c, id);
      if (msg) {
        await msg.edit(payload(c)).catch(() => {});
        const text = c.winnerIds.length
          ? `🎉 ${reroll ? '**Yeniden çekiliş!** ' : ''}Tebrikler ${c.winnerIds.map(x => `<@${x}>`).join(', ')}! **${c.prize}** kazandınız!`
          : `😔 **${c.prize}** çekilişine yeterli katılım olmadı.`;
        await msg.reply({ content: text, allowedMentions: { users: c.winnerIds }, components: [
          new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('Web Sitemiz').setEmoji(ELY_BTN).setStyle(ButtonStyle.Link).setURL(SITE))
        ] }).catch(() => {});
      }
      for (const w of c.winnerIds) {
        const u = await client.users.fetch(w).catch(() => null);
        if (u) u.send(`🎉 **SancakMC** çekilişini kazandın!\n**Ödül:** ${c.prize}\nÖdülünü almak için yetkililerle ticket üzerinden iletişime geç.`).catch(() => {});
      }
      return c;
    } finally { busy.delete(id); }
  }

  client.once(Events.ClientReady, () => {
    setTimeout(async () => {
      try { await client.application.commands.create(command.toJSON()); console.log('[CEKILIS] /çekiliş kaydedildi.'); }
      catch (e) { console.error('[CEKILIS] Komut kaydi:', e.message); }
    }, 30000);
    // Süresi dolan çekilişleri 15 sn'de bir kontrol et (restart sonrası da çalışır)
    setInterval(async () => {
      const db = load();
      for (const [id, c] of Object.entries(db))
        if (c.status === 'active' && c.end <= Date.now()) await finish(id).catch(e => console.error('[CEKILIS]', e.message));
    }, 15000);
  });

  async function onJoin(i) {
    const db = load();
    const c = db[i.message.id];
    if (!c || c.status !== 'active') return i.reply({ content: '❌ Bu çekiliş sona ermiş.', flags: EPH });
    if (c.role && !i.member.roles.cache.has(c.role))
      return i.reply({ content: `❌ Katılmak için <@&${c.role}> rolüne sahip olmalısın.`, flags: EPH });
    const idx = c.entries.indexOf(i.user.id);
    const joined = idx === -1;
    if (joined) c.entries.push(i.user.id); else c.entries.splice(idx, 1);
    save(db);
    await i.update(payload(c));
    await i.followUp({ content: joined ? '✅ Çekilişe katıldın, bol şans!' : '👋 Çekilişten ayrıldın.', flags: EPH });
  }

  async function onCommand(i) {
    const ok = COMMAND_USERS.includes(i.user.id) || i.user.id === i.guild.ownerId ||
      i.member.roles.cache.some(r => COMMAND_ROLES.includes(r.id));
    if (!ok) return i.reply({ content: '❌ Yetkin yok.', flags: EPH });

    const sub = i.options.getSubcommand();
    const db = load();

    if (sub === 'başlat') {
      const ms = parseDuration(i.options.getString('sure'));
      if (ms < 10000 || ms > 30 * 86400000)
        return i.reply({ content: '❌ Süre 10 saniye ile 30 gün arasında olmalı. Örnek: `30m`, `2h`, `1d12h`', flags: EPH });
      const ch = i.options.getChannel('kanal') || i.channel;
      const role = i.options.getRole('rol');
      const c = {
        guild: i.guild.id, channel: ch.id, prize: i.options.getString('odul'),
        desc: i.options.getString('aciklama') || '', winners: i.options.getInteger('kazanan'),
        end: Date.now() + ms, host: i.user.id, role: role ? role.id : null,
        entries: [], winnerIds: [], status: 'active',
      };
      const msg = await ch.send(payload(c));
      db[msg.id] = c;
      save(db);
      return i.reply({ content: `✅ Çekiliş ${ch} kanalında başlatıldı. Mesaj ID: \`${msg.id}\``, flags: EPH });
    }

    if (sub === 'liste') {
      const act = Object.entries(db).filter(([, c]) => c.guild === i.guild.id && c.status === 'active');
      return i.reply({
        flags: EPH,
        embeds: [new EmbedBuilder().setColor(COLOR).setTitle('🎉 Aktif Çekilişler')
          .setDescription(act.length
            ? act.map(([id, c]) => `**${c.prize}**\n<#${c.channel}> • ${c.entries.length} katılımcı • <t:${Math.floor(c.end / 1000)}:R>\nID: \`${id}\``).join('\n\n')
            : 'Aktif çekiliş yok.')],
      });
    }

    const id = i.options.getString('mesaj').trim();
    const c = db[id];
    if (!c || c.guild !== i.guild.id) return i.reply({ content: '❌ Bu ID ile bir çekiliş bulunamadı.', flags: EPH });

    if (sub === 'bitir') {
      if (c.status !== 'active') return i.reply({ content: '❌ Bu çekiliş zaten bitmiş.', flags: EPH });
      await i.deferReply({ flags: EPH });
      const r = await finish(id);
      return i.editReply(r ? `✅ Çekiliş bitirildi. Kazanan: ${r.winnerIds.length ? r.winnerIds.map(x => `<@${x}>`).join(', ') : 'yok'}` : '❌ İşlem yapılamadı.');
    }
    if (sub === 'yeniden') {
      if (c.status !== 'ended') return i.reply({ content: '❌ Sadece bitmiş çekilişte yeniden çekilebilir.', flags: EPH });
      await i.deferReply({ flags: EPH });
      const r = await finish(id, true);
      return i.editReply(r ? `✅ Yeni kazanan: ${r.winnerIds.length ? r.winnerIds.map(x => `<@${x}>`).join(', ') : 'yok'}` : '❌ İşlem yapılamadı.');
    }
    if (sub === 'iptal') {
      if (c.status !== 'active') return i.reply({ content: '❌ Bu çekiliş aktif değil.', flags: EPH });
      c.status = 'cancelled';
      save(db);
      const msg = await getMsg(c, id);
      if (msg) await msg.edit(payload(c)).catch(() => {});
      return i.reply({ content: '✅ Çekiliş iptal edildi.', flags: EPH });
    }
  }

  client.on('interactionCreate', async (i) => {
    try {
      if (i.isButton() && i.customId === 'ck_join') return await onJoin(i);
      if (i.isChatInputCommand() && i.commandName === 'çekiliş') return await onCommand(i);
    } catch (e) {
      console.error('[CEKILIS]', e.message);
      if (i.isRepliable() && !i.replied && !i.deferred) i.reply({ content: '❌ Bir hata oluştu.', flags: EPH }).catch(() => {});
    }
  });

  return {};
};
