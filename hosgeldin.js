const fs = require('fs');
const {
  Events, EmbedBuilder, SlashCommandBuilder, MessageFlags, ActionRowBuilder,
  ButtonBuilder, ButtonStyle, InteractionContextType, ChannelType
} = require('discord.js');

const SERVER = 'SancakMC';
const SITE = 'https://www.sancakmc.com';
const IP = 'oyna.sancakmc.com';
const COLOR = 0x2ecc71;
const EPH = MessageFlags.Ephemeral;
const DB = (process.env.DATA_DIR || '.') + '/hosgeldin.json';

// Emoji bulunamazsa buraya tam hali yazılabilir. Örn: '<:mace:123456789012345678>'
const MACE_EMOJI = '';
const ELY_EMOJI = '';

const COMMAND_USERS = ['1578793161512460288'];
const COMMAND_ROLES = ['1566846225884651632', '1529204461560402090'];

const load = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; } };
const save = (d) => fs.writeFileSync(DB, JSON.stringify(d, null, 2));
const cfgOf = (gid) => { const c = load()[gid] || {}; return { enabled: c.enabled !== false, channel: c.channel || null }; };
const setCfg = (gid, fn) => { const db = load(); const c = db[gid] || {}; fn(c); db[gid] = c; save(db); };

function security(user) {
  const days = (Date.now() - user.createdTimestamp) / 86400000;
  if (days < 7) return '⚠️ **Şüpheli** (hesap çok yeni)';
  if (days < 30) return '🟡 **Dikkat** (hesap yeni)';
  return '✅ **Güvenli**';
}

// Sunucu emojisini bulur: sabit yazı > tam ad > adı içeren
async function findEmoji(guild, name, override, fallback) {
  if (override) return override;
  const all = await guild.emojis.fetch().catch(() => guild.emojis.cache);
  const e = all.find(x => x.name && x.name.toLowerCase() === name) ||
            all.find(x => x.name && x.name.toLowerCase().includes(name));
  return e ? `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>` : fallback;
}

function toButtonEmoji(str) {
  const m = /^<(a?):(\w+):(\d+)>$/.exec(str);
  return m ? { id: m[3], name: m[2], animated: !!m[1] } : str;
}

async function welcomePayload(member) {
  const u = member.user;
  const g = member.guild;
  const mace = await findEmoji(g, 'mace', MACE_EMOJI, '⚔️');
  const ely = await findEmoji(g, 'ely', ELY_EMOJI, '🪽');
  const ts = Math.floor(u.createdTimestamp / 1000);

  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`🔥 ${SERVER}'ye Hoş Geldin!`)
    .setDescription(
      `${mace} Merhaba ${u}, sunucumuza katıldığın için teşekkürler!\n` +
      `${ely} Seninle birlikte **${g.memberCount}** kişi olduk.\n\n` +
      `👤 **Kullanıcı:** ${u.username}\n` +
      `🆔 **Kullanıcı ID:** ${u.id}\n` +
      `📅 **Hesap Açılış:** <t:${ts}:R>\n` +
      `🛡️ **Güvenlik:** ${security(u)}\n\n` +
      `${mace} **Sunucu IP:** \`${IP}\`\n` +
      `${ely} Sorun yaşarsan destek kanalından ticket açabilirsin.`
    )
    .setThumbnail(u.displayAvatarURL({ size: 256 }))
    .setFooter({ text: `© ${new Date().getFullYear()} ${SERVER} - Tüm Hakları Saklıdır.` })
    .setTimestamp();

  const btn = new ButtonBuilder().setLabel('Web Sitemiz').setStyle(ButtonStyle.Link).setURL(SITE).setEmoji(toButtonEmoji(ely));
  return {
    content: `${u}`,
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(btn)],
    allowedMentions: { users: [u.id] },
  };
}

module.exports = (client) => {
  const command = new SlashCommandBuilder()
    .setName('hosgeldin').setDescription('Giriş (hoş geldin) mesajını yönetir')
    .setContexts(InteractionContextType.Guild)
    .addSubcommand(s => s.setName('kanal').setDescription('Hoş geldin mesajının atılacağı kanalı ayarlar')
      .addChannelOption(o => o.setName('kanal').setDescription('Kanal').addChannelTypes(ChannelType.GuildText).setRequired(true)))
    .addSubcommand(s => s.setName('ac').setDescription('Hoş geldin mesajını açar'))
    .addSubcommand(s => s.setName('kapat').setDescription('Hoş geldin mesajını kapatır'))
    .addSubcommand(s => s.setName('test').setDescription('Mesajı sana örnek olarak gönderir'))
    .addSubcommand(s => s.setName('durum').setDescription('Ayarları gösterir'));

  client.once(Events.ClientReady, () => setTimeout(async () => {
    try { await client.application.commands.create(command.toJSON()); console.log('[HOSGELDIN] /hosgeldin kaydedildi.'); }
    catch (e) { console.error('[HOSGELDIN] Komut kaydi:', e.message); }
  }, 20000));

  client.on(Events.GuildMemberAdd, async (member) => {
    try {
      if (member.user.bot) return;
      const c = cfgOf(member.guild.id);
      if (!c.enabled || !c.channel) return;
      const ch = await member.guild.channels.fetch(c.channel).catch(() => null);
      if (ch) await ch.send(await welcomePayload(member));
    } catch (e) { console.error('[HOSGELDIN]', e.message); }
  });

  client.on('interactionCreate', async (i) => {
    try {
      if (!i.isChatInputCommand() || i.commandName !== 'hosgeldin') return;
      const ok = COMMAND_USERS.includes(i.user.id) || i.user.id === i.guild.ownerId ||
        i.member.roles.cache.some(r => COMMAND_ROLES.includes(r.id));
      if (!ok) return i.reply({ content: '❌ Yetkin yok.', flags: EPH });

      const gid = i.guild.id;
      const sub = i.options.getSubcommand();
      if (sub === 'test') return i.reply({ ...(await welcomePayload(i.member)), flags: EPH });
      if (sub === 'kanal') setCfg(gid, c => { c.channel = i.options.getChannel('kanal').id; });
      if (sub === 'ac') setCfg(gid, c => { c.enabled = true; });
      if (sub === 'kapat') setCfg(gid, c => { c.enabled = false; });

      const c = cfgOf(gid);
      await i.reply({
        flags: EPH,
        embeds: [new EmbedBuilder().setColor(c.enabled ? 0x2ecc71 : 0xe74c3c).setTitle('👋 Hoş Geldin Mesajı')
          .setDescription(`**Durum:** ${c.enabled ? '🟢 Açık' : '🔴 Kapalı'}\n**Kanal:** ${c.channel ? `<#${c.channel}>` : 'Ayarlanmadı'}`)],
      });
    } catch (e) {
      console.error('[HOSGELDIN]', e.message);
      if (i.isRepliable() && !i.replied && !i.deferred) i.reply({ content: '❌ Bir hata oluştu.', flags: EPH }).catch(() => {});
    }
  });

  return {};
};
